from datetime import timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db import migrations

BATCH_SIZE = 500


def backfill_review_schedules(apps, schema_editor):
    vocabulary = apps.get_model("vocabulary", "Vocabulary")
    schedule = apps.get_model("vocabulary", "VocabularyReviewSchedule")
    database = schema_editor.connection.alias
    default_zone = ZoneInfo("Asia/Ho_Chi_Minh")
    missing = (
        vocabulary.objects.using(database)
        .filter(review_schedule__isnull=True)
        .order_by("pk")
        .values_list("pk", "created_at", "user__profile__timezone")
    )
    remaining = missing

    while True:
        batch = list(remaining[:BATCH_SIZE])
        if not batch:
            break

        schedules = []
        for word_id, created_at, timezone_name in batch:
            try:
                zone = ZoneInfo(timezone_name) if timezone_name else default_zone
            except (ValueError, ZoneInfoNotFoundError):
                zone = default_zone
            next_review_on = created_at.astimezone(zone).date() + timedelta(days=1)
            schedules.append(schedule(vocabulary_id=word_id, next_review_on=next_review_on))
        schedule.objects.using(database).bulk_create(schedules, batch_size=BATCH_SIZE)
        remaining = missing.filter(pk__gt=batch[-1][0])


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0004_userprofile_timezone"),
        ("vocabulary", "0002_vocabulary_review"),
    ]

    operations = [
        migrations.RunPython(backfill_review_schedules, migrations.RunPython.noop),
    ]
