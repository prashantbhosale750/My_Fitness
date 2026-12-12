from datetime import date, datetime, timedelta
import json

from sqlalchemy import select

from app.models import AIReport, User
from app.services.ai_analytics import (
    compute_plateau_analysis,
    compute_smart_insights,
    compute_weekly_report,
)
from app.services.ai_provider import AIProvider, AIProviderError
from app.services.ai_scheduler import run_due_scheduled_reports
from app.services.ai_service import chat_with_coach, generate_or_get_report
from tests.conftest import TestingSessionLocal
from tests.test_api import register_and_auth


class SpyMockProvider(AIProvider):
    provider_name = "mock-gemini"
    model_name = "gemini-3.5-flash-lite"

    def __init__(self, fail: bool = False):
        self.fail = fail
        self.calls: list[dict] = []

    def generate_structured(self, system_prompt: str, payload: dict) -> dict:
        self.calls.append({"system": system_prompt, "payload": payload})
        if self.fail:
            raise AIProviderError("Simulated outage")
        return {
            "headline": "Mock AI Insight",
            "summary": "Verified summary from anonymized JSON.",
            "highlights": ["Consistent training observed"],
            "action_items": ["Maintain protein intake"],
        }

    def chat(self, system_prompt: str, history: list[dict], user_message: str, context_json: dict) -> str:
        self.calls.append({"user_message": user_message, "context": context_json})
        if self.fail:
            raise AIProviderError("Simulated chat outage")
        l7 = context_json["last_7_days"]
        return f"You logged {l7['workouts']['sessions']} workouts and {l7['steps']['total']} steps in the last 7 days."


def _seed_user_fitness_history(client, headers):
    today = date.today()
    # Profile settings
    client.put(
        "/api/auth/settings",
        json={
            "daily_step_goal": 10000,
            "daily_calorie_goal": 2200,
            "daily_protein_goal": 150,
            "target_weight_kg": 74.0,
            "activity_level": "active",
            "dietary_preference": "vegetarian",
            "fitness_goal": "fat_loss",
        },
        headers=headers,
    )

    # Steps across current 30d and previous 30d
    for offset in [1, 2, 3, 5, 35, 38]:
        d = (today - timedelta(days=offset)).isoformat()
        client.post("/api/steps", json={"date": d, "steps": 10500 if offset < 30 else 7000}, headers=headers)

    # Diet logs
    for offset in [1, 2]:
        d = (today - timedelta(days=offset)).isoformat()
        client.post(
            "/api/diet",
            json={
                "date": d,
                "meal_type": "Lunch",
                "food_name": "Paneer & Rice",
                "quantity": 300,
                "unit": "g",
                "calories": 2100,
                "protein_g": 155,
                "carbs_g": 210,
                "fat_g": 65,
                "fiber_g": 28,
            },
            headers=headers,
        )

    # Measurements spanning ~22 days (plateau scenario: 76.0 -> 76.1 -> 76.0)
    for offset, w in [(22, 76.0), (11, 76.1), (1, 76.0)]:
        d = (today - timedelta(days=offset)).isoformat()
        client.post(
            "/api/measurements",
            json={"measured_at": d, "chest_cm": 101.0, "waist_cm": 82.0, "weight_kg": w},
            headers=headers,
        )

    # Workout session
    exercises = client.get("/api/exercises?q=Bench", headers=headers).json()
    ex_id = exercises[0]["id"]
    client.post(
        "/api/workouts",
        json={
            "date": (today - timedelta(days=1)).isoformat(),
            "title": "Push Day",
            "exercises": [
                {
                    "exercise_id": ex_id,
                    "order_index": 0,
                    "sets": [
                        {"set_number": 1, "reps": 10, "weight_kg": 60},
                        {"set_number": 2, "reps": 8, "weight_kg": 70},
                    ],
                }
            ],
        },
        headers=headers,
    )


def test_phase1_analytics_caching_dedup_and_pii_protection(client):
    headers = register_and_auth(client, "private.email@example.com", "Secret Real Name")
    _seed_user_fitness_history(client, headers)

    db = TestingSessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == "private.email@example.com"))
        provider = SpyMockProvider()

        # 1. Smart Insights -> calls AI once and caches in PostgreSQL/SQLite
        r1 = generate_or_get_report(db, user, "smart_insights", compute_smart_insights, provider=provider)
        assert r1.cached is False
        assert r1.used_fallback is False
        assert r1.metrics["current_30_days"]["steps"]["total"] == 42000
        assert r1.metrics["previous_30_days"]["steps"]["total"] == 14000
        assert r1.metrics["current_30_days"]["workouts"]["total_volume_kg"] == 1160.0

        # Ensure PII is never included in payload sent to external AI
        sent_json = json.dumps(provider.calls[0]["payload"])
        assert "private.email@example.com" not in sent_json
        assert "Secret Real Name" not in sent_json

        # 2. Second call with unchanged data returns cached report (no duplicate AI call or DB row)
        r2 = generate_or_get_report(db, user, "smart_insights", compute_smart_insights, provider=provider)
        assert r2.cached is True
        assert len(provider.calls) == 1

        rows = list(db.scalars(select(AIReport).where(AIReport.user_id == user.id, AIReport.report_type == "smart_insights")).all())
        assert len(rows) == 1

        # 3. Plateau detection detects ~3-week stagnation
        plat = generate_or_get_report(db, user, "plateau_analysis", compute_plateau_analysis, provider=provider)
        assert plat.metrics["plateau_detected"] is True
        assert plat.metrics["status"] == "plateau_detected"
    finally:
        db.close()


def test_phase1_and_phase2_endpoints_fallback_and_isolation(client):
    h1 = register_and_auth(client, "athlete1@example.com", "Athlete One")
    h2 = register_and_auth(client, "athlete2@example.com", "Athlete Two")
    _seed_user_fitness_history(client, h1)

    # All Phase 1 & 2 endpoints work cleanly in deterministic fallback mode even without API key
    for ep in [
        "/api/ai/smart-insights",
        "/api/ai/progress-coach",
        "/api/ai/weekly-report",
        "/api/ai/monthly-report",
        "/api/ai/plateau",
        "/api/ai/diet-suggestions",
        "/api/ai/daily-feedback",
        "/api/ai/daily-motivation",
    ]:
        res = client.get(ep, headers=h1)
        assert res.status_code == 200, f"{ep}: {res.text}"
        body = res.json()
        assert body["used_fallback"] is True
        assert "disclaimer" in body

    # Empty user never gets fabricated data
    empty_res = client.get("/api/ai/smart-insights", headers=h2)
    assert empty_res.status_code == 200
    assert empty_res.json()["metrics"]["has_sufficient_data"] is False

    # Chat endpoint & isolation
    c1 = client.post("/api/ai/chat", json={"message": "How did my week go?"}, headers=h1)
    assert c1.status_code == 200
    assert "workouts" in c1.json()["assistant_message"]["content"].lower()

    hist2 = client.get("/api/ai/chat", headers=h2)
    assert hist2.status_code == 200
    assert hist2.json() == []


def test_scheduler_noon_sunday_month_end_and_chat_isolation(client):
    headers = register_and_auth(client, "sched@example.com", "Scheduler User")
    _seed_user_fitness_history(client, headers)

    db = TestingSessionLocal()
    try:
        # 2026-11-29 is a Sunday at 12:00 PM; 2026-11-30 is Monday (month end)
        sunday_noon = datetime(2026, 11, 29, 12, 5)
        counts1 = run_due_scheduled_reports(db, now=sunday_noon)
        assert counts1["daily_feedback"] == 1
        assert counts1["daily_motivation"] == 1
        assert counts1["weekly_report"] == 1
        assert counts1["monthly_report"] == 0

        # Running again on the same Sunday does not create duplicate AIReport rows
        run_due_scheduled_reports(db, now=sunday_noon)
        weekly_rows = list(db.scalars(select(AIReport).where(AIReport.report_type == "weekly_report")).all())
        assert len(weekly_rows) == 1

        month_end_noon = datetime(2026, 11, 30, 12, 0)
        counts2 = run_due_scheduled_reports(db, now=month_end_noon)
        assert counts2["monthly_report"] == 1

        # Chat with provider outage gracefully falls back instead of crashing
        user = db.scalar(select(User).where(User.email == "sched@example.com"))
        _, reply = chat_with_coach(db, user, "Summarize my week", provider=SpyMockProvider(fail=True))
        assert "7-day summary" in reply.content
    finally:
        db.close()
