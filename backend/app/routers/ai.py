from datetime import date
import json
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import AIChatMessage, AIReport, User
from app.schemas import AIChatMessageOut, AIChatRequest, AIReportOut
from app.services.ai_analytics import (
    compute_daily_feedback,
    compute_daily_motivation,
    compute_diet_intelligence,
    compute_monthly_report,
    compute_plateau_analysis,
    compute_progress_coach,
    compute_smart_insights,
    compute_weekly_report,
)
from app.services.ai_scheduler import run_due_scheduled_reports
from app.services.ai_service import (
    DISCLAIMER,
    chat_with_coach,
    generate_or_get_report,
    get_usage_status,
)

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.get("/status")
def ai_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return get_usage_status(db, current_user)


# --- Phase 1: Smart Insights, Progress Coach, Weekly/Monthly Reports, Plateau ---


@router.get("/smart-insights", response_model=AIReportOut)
def get_smart_insights(
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "smart_insights",
        compute_smart_insights,
        force_refresh=refresh,
    )


@router.get("/progress-coach", response_model=AIReportOut)
def get_progress_coach(
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "progress_coach",
        compute_progress_coach,
        force_refresh=refresh,
    )


@router.get("/weekly-report", response_model=AIReportOut)
def get_weekly_report(
    sunday_date: Optional[date] = Query(default=None),
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "weekly_report",
        compute_weekly_report,
        {"target_sunday": sunday_date},
        force_refresh=refresh,
    )


@router.get("/monthly-report", response_model=AIReportOut)
def get_monthly_report(
    year: Optional[int] = Query(default=None, ge=2020, le=2100),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "monthly_report",
        compute_monthly_report,
        {"year": year, "month": month},
        force_refresh=refresh,
    )


@router.get("/plateau", response_model=AIReportOut)
def get_plateau_analysis(
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "plateau_analysis",
        compute_plateau_analysis,
        force_refresh=refresh,
    )


# --- Phase 2: Diet Intelligence, Daily Feedback, Daily Motivation, Reports History & Chat ---


@router.get("/diet-suggestions", response_model=AIReportOut)
def get_diet_suggestions(
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "diet_intelligence",
        compute_diet_intelligence,
        force_refresh=refresh,
    )


@router.get("/daily-feedback", response_model=AIReportOut)
def get_daily_feedback(
    target_date: Optional[date] = Query(default=None),
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "daily_feedback",
        compute_daily_feedback,
        {"target_date": target_date},
        force_refresh=refresh,
    )


@router.get("/daily-motivation", response_model=AIReportOut)
def get_daily_motivation(
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIReportOut:
    return generate_or_get_report(
        db,
        current_user,
        "daily_motivation",
        compute_daily_motivation,
        force_refresh=refresh,
    )


@router.get("/reports", response_model=list[AIReportOut])
def list_saved_reports(
    report_type: Optional[str] = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AIReportOut]:
    stmt = select(AIReport).where(AIReport.user_id == current_user.id)
    if report_type:
        stmt = stmt.where(AIReport.report_type == report_type)
    rows = list(
        db.scalars(
            stmt.order_by(AIReport.report_date.desc(), AIReport.updated_at.desc()).limit(limit)
        ).all()
    )
    return [
        AIReportOut(
            id=r.id,
            report_type=r.report_type,
            period_start=r.period_start,
            period_end=r.period_end,
            report_date=r.report_date,
            metrics=json.loads(r.metrics_json),
            insights=json.loads(r.ai_json),
            provider=r.provider,
            model=r.model,
            used_fallback=r.used_fallback,
            cached=True,
            disclaimer=DISCLAIMER,
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


@router.get("/chat", response_model=list[AIChatMessageOut])
def get_chat_history(
    limit: int = Query(default=40, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AIChatMessageOut]:
    rows = list(
        db.scalars(
            select(AIChatMessage)
            .where(AIChatMessage.user_id == current_user.id)
            .order_by(AIChatMessage.created_at.desc(), AIChatMessage.id.desc())
            .limit(limit)
        ).all()
    )
    return [AIChatMessageOut.model_validate(m) for m in reversed(rows)]


@router.post("/chat")
def post_chat_message(
    payload: AIChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    user_msg, assistant_msg = chat_with_coach(db, current_user, payload.message)
    return {
        "user_message": user_msg,
        "assistant_message": assistant_msg,
        "disclaimer": DISCLAIMER,
    }


@router.delete("/chat", status_code=204)
def clear_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    rows = list(
        db.scalars(select(AIChatMessage).where(AIChatMessage.user_id == current_user.id)).all()
    )
    for row in rows:
        db.delete(row)
    db.commit()


@router.post("/scheduler/run-due")
def trigger_due_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Trigger scheduled reports if due for the authenticated user."""
    return {"ran": run_due_scheduled_reports(db, user_id=current_user.id)}
