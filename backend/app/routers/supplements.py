from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import SupplementLog, User
from app.schemas import SupplementLogCreate, SupplementLogOut, SupplementLogUpdate

router = APIRouter(prefix="/api/supplements", tags=["supplements"])


def _serialize(row: SupplementLog) -> SupplementLogOut:
    end_ref = row.finished_at or date.today()
    days_used = max(0, (end_ref - row.started_at).days + 1) if end_ref >= row.started_at else 0
    return SupplementLogOut(
        id=row.id,
        category=row.category,
        sub_type=row.sub_type,
        name=row.name,
        brand=row.brand,
        pack_size=row.pack_size,
        started_at=row.started_at,
        finished_at=row.finished_at,
        status=row.status,
        days_used=days_used,
        notes=row.notes,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("")
def list_supplements(
    category: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(SupplementLog).where(SupplementLog.user_id == current_user.id)
    if category and category != "All":
        stmt = stmt.where(SupplementLog.category == category)
    rows = list(
        db.scalars(
            stmt.order_by(SupplementLog.started_at.desc(), SupplementLog.id.desc())
        ).all()
    )

    all_rows = (
        rows
        if (not category or category == "All")
        else list(
            db.scalars(
                select(SupplementLog)
                .where(SupplementLog.user_id == current_user.id)
                .order_by(SupplementLog.started_at.desc(), SupplementLog.id.desc())
            ).all()
        )
    )

    last_started_by_category: dict[str, dict] = {}
    for r in all_rows:
        if r.category not in last_started_by_category:
            last_started_by_category[r.category] = _serialize(r).model_dump(mode="json")

    serialized = [_serialize(r) for r in rows]
    return {
        "active": [item for item in serialized if item.status == "active"],
        "history": serialized,
        "last_started_by_category": last_started_by_category,
    }


@router.post("", response_model=SupplementLogOut, status_code=status.HTTP_201_CREATED)
def create_supplement(
    payload: SupplementLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SupplementLogOut:
    if payload.finished_at and payload.finished_at < payload.started_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Finished date cannot be earlier than start date.",
        )

    row = SupplementLog(
        user_id=current_user.id,
        category=payload.category.strip(),
        sub_type=payload.sub_type.strip() if payload.sub_type else None,
        name=payload.name.strip(),
        brand=payload.brand.strip() if payload.brand else None,
        pack_size=payload.pack_size.strip() if payload.pack_size else None,
        started_at=payload.started_at,
        finished_at=payload.finished_at,
        status="finished" if payload.finished_at else "active",
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.put("/{supplement_id}", response_model=SupplementLogOut)
def update_supplement(
    supplement_id: int,
    payload: SupplementLogUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SupplementLogOut:
    row = db.scalar(
        select(SupplementLog).where(
            SupplementLog.id == supplement_id,
            SupplementLog.user_id == current_user.id,
        )
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplement log not found.")

    data = payload.model_dump(exclude_unset=True)
    clear_finished = data.pop("clear_finished_at", False)
    for field, value in data.items():
        if isinstance(value, str):
            value = value.strip() or None
        if field in ("category", "name") and value is None:
            continue
        setattr(row, field, value)

    if clear_finished:
        row.finished_at = None

    if row.finished_at and row.finished_at < row.started_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Finished date cannot be earlier than start date.",
        )

    row.status = "finished" if row.finished_at else "active"
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.post("/{supplement_id}/finish", response_model=SupplementLogOut)
def mark_supplement_finished(
    supplement_id: int,
    finished_at: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SupplementLogOut:
    row = db.scalar(
        select(SupplementLog).where(
            SupplementLog.id == supplement_id,
            SupplementLog.user_id == current_user.id,
        )
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplement log not found.")

    end_date = finished_at or date.today()
    if end_date < row.started_at:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Finished date cannot be earlier than start date.",
        )
    row.finished_at = end_date
    row.status = "finished"
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.delete("/{supplement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplement(
    supplement_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    row = db.scalar(
        select(SupplementLog).where(
            SupplementLog.id == supplement_id,
            SupplementLog.user_id == current_user.id,
        )
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplement log not found.")
    db.delete(row)
    db.commit()
