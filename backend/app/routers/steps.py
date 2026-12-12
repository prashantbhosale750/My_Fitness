import calendar
from collections import defaultdict
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import DailyStep, User
from app.schemas import StepCreate, StepOut, StepUpdate

router = APIRouter(prefix="/api/steps", tags=["steps"])


def _period_stats(records: list[DailyStep]) -> dict:
    if not records:
        return {"total": 0, "average": 0, "days_logged": 0}
    total = sum(r.steps for r in records)
    return {
        "total": total,
        "average": round(total / len(records)),
        "days_logged": len(records),
    }


def _build_weekly_series(records: list[DailyStep], max_weeks: int = 24) -> list[dict]:
    """Group daily step entries into Monday-Sunday weekly totals and averages."""
    if not records:
        return []
    buckets: dict[date, list[DailyStep]] = defaultdict(list)
    for r in records:
        week_start = r.date - timedelta(days=r.date.weekday())
        buckets[week_start].append(r)

    series = []
    for week_start in sorted(buckets.keys())[-max_weeks:]:
        items = buckets[week_start]
        total = sum(r.steps for r in items)
        week_end = week_start + timedelta(days=6)
        series.append(
            {
                "week_start": week_start.isoformat(),
                "week_end": week_end.isoformat(),
                "steps": total,
                "avg_steps": round(total / len(items)),
                "days_logged": len(items),
            }
        )
    return series


def _build_monthly_series(
    records: list[DailyStep], min_months: int = 5, max_months: int = 12
) -> list[dict]:
    """Group daily step entries into consecutive calendar months (at least last 5 months)."""
    if not records:
        return []
    buckets: dict[tuple[int, int], list[DailyStep]] = defaultdict(list)
    for r in records:
        buckets[(r.date.year, r.date.month)].append(r)

    anchor_date = max(date.today(), records[-1].date)
    end_ym = anchor_date.year * 12 + (anchor_date.month - 1)
    first_ym = records[0].date.year * 12 + (records[0].date.month - 1)

    start_ym = min(first_ym, end_ym - (min_months - 1))
    start_ym = max(start_ym, end_ym - (max_months - 1))

    series = []
    for ym in range(start_ym, end_ym + 1):
        year, month0 = divmod(ym, 12)
        month = month0 + 1
        items = buckets.get((year, month), [])
        total = sum(r.steps for r in items)
        days_in_month = calendar.monthrange(year, month)[1]
        month_start = date(year, month, 1)
        series.append(
            {
                "month": f"{year:04d}-{month:02d}",
                "label": month_start.strftime("%b %Y"),
                "steps": total,
                "avg_steps": round(total / len(items)) if items else 0,
                "days_logged": len(items),
                "days_in_month": days_in_month,
            }
        )
    return series


@router.get("")
def list_steps(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    limit: int = Query(default=90, ge=1, le=365),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(DailyStep).where(DailyStep.user_id == current_user.id)
    if start_date:
        stmt = stmt.where(DailyStep.date >= start_date)
    if end_date:
        stmt = stmt.where(DailyStep.date <= end_date)
    stmt = stmt.order_by(DailyStep.date.desc()).offset(offset).limit(limit)
    records = list(db.scalars(stmt).all())

    # Full history for accurate period comparisons and highest step day
    all_records = list(
        db.scalars(
            select(DailyStep)
            .where(DailyStep.user_id == current_user.id)
            .order_by(DailyStep.date.asc())
        ).all()
    )

    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    prev_week_start = week_start - timedelta(days=7)
    prev_week_end = week_start - timedelta(days=1)

    month_start = today.replace(day=1)
    prev_month_end = month_start - timedelta(days=1)
    prev_month_start = prev_month_end.replace(day=1)

    this_week = [r for r in all_records if r.date >= week_start and r.date <= today]
    prev_week = [r for r in all_records if prev_week_start <= r.date <= prev_week_end]
    this_month = [r for r in all_records if r.date >= month_start and r.date <= today]
    prev_month = [r for r in all_records if prev_month_start <= r.date <= prev_month_end]

    highest = max(all_records, key=lambda r: r.steps) if all_records else None
    today_record = next((r for r in all_records if r.date == today), None)

    return {
        "records": [StepOut.model_validate(r) for r in records],
        "goal": current_user.daily_step_goal,
        "today_steps": today_record.steps if today_record else 0,
        "highest_day": StepOut.model_validate(highest) if highest else None,
        "this_week": _period_stats(this_week),
        "previous_week": _period_stats(prev_week),
        "this_month": _period_stats(this_month),
        "previous_month": _period_stats(prev_month),
        "weekly_series": _build_weekly_series(all_records),
        "monthly_series": _build_monthly_series(all_records),
    }


@router.post("", response_model=StepOut, status_code=status.HTTP_201_CREATED)
def create_step(
    payload: StepCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StepOut:
    existing = db.scalar(
        select(DailyStep).where(
            DailyStep.user_id == current_user.id,
            DailyStep.date == payload.date,
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Steps for {payload.date.isoformat()} are already logged. Edit the existing entry instead.",
        )

    record = DailyStep(
        user_id=current_user.id,
        date=payload.date,
        steps=payload.steps,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return StepOut.model_validate(record)


@router.put("/{step_id}", response_model=StepOut)
def update_step(
    step_id: int,
    payload: StepUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StepOut:
    record = db.scalar(
        select(DailyStep).where(DailyStep.id == step_id, DailyStep.user_id == current_user.id)
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Step record not found.")

    data = payload.model_dump(exclude_unset=True)
    if "date" in data and data["date"] != record.date:
        duplicate = db.scalar(
            select(DailyStep).where(
                DailyStep.user_id == current_user.id,
                DailyStep.date == data["date"],
                DailyStep.id != record.id,
            )
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Steps for {data['date'].isoformat()} already exist.",
            )

    for field, value in data.items():
        if field == "notes" and value is not None:
            value = value.strip() or None
        setattr(record, field, value)

    db.add(record)
    db.commit()
    db.refresh(record)
    return StepOut.model_validate(record)


@router.delete("/{step_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_step(
    step_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    record = db.scalar(
        select(DailyStep).where(DailyStep.id == step_id, DailyStep.user_id == current_user.id)
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Step record not found.")
    db.delete(record)
    db.commit()
