"""Đối chiếu buổi học trong SQLite QA ở chế độ chỉ đọc. Chỉ in kết quả kiểm tra."""

import argparse
import json
import re
import sqlite3
import sys
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from runpy import run_path
from uuid import UUID


def inspect(instance, session_id, expected):
    if not re.fullmatch(r"fe045-[A-Za-z0-9_-]{1,40}", instance):
        raise ValueError("Use a dedicated FE-04.5 QA instance.")
    scripts = Path(__file__).resolve().parent
    database = run_path(str(scripts / "inspect-auth-qa.py"))["existing_database"](instance)

    with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as connection:
        connection.row_factory = sqlite3.Row
        row = connection.execute(
            "SELECT u.email AS owner, s.activity_type, s.duration_minutes, s.score, s.notes, "
            "s.studied_at FROM learning_studysession AS s LEFT JOIN accounts_user AS u ON u.id = s.user_id "
            "WHERE s.id = ?",
            (session_id.hex,),
        ).fetchone()

    if expected is None:
        return row is None
    if (
        row is None
        or not isinstance(expected, dict)
        or not isinstance(expected.get("studied_at"), str)
    ):
        return False

    actual = dict(row)
    stored_time = datetime.fromisoformat(actual.pop("studied_at"))
    if stored_time.tzinfo is None:
        stored_time = stored_time.replace(tzinfo=timezone.utc)
    expected_time = datetime.fromisoformat(expected.pop("studied_at").replace("Z", "+00:00"))
    return actual == expected and stored_time == expected_time


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--instance", required=True)
    parser.add_argument("--id", required=True, type=UUID)
    args = parser.parse_args()
    try:
        matched = inspect(args.instance, args.id, json.load(sys.stdin.buffer))
    except (OSError, ValueError, TypeError, KeyError, sqlite3.Error):
        matched = False
    print(json.dumps({"matched": matched}))
    return 0 if matched else 1


if __name__ == "__main__":
    raise SystemExit(main())
