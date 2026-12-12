from collections import defaultdict
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import DietLog, FoodItem, User
from app.schemas import (
    MEAL_TYPES,
    DietLogCreate,
    DietLogOut,
    DietLogUpdate,
    FoodItemCreate,
    FoodItemOut,
    NutritionEstimateRequest,
    NutritionEstimateResponse,
)
from app.services.ai_provider import AIProviderError, get_ai_provider
from app.services.ai_service import _check_and_increment_usage

router = APIRouter(prefix="/api/diet", tags=["diet"])


def _sum_macros(logs: list[DietLog]) -> dict:
    return {
        "calories": round(sum(l.calories for l in logs), 1),
        "protein_g": round(sum(l.protein_g for l in logs), 1),
        "carbs_g": round(sum(l.carbs_g for l in logs), 1),
        "fat_g": round(sum(l.fat_g for l in logs), 1),
        "fiber_g": round(sum(l.fiber_g for l in logs), 1),
    }


def _avg_macros(logs: list[DietLog]) -> dict:
    if not logs:
        return {"calories": 0.0, "protein_g": 0.0, "carbs_g": 0.0, "fat_g": 0.0, "fiber_g": 0.0, "days_logged": 0}
    days = {l.date for l in logs}
    n = len(days)
    totals = _sum_macros(logs)
    return {
        "calories": round(totals["calories"] / n, 1),
        "protein_g": round(totals["protein_g"] / n, 1),
        "carbs_g": round(totals["carbs_g"] / n, 1),
        "fat_g": round(totals["fat_g"] / n, 1),
        "fiber_g": round(totals["fiber_g"] / n, 1),
        "days_logged": n,
    }


@router.get("/foods", response_model=list[FoodItemOut])
def list_food_items(
    q: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FoodItemOut]:
    stmt = select(FoodItem).where(
        or_(FoodItem.user_id.is_(None), FoodItem.user_id == current_user.id)
    )
    if q:
        stmt = stmt.where(FoodItem.name.ilike(f"%{q.strip()}%"))
    items = list(db.scalars(stmt.order_by(FoodItem.user_id.desc(), FoodItem.name.asc()).limit(100)).all())
    return [FoodItemOut.model_validate(item) for item in items]


@router.post("/foods", response_model=FoodItemOut, status_code=status.HTTP_201_CREATED)
def create_food_item(
    payload: FoodItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FoodItemOut:
    item = FoodItem(
        user_id=current_user.id,
        name=payload.name.strip(),
        default_quantity=payload.default_quantity,
        default_unit=payload.default_unit,
        calories=payload.calories,
        protein_g=payload.protein_g,
        carbs_g=payload.carbs_g,
        fat_g=payload.fat_g,
        fiber_g=payload.fiber_g,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return FoodItemOut.model_validate(item)


@router.post("/estimate", response_model=NutritionEstimateResponse)
def estimate_nutrition(
    payload: NutritionEstimateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NutritionEstimateResponse:
    """Auto-fill nutrition from food_items DB (exact/partial match) or optional Gemini estimate."""
    name_clean = payload.food_name.strip()
    candidates = list(
        db.scalars(
            select(FoodItem)
            .where(
                or_(FoodItem.user_id.is_(None), FoodItem.user_id == current_user.id),
                FoodItem.name.ilike(f"%{name_clean}%"),
            )
            .order_by(FoodItem.user_id.desc(), FoodItem.name.asc())
            .limit(10)
        ).all()
    )

    # Prefer exact case-insensitive match or matching default_unit
    matched = next(
        (c for c in candidates if c.name.lower() == name_clean.lower() and c.default_unit == payload.unit),
        None,
    ) or next(
        (c for c in candidates if c.name.lower() == name_clean.lower()),
        None,
    ) or next(
        (c for c in candidates if c.default_unit == payload.unit),
        None,
    )

    if matched and matched.default_unit == payload.unit and matched.default_quantity > 0:
        ratio = payload.quantity / matched.default_quantity
        return NutritionEstimateResponse(
            food_item_id=matched.id,
            calories=round(matched.calories * ratio, 1),
            protein_g=round(matched.protein_g * ratio, 1),
            carbs_g=round(matched.carbs_g * ratio, 1),
            fat_g=round(matched.fat_g * ratio, 1),
            fiber_g=round(matched.fiber_g * ratio, 1),
            source="database",
            note=f"Matched '{matched.name}' from your food library. Feel free to edit.",
        )

    provider = get_ai_provider()
    if not current_user.ai_enabled or provider.provider_name == "deterministic":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                "Food not found with that unit in your library, and AI auto-estimation is disabled or unconfigured. "
                "Please enter nutrition values manually."
            ),
        )

    _check_and_increment_usage(db, current_user.id)
    system_prompt = (
        "You are a nutrition reference estimator. Given food_name, quantity, and unit, estimate typical "
        "calories (kcal), protein_g, carbs_g, fat_g, and fiber_g. Return ONLY valid JSON with numeric keys: "
        "calories, protein_g, carbs_g, fat_g, fiber_g (all >= 0 floats). Be realistic for standard portions."
    )
    try:
        est = provider.generate_structured(
            system_prompt,
            {
                "food_name": name_clean,
                "quantity": payload.quantity,
                "unit": payload.unit,
            },
        )
        db.commit()
        return NutritionEstimateResponse(
            food_item_id=None,
            calories=max(0.0, round(float(est.get("calories", 0)), 1)),
            protein_g=max(0.0, round(float(est.get("protein_g", 0)), 1)),
            carbs_g=max(0.0, round(float(est.get("carbs_g", 0)), 1)),
            fat_g=max(0.0, round(float(est.get("fat_g", 0)), 1)),
            fiber_g=max(0.0, round(float(est.get("fiber_g", 0)), 1)),
            source="ai_estimate",
            note="AI-estimated nutrition values. Review and edit if needed before saving.",
        )
    except (AIProviderError, ValueError, TypeError) as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Auto-estimate is temporarily unavailable ({exc}). Please enter nutrition values manually.",
        ) from exc


@router.get("")
def get_diet_summary(
    target_date: Optional[date] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    active_date = target_date or date.today()
    trend_end = end_date or active_date
    trend_start = start_date or (trend_end - timedelta(days=29))

    day_logs = list(
        db.scalars(
            select(DietLog)
            .where(DietLog.user_id == current_user.id, DietLog.date == active_date)
            .order_by(DietLog.created_at.asc())
        ).all()
    )

    by_meal = {}
    for meal in MEAL_TYPES:
        meal_logs = [l for l in day_logs if l.meal_type == meal]
        by_meal[meal] = {
            "totals": _sum_macros(meal_logs),
            "logs": [DietLogOut.model_validate(l) for l in meal_logs],
        }

    range_logs = list(
        db.scalars(
            select(DietLog)
            .where(
                DietLog.user_id == current_user.id,
                DietLog.date >= trend_start,
                DietLog.date <= trend_end,
            )
            .order_by(DietLog.date.asc())
        ).all()
    )

    grouped_by_date: dict[date, list[DietLog]] = defaultdict(list)
    for l in range_logs:
        grouped_by_date[l.date].append(l)

    daily_trends = [
        {"date": d.isoformat(), **_sum_macros(items)}
        for d, items in sorted(grouped_by_date.items())
    ]

    today = date.today()
    week_logs = list(
        db.scalars(
            select(DietLog).where(
                DietLog.user_id == current_user.id,
                DietLog.date >= today - timedelta(days=6),
                DietLog.date <= today,
            )
        ).all()
    )
    month_logs = list(
        db.scalars(
            select(DietLog).where(
                DietLog.user_id == current_user.id,
                DietLog.date >= today - timedelta(days=29),
                DietLog.date <= today,
            )
        ).all()
    )

    return {
        "date": active_date.isoformat(),
        "daily_totals": _sum_macros(day_logs),
        "by_meal": by_meal,
        "logs": [DietLogOut.model_validate(l) for l in day_logs],
        "daily_trends": daily_trends,
        "weekly_averages": _avg_macros(week_logs),
        "monthly_averages": _avg_macros(month_logs),
        "goals": {
            "calories": current_user.daily_calorie_goal,
            "protein_g": current_user.daily_protein_goal,
        },
    }


@router.post("", response_model=DietLogOut, status_code=status.HTTP_201_CREATED)
def create_diet_log(
    payload: DietLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DietLogOut:
    food_item_id = payload.food_item_id
    if food_item_id is not None:
        food_item = db.scalar(
            select(FoodItem).where(
                FoodItem.id == food_item_id,
                or_(FoodItem.user_id.is_(None), FoodItem.user_id == current_user.id),
            )
        )
        if not food_item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Food item not found.")

    if payload.save_as_food_item and food_item_id is None:
        saved = FoodItem(
            user_id=current_user.id,
            name=payload.food_name.strip(),
            default_quantity=payload.quantity,
            default_unit=payload.unit,
            calories=payload.calories,
            protein_g=payload.protein_g,
            carbs_g=payload.carbs_g,
            fat_g=payload.fat_g,
            fiber_g=payload.fiber_g,
        )
        db.add(saved)
        db.flush()
        food_item_id = saved.id

    log = DietLog(
        user_id=current_user.id,
        food_item_id=food_item_id,
        date=payload.date,
        meal_type=payload.meal_type,
        food_name=payload.food_name.strip(),
        quantity=payload.quantity,
        unit=payload.unit,
        calories=payload.calories,
        protein_g=payload.protein_g,
        carbs_g=payload.carbs_g,
        fat_g=payload.fat_g,
        fiber_g=payload.fiber_g,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return DietLogOut.model_validate(log)


@router.put("/{log_id}", response_model=DietLogOut)
def update_diet_log(
    log_id: int,
    payload: DietLogUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DietLogOut:
    log = db.scalar(
        select(DietLog).where(DietLog.id == log_id, DietLog.user_id == current_user.id)
    )
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Diet entry not found.")

    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        if field == "food_name" and value is not None:
            value = value.strip()
        elif field == "notes" and value is not None:
            value = value.strip() or None
        setattr(log, field, value)

    db.add(log)
    db.commit()
    db.refresh(log)
    return DietLogOut.model_validate(log)


@router.delete("/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_diet_log(
    log_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    log = db.scalar(
        select(DietLog).where(DietLog.id == log_id, DietLog.user_id == current_user.id)
    )
    if not log:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Diet entry not found.")
    db.delete(log)
    db.commit()
