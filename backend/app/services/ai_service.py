import hashlib
import json
import logging
from datetime import date
from typing import Any, Callable, Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import AIChatMessage, AIReport, AIUsageLog, User
from app.schemas import AIChatMessageOut, AIReportOut
from app.services.ai_analytics import (
    compute_daily_feedback,
    compute_daily_motivation,
    compute_diet_intelligence,
    compute_monthly_report,
    compute_plateau_analysis,
    compute_progress_coach,
    compute_smart_insights,
    compute_weekly_report,
    retrieve_chat_context,
)
from app.services.ai_provider import AIProvider, AIProviderError, get_ai_provider

logger = logging.getLogger(__name__)

DISCLAIMER = (
    "Informational fitness and nutrition insights only, not medical advice. "
    "Nutrition estimates and workout recommendations carry uncertainty; consult a qualified healthcare or fitness professional before major changes."
)


def _hash_payload(payload: dict[str, Any]) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _check_and_increment_usage(db: Session, user_id: int) -> AIUsageLog:
    settings = get_settings()
    today = date.today()
    usage = db.scalar(
        select(AIUsageLog).where(AIUsageLog.user_id == user_id, AIUsageLog.date == today)
    )
    if not usage:
        usage = AIUsageLog(user_id=user_id, date=today, call_count=0)
        db.add(usage)
        db.flush()

    if usage.call_count >= settings.AI_DAILY_USER_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Daily AI usage limit ({settings.AI_DAILY_USER_LIMIT} requests/day) reached. Deterministic analytics remain available.",
        )
    usage.call_count += 1
    db.add(usage)
    return usage


def get_usage_status(db: Session, user: User) -> dict[str, Any]:
    settings = get_settings()
    today = date.today()
    usage = db.scalar(
        select(AIUsageLog).where(AIUsageLog.user_id == user.id, AIUsageLog.date == today)
    )
    used = usage.call_count if usage else 0
    return {
        "ai_enabled": user.ai_enabled,
        "provider": settings.AI_PROVIDER,
        "model": settings.AI_MODEL,
        "provider_configured": bool(settings.GEMINI_API_KEY.strip()),
        "daily_limit": settings.AI_DAILY_USER_LIMIT,
        "calls_used_today": used,
        "calls_remaining_today": max(0, settings.AI_DAILY_USER_LIMIT - used),
    }


def _deterministic_fallback(report_type: str, metrics: dict[str, Any]) -> dict[str, Any]:
    """Generate accurate, zero-fabrication structured JSON when AI is disabled or unavailable."""
    if not metrics.get("has_sufficient_data", True):
        return {
            "headline": "Insufficient data for AI analysis",
            "summary": "Log more workouts, steps, meals, or measurements to unlock personalized insights.",
            "highlights": [],
            "action_items": ["Record today's steps, meals, or gym session to start building history."],
            "data_gaps": ["Not enough recent logs in this period."],
        }

    if report_type in ("smart_insights", "progress_coach"):
        c = metrics["current_30_days"]
        comp = metrics["comparisons"]
        return {
            "headline": "30-Day Progress Summary (Computed Locally)",
            "summary": (
                f"Over the last 30 days you logged {c['workouts']['sessions']} workouts "
                f"({c['workouts']['total_volume_kg']:,} kg volume), averaged {c['steps']['average_per_logged_day']:,} steps/logged day, "
                f"and averaged {c['nutrition']['avg_calories']} kcal / {c['nutrition']['avg_protein_g']}g protein."
            ),
            "highlights": [
                f"Workout sessions vs prior 30d: {comp['workouts_sessions_delta']:+d}",
                f"Steps logged days: {c['steps']['days_logged']} (goal hit {c['steps']['goal_hits']}x)",
                f"Protein target hit on {c['nutrition']['protein_target_days_hit']} of {c['nutrition']['days_logged']} logged diet days",
            ],
            "action_items": [
                "Keep logging workouts, daily steps, and body weight consistently for sharper trends."
            ],
        }

    if report_type == "weekly_report":
        w = metrics["this_week"]
        return {
            "headline": f"Weekly Report · Consistency {metrics['consistency_score']}/100",
            "summary": (
                f"This week: {w['workouts']['sessions']} workouts ({w['workouts']['total_volume_kg']:,} kg), "
                f"{w['steps']['total']:,} total steps, avg {w['nutrition']['avg_calories']} kcal and "
                f"{w['nutrition']['avg_protein_g']}g protein."
            ),
            "highlights": metrics.get("achievements") or ["Logged activity tracked for this week."],
            "action_items": ["Aim to hit both step and protein targets on at least 5 days next week."],
        }

    if report_type == "monthly_report":
        m = metrics["this_month"]
        return {
            "headline": f"Monthly Report ({metrics['month_label']}) · Consistency {metrics['consistency_score']}/100",
            "summary": (
                f"Logged {m['workouts']['sessions']} workouts ({m['workouts']['total_volume_kg']:,} kg), "
                f"{m['steps']['total']:,} steps, and {m['nutrition']['days_logged']} nutrition days."
            ),
            "highlights": metrics.get("achievements") or ["Consistent monthly tracking recorded."],
            "rewards": metrics.get("rewards") or [],
            "action_items": ["Review body measurements and adjust next month's calorie or volume targets if needed."],
        }

    if report_type == "plateau_analysis":
        st = metrics["status"]
        return {
            "headline": (
                "Potential Weight Plateau Detected"
                if metrics.get("plateau_detected")
                else "No Weight Plateau Detected"
            ),
            "summary": (
                f"Status: {st}. Net weight change over {metrics['span_days']} days: "
                f"{metrics.get('net_weight_change_kg')} kg across {metrics['weight_entries_count']} weigh-ins."
            ),
            "possible_factors": (
                [
                    "Calorie intake may match current maintenance expenditure.",
                    "Daily NEAT/step count or workout progression may have stabilized.",
                ]
                if metrics.get("plateau_detected")
                else ["Continue logging weigh-ins weekly/bi-weekly to monitor trends."]
            ),
            "action_items": [
                "Track weight under consistent morning conditions and verify calorie/protein logging accuracy."
            ],
        }

    if report_type == "diet_intelligence":
        n = metrics["nutrition"]
        return {
            "headline": "Nutrition & Macro Analysis",
            "summary": (
                f"14-day average: {n['avg_calories']} kcal/day (goal {n['calorie_goal']}) and "
                f"{n['avg_protein_g']}g protein/day (goal {n['protein_goal_g']}g) for a {metrics['profile']['dietary_preference']} diet."
            ),
            "suggestions": [
                f"Protein gap vs goal: {metrics.get('protein_gap_vs_goal')}g/day.",
                f"Calorie gap vs goal: {metrics.get('calorie_gap_vs_goal')} kcal/day.",
            ],
            "action_items": ["Prioritize a high-protein anchor in each main meal matching your dietary preference."],
        }

    if report_type == "daily_feedback":
        return {
            "headline": f"Daily Check-In ({metrics['target_date']}) · {metrics['goal_achievement_pct']}% Targets Met",
            "summary": (
                f"Steps: {metrics['steps']:,}/{metrics['step_goal']:,} · "
                f"Calories: {metrics['calories']}/{metrics['calorie_goal']} kcal · "
                f"Protein: {metrics['protein_g']}/{metrics['protein_goal_g']}g · "
                f"Workouts: {metrics['workout_sessions']}."
            ),
            "highlights": [
                f"Step goal met: {'Yes' if metrics['step_target_met'] else 'No'}",
                f"Protein goal met: {'Yes' if metrics['protein_target_met'] else 'No'}",
                f"Workout completed: {'Yes' if metrics['workout_completed'] else 'No'}",
            ],
            "action_items": ["Focus on hitting your protein and step targets today."],
        }

    # daily_motivation
    achs = metrics.get("achievements_detected") or []
    return {
        "headline": "Daily Motivation",
        "summary": (
            f"Detected {len(achs)} milestone(s): " + "; ".join(achs)
            if achs
            else "Every logged workout, step, and meal builds long-term momentum."
        ),
        "achievements": achs,
        "action_items": ["Stay consistent with today's planned training and nutrition."],
    }


SYSTEM_PROMPTS: dict[str, str] = {
    "smart_insights": (
        "You are a concise, data-driven fitness analyst. Given verified 30-day vs previous-30-day JSON metrics, "
        "return JSON with keys: headline (string), summary (string), highlights (list of 2-4 short strings), "
        "watchouts (list of 0-3 short strings), action_items (list of 2-3 short practical strings). "
        "Never perform arithmetic or invent missing data. State clearly if data is sparse."
    ),
    "progress_coach": (
        "You are an encouraging, objective AI Progress Coach. Summarize weight changes, calorie/protein averages, "
        "workout frequency, steps, and measurement changes strictly from the JSON provided. Return JSON with keys: "
        "headline (string), summary (string), highlights (list of strings), coaching_notes (list of strings), "
        "action_items (list of strings). Never fabricate numbers."
    ),
    "weekly_report": (
        "You are generating a Sunday Weekly Fitness Report from pre-computed Python metrics. Return JSON with keys: "
        "headline (string), summary (string), highlights (list of strings), improvements_for_next_week (list of strings), "
        "action_items (list of strings). Never alter the provided consistency_score or achievements."
    ),
    "monthly_report": (
        "You are generating an end-of-month Fitness Report from pre-computed Python metrics. Return JSON with keys: "
        "headline (string), summary (string), highlights (list of strings), targets_review (string), "
        "action_items (list of strings). Do not invent rewards or numbers."
    ),
    "plateau_analysis": (
        "You are analyzing potential weight plateau data computed in Python. If status is insufficient_data or "
        "insufficient_span, explain what weigh-ins are needed without fabricating a plateau. Otherwise, analyze "
        "contributing factors (calories, protein, NEAT/steps, training volume). Return JSON with keys: "
        "headline (string), summary (string), possible_factors (list of strings), action_items (list of strings)."
    ),
    "diet_intelligence": (
        "You are a practical nutrition analyst. Use the user's fitness_goal, target_weight_kg, activity_level, "
        "dietary_preference, and 14-day nutrition averages to give realistic food & macro suggestions. Return JSON "
        "with keys: headline (string), summary (string), suggestions (list of 3-4 practical strings respecting dietary_preference), "
        "meal_timing_tips (list of 2 strings), action_items (list of 2 strings). Never invent logged foods."
    ),
    "daily_feedback": (
        "You are generating a noon Daily Feedback check-in based on yesterday's verified logs. Return JSON with keys: "
        "headline (string), summary (string), highlights (list of strings), today_focus (string), action_items (list of 2 strings)."
    ),
    "daily_motivation": (
        "You are generating a short Daily Motivation & appreciation message grounded strictly in achievements_detected "
        "and recent_7_days. Never invent achievements if achievements_detected is empty. Return JSON with keys: "
        "headline (string), summary (string), appreciation_note (string), action_items (list of 1-2 strings)."
    ),
}


def generate_or_get_report(
    db: Session,
    user: User,
    report_type: str,
    compute_fn: Callable[..., tuple[date, date, dict[str, Any]]],
    compute_kwargs: Optional[dict[str, Any]] = None,
    force_refresh: bool = False,
    provider: Optional[AIProvider] = None,
    respect_rate_limit: bool = True,
) -> AIReportOut:
    kwargs = compute_kwargs or {}
    period_start, period_end, metrics = compute_fn(db, user, **kwargs)
    report_date = period_end
    input_hash = _hash_payload(metrics)

    existing = db.scalar(
        select(AIReport).where(
            AIReport.user_id == user.id,
            AIReport.report_type == report_type,
            AIReport.period_start == period_start,
            AIReport.period_end == period_end,
        )
    )

    if existing and not force_refresh and existing.input_hash == input_hash:
        return AIReportOut(
            id=existing.id,
            report_type=existing.report_type,
            period_start=existing.period_start,
            period_end=existing.period_end,
            report_date=existing.report_date,
            metrics=json.loads(existing.metrics_json),
            insights=json.loads(existing.ai_json),
            provider=existing.provider,
            model=existing.model,
            used_fallback=existing.used_fallback,
            cached=True,
            disclaimer=DISCLAIMER,
            created_at=existing.created_at,
            updated_at=existing.updated_at,
        )

    ai_provider = provider or get_ai_provider()
    used_fallback = False
    used_provider_name = ai_provider.provider_name
    used_model_name = ai_provider.model_name

    # Never call external AI if user disabled AI, provider is disabled, or data is missing
    if (
        not user.ai_enabled
        or ai_provider.provider_name == "deterministic"
        or not metrics.get("has_sufficient_data", True)
    ):
        ai_json = _deterministic_fallback(report_type, metrics)
        used_fallback = True
        used_provider_name = "deterministic"
        used_model_name = "python-sql-engine"
    else:
        try:
            if respect_rate_limit:
                _check_and_increment_usage(db, user.id)
            ai_json = ai_provider.generate_structured(SYSTEM_PROMPTS[report_type], metrics)
        except HTTPException:
            # Propagate explicit 429 rate-limit to caller if directly requested, or fallback?
            # Keeping core app non-blocking: return deterministic fallback with note if rate-limited!
            ai_json = _deterministic_fallback(report_type, metrics)
            ai_json["rate_limit_note"] = "Daily AI request limit reached; showing local analytics summary."
            used_fallback = True
            used_provider_name = "deterministic"
            used_model_name = "python-sql-engine"
        except AIProviderError as exc:
            logger.warning("AI fallback for %s (user %s): %s", report_type, user.id, exc)
            ai_json = _deterministic_fallback(report_type, metrics)
            used_fallback = True
            used_provider_name = "deterministic"
            used_model_name = "python-sql-engine"

    metrics_str = json.dumps(metrics)
    ai_str = json.dumps(ai_json)

    if existing:
        existing.report_date = report_date
        existing.input_hash = input_hash
        existing.metrics_json = metrics_str
        existing.ai_json = ai_str
        existing.provider = used_provider_name
        existing.model = used_model_name
        existing.used_fallback = used_fallback
        db.add(existing)
        db.commit()
        db.refresh(existing)
        record = existing
    else:
        record = AIReport(
            user_id=user.id,
            report_type=report_type,
            period_start=period_start,
            period_end=period_end,
            report_date=report_date,
            input_hash=input_hash,
            metrics_json=metrics_str,
            ai_json=ai_str,
            provider=used_provider_name,
            model=used_model_name,
            used_fallback=used_fallback,
        )
        db.add(record)
        db.commit()
        db.refresh(record)

    return AIReportOut(
        id=record.id,
        report_type=record.report_type,
        period_start=record.period_start,
        period_end=record.period_end,
        report_date=record.report_date,
        metrics=metrics,
        insights=ai_json,
        provider=record.provider,
        model=record.model,
        used_fallback=record.used_fallback,
        cached=False,
        disclaimer=DISCLAIMER,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


REPORT_BUILDERS: dict[str, Callable[..., tuple[date, date, dict[str, Any]]]] = {
    "smart_insights": compute_smart_insights,
    "progress_coach": compute_progress_coach,
    "weekly_report": compute_weekly_report,
    "monthly_report": compute_monthly_report,
    "plateau_analysis": compute_plateau_analysis,
    "diet_intelligence": compute_diet_intelligence,
    "daily_feedback": compute_daily_feedback,
    "daily_motivation": compute_daily_motivation,
}


def chat_with_coach(
    db: Session,
    user: User,
    user_message: str,
    provider: Optional[AIProvider] = None,
) -> tuple[AIChatMessageOut, AIChatMessageOut]:
    context = retrieve_chat_context(db, user)
    history_rows = list(
        db.scalars(
            select(AIChatMessage)
            .where(AIChatMessage.user_id == user.id)
            .order_by(AIChatMessage.created_at.desc(), AIChatMessage.id.desc())
            .limit(8)
        ).all()
    )
    history = [{"role": m.role, "content": m.content} for m in reversed(history_rows)]

    user_msg = AIChatMessage(
        user_id=user.id,
        role="user",
        content=user_message.strip(),
        context_summary_json=None,
    )
    db.add(user_msg)
    db.flush()

    ai_provider = provider or get_ai_provider()
    system_prompt = (
        "You are LetMeFit AI Coach. Answer the user's question concisely using ONLY the verified "
        "fitness context JSON provided. Never invent workouts, meals, weights, or measurements. "
        "If data is missing, state clearly what is not logged yet. Add a brief reminder when giving "
        "nutrition or training suggestions that estimates are informational only."
    )

    if not user.ai_enabled or ai_provider.provider_name == "deterministic":
        l7 = context["last_7_days"]
        reply_text = (
            f"AI chat is currently using local summary mode. Over the last 7 days you logged "
            f"{l7['workouts']['sessions']} workouts ({l7['workouts']['total_volume_kg']} kg volume), "
            f"{l7['steps']['total']:,} steps, and averaged {l7['nutrition']['avg_calories']} kcal / "
            f"{l7['nutrition']['avg_protein_g']}g protein."
        )
    else:
        _check_and_increment_usage(db, user.id)
        try:
            reply_text = ai_provider.chat(system_prompt, history, user_message.strip(), context)
        except AIProviderError as exc:
            logger.warning("AI chat fallback for user %s: %s", user.id, exc)
            l7 = context["last_7_days"]
            reply_text = (
                f"The external AI service is temporarily unavailable, so here is your verified 7-day summary: "
                f"{l7['workouts']['sessions']} workouts ({l7['workouts']['total_volume_kg']} kg), "
                f"{l7['steps']['total']:,} steps, avg {l7['nutrition']['avg_calories']} kcal and "
                f"{l7['nutrition']['avg_protein_g']}g protein."
            )

    assistant_msg = AIChatMessage(
        user_id=user.id,
        role="assistant",
        content=reply_text,
        context_summary_json=json.dumps({"today": context["today"]}),
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    return AIChatMessageOut.model_validate(user_msg), AIChatMessageOut.model_validate(assistant_msg)
