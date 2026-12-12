from datetime import date, timedelta
import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import BodyMeasurement, User
from app.schemas import MeasurementCreate, MeasurementOut, MeasurementUpdate

router = APIRouter(prefix="/api/measurements", tags=["measurements"])

METRIC_LABELS = [
    ("chest_cm", "Chest", "cm"),
    ("waist_cm", "Waist", "cm"),
    ("neck_cm", "Neck", "cm"),
    ("hip_cm", "Hip", "cm"),
    ("biceps_normal_cm", "Biceps (Normal)", "cm"),
    ("biceps_pumped_cm", "Biceps (Pumped)", "cm"),
    ("thigh_cm", "Thigh", "cm"),
    ("calf_cm", "Calf", "cm"),
    ("weight_kg", "Body Weight", "kg"),
    ("body_fat_pct", "Body Fat", "%"),
]


def _compute_navy_body_fat(
    gender: str,
    height_cm: Optional[float],
    waist_cm: Optional[float],
    neck_cm: Optional[float],
    hip_cm: Optional[float] = None,
) -> Optional[float]:
    """Compute U.S. Navy body fat percentage from metric circumferences."""
    if not height_cm or not waist_cm or not neck_cm or height_cm <= 0:
        return None
    if gender == "female":
        if not hip_cm or (waist_cm + hip_cm - neck_cm) <= 0:
            return None
        denom = (
            1.29579
            - 0.35004 * math.log10(waist_cm + hip_cm - neck_cm)
            + 0.22100 * math.log10(height_cm)
        )
    else:
        if (waist_cm - neck_cm) <= 0:
            return None
        denom = (
            1.0324
            - 0.19077 * math.log10(waist_cm - neck_cm)
            + 0.15456 * math.log10(height_cm)
        )
    if denom <= 0:
        return None
    pct = (495.0 / denom) - 450.0
    if pct < 2.0 or pct > 75.0:
        return None
    return round(pct, 1)


def _has_any_metric(payload: MeasurementCreate | MeasurementUpdate) -> bool:
    return any(
        getattr(payload, field) is not None
        for field, _, _ in METRIC_LABELS
    )


def _build_comparisons(latest: Optional[BodyMeasurement], previous: Optional[BodyMeasurement]) -> list[dict]:
    if not latest:
        return []
    comparisons = []
    for field, label, unit in METRIC_LABELS:
        curr = getattr(latest, field)
        prev = getattr(previous, field) if previous else None
        abs_change = round(curr - prev, 2) if (curr is not None and prev is not None) else None
        pct_change = (
            round(((curr - prev) / prev) * 100, 2)
            if (curr is not None and prev is not None and prev != 0)
            else None
        )
        comparisons.append(
            {
                "field": field,
                "label": label,
                "unit": unit,
                "current": curr,
                "previous": prev,
                "absolute_change": abs_change,
                "percent_change": pct_change,
            }
        )
    return comparisons


@router.get("")
def list_measurements(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(BodyMeasurement).where(BodyMeasurement.user_id == current_user.id)
    if start_date:
        stmt = stmt.where(BodyMeasurement.measured_at >= start_date)
    if end_date:
        stmt = stmt.where(BodyMeasurement.measured_at <= end_date)
    records = list(db.scalars(stmt.order_by(BodyMeasurement.measured_at.desc(), BodyMeasurement.id.desc())).all())

    all_desc = list(
        db.scalars(
            select(BodyMeasurement)
            .where(BodyMeasurement.user_id == current_user.id)
            .order_by(BodyMeasurement.measured_at.desc(), BodyMeasurement.id.desc())
        ).all()
    )
    latest = all_desc[0] if len(all_desc) >= 1 else None
    previous = all_desc[1] if len(all_desc) >= 2 else None

    days_since_last = (date.today() - latest.measured_at).days if latest else None
    next_due_date = (
        latest.measured_at + timedelta(days=current_user.measurement_interval_days)
        if latest
        else None
    )

    return {
        "records": [MeasurementOut.model_validate(r) for r in records],
        "latest": MeasurementOut.model_validate(latest) if latest else None,
        "previous": MeasurementOut.model_validate(previous) if previous else None,
        "comparison": _build_comparisons(latest, previous),
        "interval_days": current_user.measurement_interval_days,
        "days_since_last": days_since_last,
        "next_due_date": next_due_date,
    }


@router.post("", response_model=MeasurementOut, status_code=status.HTTP_201_CREATED)
def create_measurement(
    payload: MeasurementCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MeasurementOut:
    if not _has_any_metric(payload):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please enter at least one measurement or body weight.",
        )

    data = payload.model_dump()
    if data.get("body_fat_pct") is None:
        computed = _compute_navy_body_fat(
            gender=current_user.gender,
            height_cm=current_user.height_cm,
            waist_cm=data.get("waist_cm"),
            neck_cm=data.get("neck_cm"),
            hip_cm=data.get("hip_cm"),
        )
        if computed is not None:
            data["body_fat_pct"] = computed

    record = BodyMeasurement(user_id=current_user.id, **data)
    db.add(record)
    db.commit()
    db.refresh(record)
    return MeasurementOut.model_validate(record)


@router.put("/{measurement_id}", response_model=MeasurementOut)
def update_measurement(
    measurement_id: int,
    payload: MeasurementUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MeasurementOut:
    record = db.scalar(
        select(BodyMeasurement).where(
            BodyMeasurement.id == measurement_id,
            BodyMeasurement.user_id == current_user.id,
        )
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Measurement record not found.")

    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        if field == "notes" and value is not None:
            value = value.strip() or None
        setattr(record, field, value)

    if "body_fat_pct" not in data and (
        "waist_cm" in data or "neck_cm" in data or "hip_cm" in data
    ):
        computed = _compute_navy_body_fat(
            gender=current_user.gender,
            height_cm=current_user.height_cm,
            waist_cm=record.waist_cm,
            neck_cm=record.neck_cm,
            hip_cm=record.hip_cm,
        )
        if computed is not None:
            record.body_fat_pct = computed

    db.add(record)
    db.commit()
    db.refresh(record)
    return MeasurementOut.model_validate(record)


@router.delete("/{measurement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_measurement(
    measurement_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    record = db.scalar(
        select(BodyMeasurement).where(
            BodyMeasurement.id == measurement_id,
            BodyMeasurement.user_id == current_user.id,
        )
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Measurement record not found.")
    db.delete(record)
    db.commit()
