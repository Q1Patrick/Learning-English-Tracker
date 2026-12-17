"""Tạo hai tài khoản học và dữ liệu kiểm thử trong SQLite QA đã khởi tạo."""

import argparse
import json
import re
import secrets
import uuid
from datetime import datetime, time, timedelta
from io import StringIO
from pathlib import Path
from runpy import run_path
from zoneinfo import ZoneInfo


def seed_statistics(user, entries, now):
    from django.core.management import call_command

    from apps.learning.models import StudySession
    from apps.quizzes.models import Quiz, QuizAttempt
    from apps.quizzes.services import submit_quiz
    from apps.vocabulary.review_services import submit_review

    for skill, minutes in [("listening", 10), ("writing", 3)]:
        StudySession.objects.create(
            user=user, activity_type=skill, duration_minutes=minutes, studied_at=now
        )
    for entry, rating in zip(entries, ("again", "hard", "good", "easy", "good", "good")):
        submit_review(user=user, vocabulary_id=entry.pk, rating=rating, version=0, key=uuid.uuid4())

    call_command("seed_quizzes", stdout=StringIO())
    quiz = Quiz.objects.get(title="Everyday Vocabulary")
    questions = list(quiz.questions.prefetch_related("choices"))
    for days, correct in [(31, 3), (29, 2), (6, 0), (4, 1), (3, 2), (1, 3), (0, 0)]:
        answers = []
        for index, question in enumerate(questions):
            choice = next(c for c in question.choices.all() if c.is_correct == (index < correct))
            answers.append({"question_id": question.pk, "choice_id": choice.pk})
        attempt, _ = submit_quiz(user=user, quiz_id=quiz.pk, answers=answers)
        QuizAttempt.objects.filter(pk=attempt.pk).update(completed_at=now - timedelta(days=days))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--instance", required=True)
    parser.add_argument(
        "--baseline", action="store_true", help="Dùng dữ liệu Dashboard của FE-04.1."
    )
    args = parser.parse_args()
    if not re.fullmatch(r"(?:fe04[1-7]|fe05[6-9])-[A-Za-z0-9_-]{1,40}", args.instance):
        parser.error("Dùng tên instance QA từ fe041- đến fe047- hoặc fe056- đến fe059-.")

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
    from apps.vocabulary.models import Vocabulary, VocabularyReviewSchedule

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
    review_fixture = task == "fe056"
    stats_fixture = task in {"fe058", "fe059"}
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

        if stats_fixture:
            words = [
                ("discover", "khám phá"),
                ("reliable", "đáng tin cậy"),
                ("progress", "tiến bộ"),
                ("journey", "hành trình"),
                ("curious", "tò mò"),
                ("improve", "cải thiện"),
                ("practice", "luyện tập"),
                ("remember", "ghi nhớ"),
                ("listen", "lắng nghe"),
                ("achieve", "đạt được"),
                ("knowledge", "kiến thức"),
                ("fluent", "lưu loát"),
            ]
            vocabulary = [
                Vocabulary(
                    user=learner,
                    word=word,
                    meaning=meaning,
                    mastery_level=Vocabulary.MasteryLevel.values[index % 4],
                )
                for index, (word, meaning) in enumerate(words)
            ]
        elif filter_fixture:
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
                for index in range(1, 24 if review_fixture else 22)
            ]
        if review_fixture:
            vocabulary.insert(
                0,
                Vocabulary(
                    user=learner,
                    word="accomplish",
                    part_of_speech="verb",
                    meaning="To succeed in doing something.",
                    translation="Hoàn thành, đạt được",
                    example_sentence="We accomplished our goal.",
                    notes="Thường dùng với goal hoặc task.",
                ),
            )
            vocabulary[1].word = "long" * 37
            vocabulary[1].notes = "line one\n" + "word" * 100
            Vocabulary.objects.create(user=learner, word="tomorrow", meaning="the following day")
        if task == "fe057":
            vocabulary = vocabulary[:4]
        entries = Vocabulary.objects.bulk_create(vocabulary)
        for index, entry in enumerate(entries):
            if stats_fixture:
                entry.created_at = now - timedelta(days=2 if index < 7 else int(index < 9))
            elif task == "fe057":
                entry.created_at = now - timedelta(days=[4, 8, 1, 1][index])
            elif review_fixture:
                entry.created_at = now - timedelta(days=max(1, 4 - index))
            else:
                entry.created_at = now - timedelta(seconds=len(entries) - index)
        Vocabulary.objects.bulk_update(entries, ["created_at"])
        VocabularyReviewSchedule.objects.bulk_create(
            VocabularyReviewSchedule.for_new_word(entry) for entry in entries
        )
        if stats_fixture:
            seed_statistics(learner, entries, now)
        elif task == "fe057":
            VocabularyReviewSchedule.objects.filter(vocabulary=entries[1]).update(
                next_review_on=today_a, version=1
            )

    print(
        json.dumps(
            {
                "emailA": learner.email,
                "emailB": empty.email,
                "password": password,
                "dateA": today_a.isoformat(),
                "dateB": today_b.isoformat(),
                "weekMinutes": (35 if today_a.weekday() > 0 else 25) + (13 if stats_fixture else 0),
            }
        )
    )


if __name__ == "__main__":
    main()
