import asyncio
from calendar import monthrange
from datetime import date, datetime, timedelta
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import User
from app.services.ai_analytics import (
    compute_daily_feedback,
    compute_daily_motivation,
    compute_monthly_report,
    compute_weekly_report,
)
from app.services.ai_service import generate_or_get_report

logger = logging.getLogger(__name__)


def run_due_scheduled_reports(
    db: Session,
    now: datetime | None = None,
    user_id: int | None = None,
) -> dict[str, int]:
    """Run due scheduled reports idempotently (deduplicated per user and period)."""
    current_dt = now or datetime.now()
    today = current_dt.date()
    counts = {"daily_feedback": 0, "daily_motivation": 0, "weekly_report": 0, "monthly_report": 0}

    stmt = select(User).where(User.ai_enabled.is_(True))
    if user_id is not None:
        stmt = stmt.where(User.id == user_id)
    users = list(db.scalars(stmt).all())
    if not users:
        return counts

    yesterday = today - timedelta(days=1)
    is_noon_or_later = current_dt.hour >= 12
    is_sunday = today.weekday() == 6
    is_month_end = today.day == monthrange(today.year, today.month)[1]

    for user in users:
        if is_noon_or_later:
            generate_or_get_report(
                db,
                user,
                "daily_feedback",
                compute_daily_feedback,
                {"target_date": yesterday},
                respect_rate_limit=False,
            )
            counts["daily_feedback"] += 1

            generate_or_get_report(
                db,
                user,
                "daily_motivation",
                compute_daily_motivation,
                {"target_date": today},
                respect_rate_limit=False,
            )
            counts["daily_motivation"] += 1

        if is_sunday:
            generate_or_get_report(
                db,
                user,
                "weekly_report",
                compute_weekly_report,
                {"target_sunday": today},
                respect_rate_limit=False,
            )
            counts["weekly_report"] += 1

        if is_month_end:
            generate_or_get_report(
                db,
                user,
                "monthly_report",
                compute_monthly_report,
                {"year": today.year, "month": today.month},
                respect_rate_limit=False,
            )
            counts["monthly_report"] += 1

    return counts


async def scheduler_loop(stop_event: asyncio.Event) -> None:
    """Periodic background loop checking hourly for due 12:00 PM / Sunday / month-end reports."""
    while not stop_event.is_set():
        try:
            db = SessionLocal()
            try:
                run_due_scheduled_reports(db)
            finally:
                db.close()
        except Exception as exc:
            logger.warning("Scheduled AI report cycle skipped: %s", exc)
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=3600)
        except asyncio.TimeoutError:
            continue
