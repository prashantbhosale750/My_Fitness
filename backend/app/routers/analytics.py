from collections import defaultdict
from datetime import date, timedelta
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.database import get_db
from app.models import (
    BodyMeasurement,
    DailyStep,
    DietLog,
    Exercise,
    User,
    WorkoutExercise,
    WorkoutSession,
)
from app.schemas import MUSCLE_GROUPS, MeasurementOut

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def _resolve_range(
    range_mode: Literal["weekly", "monthly", "custom"],
    start_date: Optional[date],
    end_date: Optional[date],
) -> tuple[date, date]:
    today = date.today()
    resolved_end = end_date or today
    if range_mode == "weekly":
        return (resolved_end - timedelta(days=6)), resolved_end
    if range_mode == "monthly":
        return (resolved_end - timedelta(days=29)), resolved_end
    resolved_start = start_date or (resolved_end - timedelta(days=29))
    if resolved_start > resolved_end:
        resolved_start, resolved_end = resolved_end, resolved_start
    return resolved_start, resolved_end


def _session_metrics(session: WorkoutSession) -> tuple[float, int, list[str]]:
    vol = 0.0
    sets_count = 0
    muscles = []
    for we in session.exercises:
        if we.exercise and we.exercise.muscle_group not in muscles:
            muscles.append(we.exercise.muscle_group)
        for s in we.sets:
            vol += s.reps * s.weight_kg
            sets_count += 1
    return round(vol, 2), sets_count, muscles


@router.get("/dashboard")
def get_dashboard(
    range_mode: Literal["weekly", "monthly", "custom"] = Query(default="weekly", alias="range"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    today = date.today()
    filter_start, filter_end = _resolve_range(range_mode, start_date, end_date)

    # Steps
    week_start = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)

    all_steps = list(
        db.scalars(
            select(DailyStep)
            .where(DailyStep.user_id == current_user.id)
            .order_by(DailyStep.date.asc())
        ).all()
    )
    today_step_row = next((s for s in all_steps if s.date == today), None)
    weekly_steps_total = sum(s.steps for s in all_steps if week_start <= s.date <= today)
    monthly_steps_total = sum(s.steps for s in all_steps if month_start <= s.date <= today)
    filtered_steps = [s for s in all_steps if filter_start <= s.date <= filter_end]

    # Measurements & weight
    measurements_desc = list(
        db.scalars(
            select(BodyMeasurement)
            .where(BodyMeasurement.user_id == current_user.id)
            .order_by(BodyMeasurement.measured_at.desc(), BodyMeasurement.id.desc())
        ).all()
    )
    latest_measurement = measurements_desc[0] if measurements_desc else None
    previous_measurement = measurements_desc[1] if len(measurements_desc) > 1 else None
    latest_weight_entry = next((m for m in measurements_desc if m.weight_kg is not None), None)
    prev_weight_entry = next(
        (m for m in measurements_desc if m.weight_kg is not None and m.id != getattr(latest_weight_entry, "id", None)),
        None,
    )

    # Today's nutrition & range nutrition (look back up to 90 days so weekly view shows >= 6 logged days)
    diet_lookback_start = min(filter_start, today) - timedelta(days=90)
    diet_logs_range = list(
        db.scalars(
            select(DietLog)
            .where(
                DietLog.user_id == current_user.id,
                DietLog.date >= diet_lookback_start,
                DietLog.date <= max(filter_end, today),
            )
            .order_by(DietLog.date.asc())
        ).all()
    )
    today_diet = [d for d in diet_logs_range if d.date == today]
    today_nutrition = {
        "calories": round(sum(d.calories for d in today_diet), 1),
        "protein_g": round(sum(d.protein_g for d in today_diet), 1),
        "carbs_g": round(sum(d.carbs_g for d in today_diet), 1),
        "fat_g": round(sum(d.fat_g for d in today_diet), 1),
        "fiber_g": round(sum(d.fiber_g for d in today_diet), 1),
        "entries_count": len(today_diet),
    }

    diet_by_day: dict[date, list[DietLog]] = defaultdict(list)
    for d in diet_logs_range:
        diet_by_day[d.date].append(d)

    all_diet_days = sorted(diet_by_day.keys())
    in_range_diet_days = [day for day in all_diet_days if filter_start <= day <= filter_end]
    if range_mode != "custom" and len(in_range_diet_days) < 6:
        chart_diet_days = [day for day in all_diet_days if day <= filter_end][-6:]
    else:
        chart_diet_days = in_range_diet_days

    nutrition_series = [
        {
            "date": day.isoformat(),
            "calories": round(sum(x.calories for x in diet_by_day[day]), 1),
            "protein_g": round(sum(x.protein_g for x in diet_by_day[day]), 1),
        }
        for day in chart_diet_days
    ]

    # Workouts
    sessions_all = list(
        db.scalars(
            select(WorkoutSession)
            .options(
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.exercise),
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.sets),
            )
            .where(WorkoutSession.user_id == current_user.id)
            .order_by(WorkoutSession.date.desc(), WorkoutSession.id.desc())
        ).unique().all()
    )

    today_sessions = [s for s in sessions_all if s.date == today]
    today_workout_summary = {
        "sessions_count": len(today_sessions),
        "exercises_count": sum(len(s.exercises) for s in today_sessions),
        "total_sets": sum(_session_metrics(s)[1] for s in today_sessions),
        "total_volume": round(sum(_session_metrics(s)[0] for s in today_sessions), 2),
        "muscle_groups": sorted(
            {mg for s in today_sessions for mg in _session_metrics(s)[2]}
        ),
    }

    recent_workouts = []
    for s in sessions_all[:5]:
        vol, sets_count, muscles = _session_metrics(s)
        recent_workouts.append(
            {
                "id": s.id,
                "date": s.date.isoformat(),
                "title": s.title or (", ".join(muscles) if muscles else "Gym Session"),
                "exercises_count": len(s.exercises),
                "total_sets": sets_count,
                "total_volume": vol,
                "muscle_groups": muscles,
            }
        )

    filtered_sessions = [s for s in sessions_all if filter_start <= s.date <= filter_end]
    vol_by_day: dict[date, float] = defaultdict(float)
    for s in filtered_sessions:
        vol_by_day[s.date] += _session_metrics(s)[0]

    workout_volume_series = [
        {"date": d.isoformat(), "volume": round(v, 2)}
        for d, v in sorted(vol_by_day.items())
    ]

    weight_series = [
        {"date": m.measured_at.isoformat(), "weight_kg": m.weight_kg}
        for m in reversed(measurements_desc)
        if m.weight_kg is not None and filter_start <= m.measured_at <= filter_end
    ]

    step_chart_rows = (
        [s for s in all_steps if s.date <= filter_end][-6:]
        if (range_mode != "custom" and len(filtered_steps) < 6)
        else filtered_steps
    )

    return {
        "filter": {
            "range": range_mode,
            "start_date": filter_start.isoformat(),
            "end_date": filter_end.isoformat(),
        },
        "goals": {
            "daily_step_goal": current_user.daily_step_goal,
            "daily_calorie_goal": current_user.daily_calorie_goal,
            "daily_protein_goal": current_user.daily_protein_goal,
            "measurement_interval_days": current_user.measurement_interval_days,
        },
        "steps": {
            "today": today_step_row.steps if today_step_row else 0,
            "weekly_total": weekly_steps_total,
            "monthly_total": monthly_steps_total,
            "range_total": sum(s.steps for s in filtered_steps),
            "range_average": round(sum(s.steps for s in step_chart_rows) / len(step_chart_rows))
            if step_chart_rows
            else 0,
            "series": [{"date": s.date.isoformat(), "steps": s.steps} for s in step_chart_rows],
        },
        "measurements": {
            "latest": MeasurementOut.model_validate(latest_measurement) if latest_measurement else None,
            "previous": MeasurementOut.model_validate(previous_measurement) if previous_measurement else None,
            "days_since_last": (today - latest_measurement.measured_at).days
            if latest_measurement
            else None,
            "latest_weight_kg": latest_weight_entry.weight_kg if latest_weight_entry else None,
            "weight_change_kg": round(
                latest_weight_entry.weight_kg - prev_weight_entry.weight_kg, 2
            )
            if (latest_weight_entry and prev_weight_entry)
            else None,
            "weight_series": weight_series,
        },
        "today_nutrition": today_nutrition,
        "nutrition_series": nutrition_series,
        "today_workout": today_workout_summary,
        "recent_workouts": recent_workouts,
        "workout_volume_series": workout_volume_series,
        "overall_progress": {
            "workouts_in_range": len(filtered_sessions),
            "volume_in_range": round(sum(_session_metrics(s)[0] for s in filtered_sessions), 2),
            "step_goal_days_hit": sum(
                1 for s in filtered_steps if s.steps >= current_user.daily_step_goal
            ),
            "days_with_steps": len(filtered_steps),
            "avg_calories": round(
                sum(x["calories"] for x in nutrition_series) / len(nutrition_series), 1
            )
            if nutrition_series
            else 0.0,
            "avg_protein_g": round(
                sum(x["protein_g"] for x in nutrition_series) / len(nutrition_series), 1
            )
            if nutrition_series
            else 0.0,
        },
    }


@router.get("/overview")
def get_analytics_overview(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    exercise_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    today = date.today()
    resolved_end = end_date or today
    resolved_start = start_date or (resolved_end - timedelta(days=89))
    if resolved_start > resolved_end:
        resolved_start, resolved_end = resolved_end, resolved_start

    # 1. Steps daily, weekly, monthly
    steps_rows = list(
        db.scalars(
            select(DailyStep)
            .where(
                DailyStep.user_id == current_user.id,
                DailyStep.date >= resolved_start,
                DailyStep.date <= resolved_end,
            )
            .order_by(DailyStep.date.asc())
        ).all()
    )
    steps_daily = [
        {"date": r.date.isoformat(), "steps": r.steps, "goal": current_user.daily_step_goal}
        for r in steps_rows
    ]

    steps_by_week: dict[date, list[int]] = defaultdict(list)
    steps_by_month: dict[str, list[int]] = defaultdict(list)
    for r in steps_rows:
        wk = r.date - timedelta(days=r.date.weekday())
        steps_by_week[wk].append(r.steps)
        steps_by_month[r.date.strftime("%Y-%m")].append(r.steps)

    steps_weekly = [
        {
            "week": wk.isoformat(),
            "total": sum(vals),
            "average": round(sum(vals) / len(vals)),
        }
        for wk, vals in sorted(steps_by_week.items())
    ]
    steps_monthly = [
        {
            "month": m,
            "total": sum(vals),
            "average": round(sum(vals) / len(vals)),
        }
        for m, vals in sorted(steps_by_month.items())
    ]

    # 2. Body measurements & weight
    meas_rows = list(
        db.scalars(
            select(BodyMeasurement)
            .where(
                BodyMeasurement.user_id == current_user.id,
                BodyMeasurement.measured_at >= resolved_start,
                BodyMeasurement.measured_at <= resolved_end,
            )
            .order_by(BodyMeasurement.measured_at.asc(), BodyMeasurement.id.asc())
        ).all()
    )
    measurements_trend = [
        {
            "date": m.measured_at.isoformat(),
            "chest_cm": m.chest_cm,
            "waist_cm": m.waist_cm,
            "neck_cm": m.neck_cm,
            "hip_cm": m.hip_cm,
            "biceps_normal_cm": m.biceps_normal_cm,
            "biceps_pumped_cm": m.biceps_pumped_cm,
            "thigh_cm": m.thigh_cm,
            "calf_cm": m.calf_cm,
            "weight_kg": m.weight_kg,
            "body_fat_pct": m.body_fat_pct,
        }
        for m in meas_rows
    ]

    # 3. Nutrition daily & weekly
    diet_rows = list(
        db.scalars(
            select(DietLog)
            .where(
                DietLog.user_id == current_user.id,
                DietLog.date >= resolved_start,
                DietLog.date <= resolved_end,
            )
            .order_by(DietLog.date.asc())
        ).all()
    )
    diet_by_day: dict[date, list[DietLog]] = defaultdict(list)
    for d in diet_rows:
        diet_by_day[d.date].append(d)

    nutrition_daily = [
        {
            "date": day.isoformat(),
            "calories": round(sum(x.calories for x in items), 1),
            "protein_g": round(sum(x.protein_g for x in items), 1),
            "carbs_g": round(sum(x.carbs_g for x in items), 1),
            "fat_g": round(sum(x.fat_g for x in items), 1),
            "fiber_g": round(sum(x.fiber_g for x in items), 1),
        }
        for day, items in sorted(diet_by_day.items())
    ]

    diet_by_week: dict[date, list[dict]] = defaultdict(list)
    for entry in nutrition_daily:
        d_obj = date.fromisoformat(entry["date"])
        wk = d_obj - timedelta(days=d_obj.weekday())
        diet_by_week[wk].append(entry)

    nutrition_weekly = [
        {
            "week": wk.isoformat(),
            "avg_calories": round(sum(x["calories"] for x in items) / len(items), 1),
            "avg_protein_g": round(sum(x["protein_g"] for x in items) / len(items), 1),
        }
        for wk, items in sorted(diet_by_week.items())
    ]

    # 4. Workouts, consistency, muscle groups, exercise progression
    sessions = list(
        db.scalars(
            select(WorkoutSession)
            .options(
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.exercise),
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.sets),
            )
            .where(
                WorkoutSession.user_id == current_user.id,
                WorkoutSession.date >= resolved_start,
                WorkoutSession.date <= resolved_end,
            )
            .order_by(WorkoutSession.date.asc(), WorkoutSession.id.asc())
        ).unique().all()
    )

    wk_freq: dict[date, dict] = defaultdict(lambda: {"sessions": 0, "volume": 0.0})
    mo_freq: dict[str, dict] = defaultdict(lambda: {"sessions": 0, "volume": 0.0})
    muscle_freq: dict[str, int] = defaultdict(int)
    muscle_total_sets: dict[str, int] = defaultdict(int)
    wk_muscle_sets: dict[date, dict[str, dict]] = defaultdict(
        lambda: defaultdict(lambda: {"sets": 0, "reps": 0, "volume": 0.0})
    )
    logged_exercises_map: dict[int, dict] = {}

    for s in sessions:
        vol, _, muscles = _session_metrics(s)
        wk = s.date - timedelta(days=s.date.weekday())
        wk_freq[wk]["sessions"] += 1
        wk_freq[wk]["volume"] += vol
        mo_key = s.date.strftime("%Y-%m")
        mo_freq[mo_key]["sessions"] += 1
        mo_freq[mo_key]["volume"] += vol
        for mg in muscles:
            muscle_freq[mg] += 1
        for we in s.exercises:
            mg_name = we.exercise.muscle_group if we.exercise else "Other"
            ex_sets = len(we.sets)
            ex_reps = sum(st.reps for st in we.sets)
            ex_vol = sum(st.reps * st.weight_kg for st in we.sets)
            muscle_total_sets[mg_name] += ex_sets
            wk_muscle_sets[wk][mg_name]["sets"] += ex_sets
            wk_muscle_sets[wk][mg_name]["reps"] += ex_reps
            wk_muscle_sets[wk][mg_name]["volume"] += ex_vol
            if we.exercise_id not in logged_exercises_map:
                logged_exercises_map[we.exercise_id] = {
                    "id": we.exercise_id,
                    "name": we.exercise.name,
                    "muscle_group": we.exercise.muscle_group,
                    "count": 0,
                }
            logged_exercises_map[we.exercise_id]["count"] += 1

    logged_exercises = sorted(
        logged_exercises_map.values(),
        key=lambda x: (-x["count"], x["name"]),
    )

    selected_exercise_id = exercise_id
    if selected_exercise_id is None and logged_exercises:
        selected_exercise_id = logged_exercises[0]["id"]

    exercise_progression = []
    selected_exercise_info = None
    personal_best_weight = 0.0
    if selected_exercise_id is not None:
        ex_obj = db.get(Exercise, selected_exercise_id)
        if ex_obj:
            selected_exercise_info = {
                "id": ex_obj.id,
                "name": ex_obj.name,
                "muscle_group": ex_obj.muscle_group,
            }
        for s in sessions:
            for we in s.exercises:
                if we.exercise_id == selected_exercise_id:
                    max_w = max((st.weight_kg for st in we.sets), default=0.0)
                    vol = round(sum(st.reps * st.weight_kg for st in we.sets), 2)
                    est_1rm = max(
                        (round(st.weight_kg * (1 + st.reps / 30.0), 2) for st in we.sets),
                        default=0.0,
                    )
                    personal_best_weight = max(personal_best_weight, max_w)
                    exercise_progression.append(
                        {
                            "date": s.date.isoformat(),
                            "max_weight": max_w,
                            "total_volume": vol,
                            "estimated_1rm": est_1rm,
                        }
                    )

    all_groups = (
        list(dict.fromkeys([*MUSCLE_GROUPS, *muscle_freq.keys(), *muscle_total_sets.keys()]))
        if sessions
        else []
    )

    return {
        "range": {
            "start_date": resolved_start.isoformat(),
            "end_date": resolved_end.isoformat(),
        },
        "steps_daily": steps_daily,
        "steps_weekly": steps_weekly,
        "steps_monthly": steps_monthly,
        "measurements_trend": measurements_trend,
        "nutrition_daily": nutrition_daily,
        "nutrition_weekly": nutrition_weekly,
        "workout_frequency_weekly": [
            {"week": wk.isoformat(), "sessions": d["sessions"], "volume": round(d["volume"], 2)}
            for wk, d in sorted(wk_freq.items())
        ],
        "workout_frequency_monthly": [
            {"month": mo, "sessions": d["sessions"], "volume": round(d["volume"], 2)}
            for mo, d in sorted(mo_freq.items())
        ],
        "muscle_group_frequency": [
            {"muscle_group": mg, "sessions": muscle_freq[mg], "sets": muscle_total_sets[mg]}
            for mg in sorted(all_groups, key=lambda g: (-muscle_freq[g], -muscle_total_sets[g], g))
        ],
        "weekly_muscle_sets": [
            {
                "week": wk.isoformat(),
                "week_end": (wk + timedelta(days=6)).isoformat(),
                "total_sets": sum(m["sets"] for m in m_map.values()),
                "muscles": [
                    {
                        "muscle_group": mg,
                        "sets": m_map[mg]["sets"],
                        "reps": m_map[mg]["reps"],
                        "volume": round(m_map[mg]["volume"], 2),
                    }
                    for mg in sorted(
                        list(dict.fromkeys([*MUSCLE_GROUPS, *m_map.keys()])),
                        key=lambda g: (-m_map[g]["sets"], g),
                    )
                ],
                "by_muscle": {
                    mg: m_map[mg]["sets"]
                    for mg in list(dict.fromkeys([*MUSCLE_GROUPS, *m_map.keys()]))
                },
            }
            for wk, m_map in sorted(wk_muscle_sets.items())
        ],
        "logged_exercises": logged_exercises,
        "selected_exercise": selected_exercise_info,
        "personal_best_weight": personal_best_weight,
        "exercise_progression": exercise_progression,
    }
