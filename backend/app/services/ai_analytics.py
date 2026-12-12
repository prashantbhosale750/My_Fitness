from calendar import monthrange
from collections import Counter, defaultdict
from datetime import date, timedelta
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import (
    BodyMeasurement,
    DailyStep,
    DietLog,
    User,
    WorkoutExercise,
    WorkoutSession,
)


def _pct_delta(curr: float, prev: float) -> Optional[float]:
    if prev == 0:
        return None
    return round(((curr - prev) / prev) * 100.0, 1)


def _window_stats(
    db: Session,
    user: User,
    start_date: date,
    end_date: date,
) -> dict[str, Any]:
    """Compute exact SQL/Python aggregates for [start_date, end_date] with zero PII."""
    days_in_window = (end_date - start_date).days + 1

    # Steps
    step_rows = list(
        db.scalars(
            select(DailyStep)
            .where(
                DailyStep.user_id == user.id,
                DailyStep.date >= start_date,
                DailyStep.date <= end_date,
            )
            .order_by(DailyStep.date.asc())
        ).all()
    )
    total_steps = sum(r.steps for r in step_rows)
    step_days = len(step_rows)
    step_goal_hits = sum(1 for r in step_rows if r.steps >= user.daily_step_goal)
    avg_steps = round(total_steps / step_days) if step_days else 0

    # Workouts
    sessions = list(
        db.scalars(
            select(WorkoutSession)
            .options(
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.exercise),
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.sets),
            )
            .where(
                WorkoutSession.user_id == user.id,
                WorkoutSession.date >= start_date,
                WorkoutSession.date <= end_date,
            )
            .order_by(WorkoutSession.date.asc())
        )
        .unique()
        .all()
    )

    total_volume = 0.0
    total_sets = 0
    muscle_counts: Counter[str] = Counter()
    exercise_max_weights: dict[str, float] = {}
    workout_dates: set[date] = set()

    for s in sessions:
        workout_dates.add(s.date)
        session_muscles: set[str] = set()
        for we in s.exercises:
            mg = we.exercise.muscle_group if we.exercise else "Other"
            ex_name = we.exercise.name if we.exercise else "Exercise"
            session_muscles.add(mg)
            for st in we.sets:
                total_sets += 1
                total_volume += st.reps * st.weight_kg
                if st.weight_kg > exercise_max_weights.get(ex_name, 0.0):
                    exercise_max_weights[ex_name] = st.weight_kg
        for mg in session_muscles:
            muscle_counts[mg] += 1

    # Nutrition
    diet_rows = list(
        db.scalars(
            select(DietLog)
            .where(
                DietLog.user_id == user.id,
                DietLog.date >= start_date,
                DietLog.date <= end_date,
            )
            .order_by(DietLog.date.asc())
        ).all()
    )
    by_day: dict[date, list[DietLog]] = defaultdict(list)
    meal_totals: dict[str, dict[str, float]] = defaultdict(lambda: {"calories": 0.0, "protein_g": 0.0, "count": 0})
    food_freq: Counter[str] = Counter()

    for d in diet_rows:
        by_day[d.date].append(d)
        meal_totals[d.meal_type]["calories"] += d.calories
        meal_totals[d.meal_type]["protein_g"] += d.protein_g
        meal_totals[d.meal_type]["count"] += 1
        food_freq[d.food_name] += 1

    diet_days = len(by_day)
    if diet_days:
        daily_cals = [sum(x.calories for x in items) for items in by_day.values()]
        daily_prot = [sum(x.protein_g for x in items) for items in by_day.values()]
        daily_carbs = [sum(x.carbs_g for x in items) for items in by_day.values()]
        daily_fat = [sum(x.fat_g for x in items) for items in by_day.values()]
        daily_fiber = [sum(x.fiber_g for x in items) for items in by_day.values()]
        avg_calories = round(sum(daily_cals) / diet_days, 1)
        avg_protein = round(sum(daily_prot) / diet_days, 1)
        avg_carbs = round(sum(daily_carbs) / diet_days, 1)
        avg_fat = round(sum(daily_fat) / diet_days, 1)
        avg_fiber = round(sum(daily_fiber) / diet_days, 1)
        protein_target_days = sum(1 for p in daily_prot if p >= user.daily_protein_goal)
        calorie_within_10pct_days = sum(
            1
            for c in daily_cals
            if abs(c - user.daily_calorie_goal) <= user.daily_calorie_goal * 0.1
        )
    else:
        avg_calories = avg_protein = avg_carbs = avg_fat = avg_fiber = 0.0
        protein_target_days = 0
        calorie_within_10pct_days = 0

    # Measurements & weight inside window
    meas_rows = list(
        db.scalars(
            select(BodyMeasurement)
            .where(
                BodyMeasurement.user_id == user.id,
                BodyMeasurement.measured_at >= start_date,
                BodyMeasurement.measured_at <= end_date,
            )
            .order_by(BodyMeasurement.measured_at.asc(), BodyMeasurement.id.asc())
        ).all()
    )
    weight_entries = [
        {"date": m.measured_at.isoformat(), "weight_kg": m.weight_kg}
        for m in meas_rows
        if m.weight_kg is not None
    ]
    weight_change = (
        round(weight_entries[-1]["weight_kg"] - weight_entries[0]["weight_kg"], 2)
        if len(weight_entries) >= 2
        else None
    )

    return {
        "period_start": start_date.isoformat(),
        "period_end": end_date.isoformat(),
        "days_in_window": days_in_window,
        "steps": {
            "days_logged": step_days,
            "total": total_steps,
            "average_per_logged_day": avg_steps,
            "goal_hits": step_goal_hits,
            "goal": user.daily_step_goal,
        },
        "workouts": {
            "sessions": len(sessions),
            "training_days": len(workout_dates),
            "total_sets": total_sets,
            "total_volume_kg": round(total_volume, 1),
            "muscle_group_sessions": dict(muscle_counts),
            "top_exercise_weights_kg": dict(
                sorted(exercise_max_weights.items(), key=lambda x: -x[1])[:8]
            ),
        },
        "nutrition": {
            "days_logged": diet_days,
            "avg_calories": avg_calories,
            "avg_protein_g": avg_protein,
            "avg_carbs_g": avg_carbs,
            "avg_fat_g": avg_fat,
            "avg_fiber_g": avg_fiber,
            "protein_goal_g": user.daily_protein_goal,
            "calorie_goal": user.daily_calorie_goal,
            "protein_target_days_hit": protein_target_days,
            "calorie_target_days_within_10pct": calorie_within_10pct_days,
            "meal_breakdown": {
                k: {
                    "calories": round(v["calories"], 1),
                    "protein_g": round(v["protein_g"], 1),
                    "items": int(v["count"]),
                }
                for k, v in meal_totals.items()
            },
            "top_foods": [name for name, _ in food_freq.most_common(6)],
        },
        "measurements": {
            "entries_count": len(meas_rows),
            "weight_entries": weight_entries,
            "latest_weight_kg": weight_entries[-1]["weight_kg"] if weight_entries else None,
            "weight_change_kg": weight_change,
            "latest_tape": (
                {
                    "date": meas_rows[-1].measured_at.isoformat(),
                    "chest_cm": meas_rows[-1].chest_cm,
                    "waist_cm": meas_rows[-1].waist_cm,
                    "biceps_normal_cm": meas_rows[-1].biceps_normal_cm,
                    "biceps_pumped_cm": meas_rows[-1].biceps_pumped_cm,
                    "thigh_cm": meas_rows[-1].thigh_cm,
                    "calf_cm": meas_rows[-1].calf_cm,
                }
                if meas_rows
                else None
            ),
        },
    }


def _measurement_deltas(db: Session, user_id: int, as_of: date) -> dict[str, Any]:
    rows = list(
        db.scalars(
            select(BodyMeasurement)
            .where(BodyMeasurement.user_id == user_id, BodyMeasurement.measured_at <= as_of)
            .order_by(BodyMeasurement.measured_at.desc(), BodyMeasurement.id.desc())
            .limit(2)
        ).all()
    )
    if not rows:
        return {"has_data": False}
    latest = rows[0]
    prev = rows[1] if len(rows) > 1 else None
    fields = [
        "chest_cm",
        "waist_cm",
        "biceps_normal_cm",
        "biceps_pumped_cm",
        "thigh_cm",
        "calf_cm",
        "weight_kg",
    ]
    changes = {}
    for f in fields:
        c = getattr(latest, f)
        p = getattr(prev, f) if prev else None
        changes[f] = {
            "current": c,
            "previous": p,
            "delta": round(c - p, 2) if (c is not None and p is not None) else None,
        }
    return {
        "has_data": True,
        "latest_date": latest.measured_at.isoformat(),
        "previous_date": prev.measured_at.isoformat() if prev else None,
        "changes": changes,
    }


def _user_profile_context(user: User) -> dict[str, Any]:
    """Anonymized fitness profile only — excludes email, full_name, and IDs."""
    return {
        "fitness_goal": user.fitness_goal,
        "activity_level": user.activity_level,
        "dietary_preference": user.dietary_preference,
        "training_mode": user.training_mode,
        "weekly_workout_goal": user.weekly_workout_goal,
        "height_cm": user.height_cm,
        "target_weight_kg": user.target_weight_kg,
        "daily_step_goal": user.daily_step_goal,
        "daily_calorie_goal": user.daily_calorie_goal,
        "daily_protein_goal": user.daily_protein_goal,
    }


def compute_consistency_score(window: dict[str, Any], weekly_workout_goal: int = 4) -> int:
    """Deterministic 0-100 consistency score from steps, workouts, and diet logging."""
    days = max(1, window["days_in_window"])
    # Steps component (35 pts): fraction of days with steps hitting >= 75% of goal or logged
    step_ratio = min(1.0, window["steps"]["days_logged"] / days)
    step_goal_ratio = min(1.0, window["steps"]["goal_hits"] / max(1, window["steps"]["days_logged"])) if window["steps"]["days_logged"] else 0.0
    steps_score = (0.5 * step_ratio + 0.5 * step_goal_ratio) * 35.0

    # Workout component (35 pts): target user's weekly_workout_goal
    expected_workouts = max(1.0, (days / 7.0) * max(1, weekly_workout_goal))
    workout_score = min(1.0, window["workouts"]["sessions"] / expected_workouts) * 35.0

    # Diet component (30 pts): logged days + protein target hits
    diet_days = window["nutrition"]["days_logged"]
    diet_log_ratio = min(1.0, diet_days / days)
    protein_hit_ratio = (window["nutrition"]["protein_target_days_hit"] / diet_days) if diet_days else 0.0
    diet_score = (0.6 * diet_log_ratio + 0.4 * protein_hit_ratio) * 30.0

    return round(steps_score + workout_score + diet_score)


def detect_achievements(
    db: Session,
    user: User,
    window: dict[str, Any],
    as_of: date,
) -> list[str]:
    """Rule-based achievement detector in Python. Never fabricates achievements."""
    achievements: list[str] = []
    if window["steps"]["goal_hits"] >= 5:
        achievements.append(f"Hit daily step goal ({user.daily_step_goal:,}) on {window['steps']['goal_hits']} days")
    if window["steps"]["total"] >= user.daily_step_goal * 7 and window["days_in_window"] <= 8:
        achievements.append(f"Exceeded weekly step target with {window['steps']['total']:,} steps")
    if window["workouts"]["sessions"] >= 4 and window["days_in_window"] <= 8:
        achievements.append(f"Completed {window['workouts']['sessions']} gym workouts this week")
    elif window["workouts"]["sessions"] >= 12 and window["days_in_window"] >= 28:
        achievements.append(f"Logged {window['workouts']['sessions']} workouts across the month")
    if window["nutrition"]["protein_target_days_hit"] >= 3:
        achievements.append(
            f"Hit protein goal ({user.daily_protein_goal}g+) on {window['nutrition']['protein_target_days_hit']} days"
        )

    # Check if user achieved a new exercise PR weight in this period
    start_d = date.fromisoformat(window["period_start"])
    end_d = date.fromisoformat(window["period_end"])
    all_sessions = list(
        db.scalars(
            select(WorkoutSession)
            .options(joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.exercise), joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.sets))
            .where(WorkoutSession.user_id == user.id, WorkoutSession.date <= end_d)
        )
        .unique()
        .all()
    )
    prior_max: dict[int, float] = {}
    period_max: dict[int, tuple[str, float]] = {}
    for s in all_sessions:
        for we in s.exercises:
            top = max((st.weight_kg for st in we.sets), default=0.0)
            if s.date < start_d:
                prior_max[we.exercise_id] = max(prior_max.get(we.exercise_id, 0.0), top)
            else:
                name = we.exercise.name if we.exercise else "Exercise"
                curr_best = period_max.get(we.exercise_id, (name, 0.0))[1]
                if top > curr_best:
                    period_max[we.exercise_id] = (name, top)
    for ex_id, (ex_name, w) in period_max.items():
        if ex_id in prior_max and w > prior_max[ex_id]:
            achievements.append(f"New PR on {ex_name}: {w} kg (up from {prior_max[ex_id]} kg)")

    # Check step streak ending on as_of or as_of - 1
    recent_steps = list(
        db.scalars(
            select(DailyStep)
            .where(DailyStep.user_id == user.id, DailyStep.date <= as_of)
            .order_by(DailyStep.date.desc())
            .limit(14)
        ).all()
    )
    streak = 0
    expected = as_of
    for r in recent_steps:
        if r.date == expected and r.steps >= user.daily_step_goal:
            streak += 1
            expected = expected - timedelta(days=1)
        elif streak == 0 and r.date == as_of - timedelta(days=1) and r.steps >= user.daily_step_goal:
            streak = 1
            expected = r.date - timedelta(days=1)
        else:
            break
    if streak >= 3:
        achievements.append(f"{streak}-day consecutive step goal streak")

    return achievements


# --- Public Analytics Builders for each AI Feature ---


def compute_smart_insights(db: Session, user: User, end_date: Optional[date] = None) -> tuple[date, date, dict[str, Any]]:
    end = end_date or date.today()
    curr_start = end - timedelta(days=29)
    prev_end = curr_start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=29)

    current = _window_stats(db, user, curr_start, end)
    previous = _window_stats(db, user, prev_start, prev_end)

    comparisons = {
        "steps_avg_pct_change": _pct_delta(
            current["steps"]["average_per_logged_day"],
            previous["steps"]["average_per_logged_day"],
        ),
        "workouts_sessions_delta": current["workouts"]["sessions"] - previous["workouts"]["sessions"],
        "workout_volume_pct_change": _pct_delta(
            current["workouts"]["total_volume_kg"],
            previous["workouts"]["total_volume_kg"],
        ),
        "avg_calories_delta": round(
            current["nutrition"]["avg_calories"] - previous["nutrition"]["avg_calories"], 1
        ),
        "avg_protein_delta_g": round(
            current["nutrition"]["avg_protein_g"] - previous["nutrition"]["avg_protein_g"], 1
        ),
    }

    has_sufficient_data = any(
        [
            current["steps"]["days_logged"] > 0,
            current["workouts"]["sessions"] > 0,
            current["nutrition"]["days_logged"] > 0,
            current["measurements"]["entries_count"] > 0,
        ]
    )

    metrics = {
        "profile": _user_profile_context(user),
        "has_sufficient_data": has_sufficient_data,
        "current_30_days": current,
        "previous_30_days": previous,
        "comparisons": comparisons,
        "measurement_deltas": _measurement_deltas(db, user.id, end),
    }
    return curr_start, end, metrics


def compute_progress_coach(db: Session, user: User, end_date: Optional[date] = None) -> tuple[date, date, dict[str, Any]]:
    start, end, insights = compute_smart_insights(db, user, end_date)
    curr = insights["current_30_days"]
    insights["consistency_score"] = compute_consistency_score(curr, user.weekly_workout_goal)
    insights["achievements"] = detect_achievements(db, user, curr, end)
    return start, end, insights


def compute_weekly_report(db: Session, user: User, target_sunday: Optional[date] = None) -> tuple[date, date, dict[str, Any]]:
    today = date.today()
    if target_sunday is None:
        # Most recent Sunday (today if Sunday, else previous Sunday)
        days_since_sunday = (today.weekday() + 1) % 7
        end = today - timedelta(days=days_since_sunday)
    else:
        end = target_sunday
    start = end - timedelta(days=6)
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=6)

    curr = _window_stats(db, user, start, end)
    prev = _window_stats(db, user, prev_start, prev_end)
    score = compute_consistency_score(curr, user.weekly_workout_goal)
    achievements = detect_achievements(db, user, curr, end)

    has_data = any(
        [
            curr["steps"]["days_logged"] > 0,
            curr["workouts"]["sessions"] > 0,
            curr["nutrition"]["days_logged"] > 0,
            curr["measurements"]["entries_count"] > 0,
        ]
    )

    metrics = {
        "profile": _user_profile_context(user),
        "has_sufficient_data": has_data,
        "week_start": start.isoformat(),
        "week_end": end.isoformat(),
        "consistency_score": score,
        "achievements": achievements,
        "this_week": curr,
        "previous_week": prev,
        "week_over_week": {
            "steps_delta": curr["steps"]["total"] - prev["steps"]["total"],
            "workouts_delta": curr["workouts"]["sessions"] - prev["workouts"]["sessions"],
            "volume_delta_kg": round(
                curr["workouts"]["total_volume_kg"] - prev["workouts"]["total_volume_kg"], 1
            ),
            "avg_calories_delta": round(
                curr["nutrition"]["avg_calories"] - prev["nutrition"]["avg_calories"], 1
            ),
            "avg_protein_delta_g": round(
                curr["nutrition"]["avg_protein_g"] - prev["nutrition"]["avg_protein_g"], 1
            ),
        },
    }
    return start, end, metrics


def compute_monthly_report(
    db: Session, user: User, year: Optional[int] = None, month: Optional[int] = None
) -> tuple[date, date, dict[str, Any]]:
    today = date.today()
    if year is None or month is None:
        # Use current month if today is final day of month, otherwise most recently completed month (or current month if user requests)
        last_day = monthrange(today.year, today.month)[1]
        if today.day == last_day:
            y, m = today.year, today.month
        else:
            first_of_this_month = today.replace(day=1)
            prev_month_end = first_of_this_month - timedelta(days=1)
            y, m = prev_month_end.year, prev_month_end.month
    else:
        y, m = year, month

    last_day = monthrange(y, m)[1]
    start = date(y, m, 1)
    end = date(y, m, last_day)

    prev_end = start - timedelta(days=1)
    prev_start = prev_end.replace(day=1)

    curr = _window_stats(db, user, start, end)
    prev = _window_stats(db, user, prev_start, prev_end)
    score = compute_consistency_score(curr, user.weekly_workout_goal)
    achievements = detect_achievements(db, user, curr, end)

    rewards = []
    if score >= 80:
        rewards.append("Gold Consistency Badge (80%+ score)")
    elif score >= 60:
        rewards.append("Silver Consistency Badge (60%+ score)")
    if curr["workouts"]["sessions"] >= 12:
        rewards.append("Iron Warrior (12+ Workouts)")
    if curr["steps"]["goal_hits"] >= 15:
        rewards.append("Step Master (15+ Goal Days)")

    has_data = any(
        [
            curr["steps"]["days_logged"] > 0,
            curr["workouts"]["sessions"] > 0,
            curr["nutrition"]["days_logged"] > 0,
            curr["measurements"]["entries_count"] > 0,
        ]
    )

    metrics = {
        "profile": _user_profile_context(user),
        "has_sufficient_data": has_data,
        "month_label": start.strftime("%Y-%m"),
        "consistency_score": score,
        "achievements": achievements,
        "rewards": rewards,
        "this_month": curr,
        "previous_month": prev,
        "measurement_deltas": _measurement_deltas(db, user.id, end),
    }
    return start, end, metrics


def compute_plateau_analysis(db: Session, user: User, end_date: Optional[date] = None) -> tuple[date, date, dict[str, Any]]:
    end = end_date or date.today()
    start = end - timedelta(days=27)  # ~4 weeks window to evaluate ~3-week stagnation
    window = _window_stats(db, user, start, end)

    weight_rows = list(
        db.scalars(
            select(BodyMeasurement)
            .where(
                BodyMeasurement.user_id == user.id,
                BodyMeasurement.measured_at >= start,
                BodyMeasurement.measured_at <= end,
                BodyMeasurement.weight_kg.is_not(None),
            )
            .order_by(BodyMeasurement.measured_at.asc(), BodyMeasurement.id.asc())
        ).all()
    )

    if len(weight_rows) < 2:
        status = "insufficient_data"
        plateau_detected = False
        span_days = 0
        min_w = max_w = net_change = None
    else:
        span_days = (weight_rows[-1].measured_at - weight_rows[0].measured_at).days
        weights = [r.weight_kg for r in weight_rows if r.weight_kg is not None]
        min_w = min(weights)
        max_w = max(weights)
        net_change = round(weights[-1] - weights[0], 2)
        if span_days < 14:
            status = "insufficient_span"
            plateau_detected = False
        elif (max_w - min_w) <= 0.6 and abs(net_change) <= 0.4:
            status = "plateau_detected"
            plateau_detected = True
        else:
            status = "progressing"
            plateau_detected = False

    metrics = {
        "profile": _user_profile_context(user),
        "has_sufficient_data": len(weight_rows) >= 2 and span_days >= 14,
        "status": status,
        "plateau_detected": plateau_detected,
        "span_days": span_days,
        "weight_entries_count": len(weight_rows),
        "weight_entries": [
            {"date": r.measured_at.isoformat(), "weight_kg": r.weight_kg} for r in weight_rows
        ],
        "min_weight_kg": min_w,
        "max_weight_kg": max_w,
        "net_weight_change_kg": net_change,
        "window_stats": window,
    }
    return start, end, metrics


def compute_diet_intelligence(db: Session, user: User, end_date: Optional[date] = None) -> tuple[date, date, dict[str, Any]]:
    end = end_date or date.today()
    start = end - timedelta(days=13)
    window = _window_stats(db, user, start, end)
    n = window["nutrition"]

    calorie_gap = round(n["avg_calories"] - user.daily_calorie_goal, 1) if n["days_logged"] else None
    protein_gap = round(n["avg_protein_g"] - user.daily_protein_goal, 1) if n["days_logged"] else None

    metrics = {
        "profile": _user_profile_context(user),
        "has_sufficient_data": n["days_logged"] > 0,
        "days_analyzed": 14,
        "nutrition": n,
        "calorie_gap_vs_goal": calorie_gap,
        "protein_gap_vs_goal": protein_gap,
        "latest_weight_kg": window["measurements"]["latest_weight_kg"],
        "avg_steps": window["steps"]["average_per_logged_day"],
        "workouts_in_window": window["workouts"]["sessions"],
    }
    return start, end, metrics


def compute_daily_feedback(db: Session, user: User, target_date: Optional[date] = None) -> tuple[date, date, dict[str, Any]]:
    day = target_date or (date.today() - timedelta(days=1))
    window = _window_stats(db, user, day, day)

    steps_val = window["steps"]["total"]
    step_met = steps_val >= user.daily_step_goal if window["steps"]["days_logged"] > 0 else False
    cal_val = window["nutrition"]["avg_calories"]
    prot_val = window["nutrition"]["avg_protein_g"]
    diet_logged = window["nutrition"]["days_logged"] > 0
    protein_met = prot_val >= user.daily_protein_goal if diet_logged else False
    calorie_met = (
        abs(cal_val - user.daily_calorie_goal) <= user.daily_calorie_goal * 0.12
        if diet_logged
        else False
    )
    workout_done = window["workouts"]["sessions"] > 0

    checks = [step_met, protein_met, calorie_met, workout_done]
    goal_achievement_pct = round((sum(1 for c in checks if c) / len(checks)) * 100)

    has_data = any([window["steps"]["days_logged"] > 0, diet_logged, workout_done])

    metrics = {
        "profile": _user_profile_context(user),
        "has_sufficient_data": has_data,
        "target_date": day.isoformat(),
        "steps": steps_val,
        "step_goal": user.daily_step_goal,
        "step_target_met": step_met,
        "calories": cal_val,
        "calorie_goal": user.daily_calorie_goal,
        "calorie_target_met": calorie_met,
        "protein_g": prot_val,
        "protein_goal_g": user.daily_protein_goal,
        "protein_target_met": protein_met,
        "workout_completed": workout_done,
        "workout_sessions": window["workouts"]["sessions"],
        "workout_volume_kg": window["workouts"]["total_volume_kg"],
        "goal_achievement_pct": goal_achievement_pct,
    }
    return day, day, metrics


def compute_daily_motivation(db: Session, user: User, target_date: Optional[date] = None) -> tuple[date, date, dict[str, Any]]:
    day = target_date or date.today()
    start = day - timedelta(days=6)
    window = _window_stats(db, user, start, day)
    achievements = detect_achievements(db, user, window, day)
    metrics = {
        "profile": _user_profile_context(user),
        "has_sufficient_data": len(achievements) > 0 or window["workouts"]["sessions"] > 0 or window["steps"]["days_logged"] > 0,
        "date": day.isoformat(),
        "achievements_detected": achievements,
        "recent_7_days": {
            "steps_total": window["steps"]["total"],
            "workouts": window["workouts"]["sessions"],
            "volume_kg": window["workouts"]["total_volume_kg"],
            "protein_goal_days": window["nutrition"]["protein_target_days_hit"],
        },
    }
    return day, day, metrics


def retrieve_chat_context(db: Session, user: User) -> dict[str, Any]:
    """Retrieve strictly the authenticated user's recent anonymized fitness context."""
    today = date.today()
    last_30 = _window_stats(db, user, today - timedelta(days=29), today)
    last_7 = _window_stats(db, user, today - timedelta(days=6), today)
    return {
        "today": today.isoformat(),
        "profile": _user_profile_context(user),
        "last_7_days": last_7,
        "last_30_days": last_30,
        "measurement_deltas": _measurement_deltas(db, user.id, today),
        "achievements_last_7_days": detect_achievements(db, user, last_7, today),
    }
