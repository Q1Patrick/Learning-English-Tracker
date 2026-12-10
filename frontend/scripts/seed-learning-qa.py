"""Tạo hai tài khoản FE-04 và dữ liệu kiểm thử trong SQLite QA đã khởi tạo."""

import argparse
import json
import re
import secrets
from datetime import datetime, time, timedelta
from pathlib import Path
from runpy import run_path
from zoneinfo import ZoneInfo


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--instance", required=True)
    parser.add_argument(
        "--baseline", action="store_true", help="Dùng dữ liệu Dashboard của FE-04.1."
    )
    args = parser.parse_args()
    if not re.fullmatch(r"fe04[1-7]-[A-Za-z0-9_-]{1,40}", args.instance):
        parser.error("Dùng tên instance QA từ fe041- đến fe047-.")

    scripts = Path(__file__).resolve().parent
    database = run_path(str(scripts / "inspect-auth-qa.py"))["existing_database"](args.instance)
    configured = run_path(str(scripts / "run-auth-qa.py"))["configure_qa"](args.instance)
    if configured != database:
        raise SystemExit("QA database path mismatch.")

    import django

    django.setup()
    from django.conf import settings
    from django.db import transaction
    from django.utils import timezone

    from apps.accounts.models import User, UserProfile
    from apps.goals.models import DailyGoal
    from apps.learning.models import StudySession
    from apps.vocabulary.models import Vocabulary

    if Path(settings.DATABASES["default"]["NAME"]).resolve() != database:
        raise SystemExit("Django does not point to the requested QA database.")

    now = timezone.now()
    timezone_a = "Asia/Ho_Chi_Minh"
    timezone_b = "America/Los_Angeles"
    today_a = now.astimezone(ZoneInfo(timezone_a)).date()
    today_b = now.astimezone(ZoneInfo(timezone_b)).date()
    tag = secrets.token_hex(6)
    task = args.instance.split("-", 1)[0]
    goals_fixture = task == "fe043" and not args.baseline
    filter_fixture = task == "fe044" and not args.baseline
    sessions_fixture = task == "fe045" and not args.baseline
    dashboard_fixture = task == "fe046" and not args.baseline
    password = secrets.token_urlsafe(24)

    with transaction.atomic():
        learner = User.objects.create_user(
            email=f"qa-{task}-{tag}-a@example.com", password=password
        )
        empty = User.objects.create_user(email=f"qa-{task}-{tag}-b@example.com", password=password)
        UserProfile.objects.create(
            user=learner, timezone=timezone_a, daily_target_minutes=30 if goals_fixture else 45
        )
        UserProfile.objects.create(user=empty, timezone=timezone_b, daily_target_minutes=30)
        if goals_fixture:
            DailyGoal.objects.bulk_create(
                DailyGoal(
                    user=learner, target_date=today_a - timedelta(days=day), target_minutes=35
                )
                for day in range(1, 21)
            )
        else:
            DailyGoal.objects.create(user=learner, target_date=today_a, target_minutes=40)
        StudySession.objects.create(
            user=learner, activity_type="reading", duration_minutes=25, studied_at=now
        )
        if sessions_fixture:
            StudySession.objects.bulk_create(
                StudySession(
                    user=learner,
                    activity_type="reading",
                    duration_minutes=10,
                    notes=f"Phiên đọc QA {day}",
                    studied_at=now - timedelta(days=day),
                )
                for day in range(1, 23)
            )
        elif dashboard_fixture or today_a.weekday() > 0:
            previous_day = now - timedelta(days=1)
            if dashboard_fixture:
                local_midnight = datetime.combine(today_a, time.min, tzinfo=ZoneInfo(timezone_a))
                previous_day = local_midnight - timedelta(minutes=1)
            StudySession.objects.create(
                user=learner,
                activity_type="listening",
                duration_minutes=10,
                studied_at=previous_day,
            )

        if filter_fixture:
            vocabulary = [
                Vocabulary(
                    user=learner,
                    word=f"{'study' if index <= 31 else 'review'}-{index:02d}",
                    meaning=f"QA meaning {index}",
                    part_of_speech="verb"
                    if 23 <= index <= 26
                    else ("adjective" if index >= 32 else "noun"),
                    mastery_level="learning"
                    if index <= 26
                    else ("mastered" if index <= 31 else "new"),
                    translation="café & trà" if index == 22 else "",
                    example_sentence="This is an example." if index == 22 else "",
                )
                for index in range(1, 36)
            ]
            Vocabulary.objects.create(
                user=empty,
                word="study-b-only",
                meaning="Owned by QA B",
                part_of_speech="noun",
                mastery_level="learning",
            )
        else:
            vocabulary = [
                Vocabulary(
                    user=learner,
                    word=f"sample-{index:02d}",
                    meaning=f"QA meaning {index}",
                    part_of_speech="noun",
                    mastery_level="learning",
                    translation="Nghĩa thử" if index == 21 else "",
                    example_sentence="This is an example." if index == 21 else "",
                )
                for index in range(1, 22)
            ]
        entries = Vocabulary.objects.bulk_create(vocabulary)
        for index, entry in enumerate(entries):
            entry.created_at = now - timedelta(seconds=len(entries) - index)
        Vocabulary.objects.bulk_update(entries, ["created_at"])

    print(
        json.dumps(
            {
                "emailA": learner.email,
                "emailB": empty.email,
                "password": password,
                "dateA": today_a.isoformat(),
                "dateB": today_b.isoformat(),
                "weekMinutes": 35 if today_a.weekday() > 0 else 25,
            }
        )
    )


if __name__ == "__main__":
    main()
