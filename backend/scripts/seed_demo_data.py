"""Seed or clear a 1-month sample fitness dataset tagged with [DEMO_SEED].

Usage:
  python scripts/seed_demo_data.py --email prashantbhosale750@gmail.com
  python scripts/seed_demo_data.py --email prashantbhosale750@gmail.com --clear
"""

import argparse
from datetime import date, timedelta
import random
import sys
from pathlib import Path

from sqlalchemy import select

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    AIReport,
    BodyMeasurement,
    DailyStep,
    DietLog,
    Exercise,
    User,
    WorkoutExercise,
    WorkoutSession,
    WorkoutSet,
)
from app.seed import seed_defaults  # noqa: E402

DEMO_TAG = "[DEMO_SEED]"


def clear_demo_data(db, user: User) -> dict[str, int]:
    counts = {"steps": 0, "measurements": 0, "diet_logs": 0, "workouts": 0, "ai_reports": 0}

    for row in db.scalars(
        select(DailyStep).where(DailyStep.user_id == user.id, DailyStep.notes.contains(DEMO_TAG))
    ).all():
        db.delete(row)
        counts["steps"] += 1

    for row in db.scalars(
        select(BodyMeasurement).where(
            BodyMeasurement.user_id == user.id, BodyMeasurement.notes.contains(DEMO_TAG)
        )
    ).all():
        db.delete(row)
        counts["measurements"] += 1

    for row in db.scalars(
        select(DietLog).where(DietLog.user_id == user.id, DietLog.notes.contains(DEMO_TAG))
    ).all():
        db.delete(row)
        counts["diet_logs"] += 1

    for row in db.scalars(
        select(WorkoutSession).where(
            WorkoutSession.user_id == user.id, WorkoutSession.notes.contains(DEMO_TAG)
        )
    ).all():
        db.delete(row)
        counts["workouts"] += 1

    # Clear cached AI reports so analytics reflect the cleaned database
    for row in db.scalars(select(AIReport).where(AIReport.user_id == user.id)).all():
        db.delete(row)
        counts["ai_reports"] += 1

    db.commit()
    return counts


def seed_demo_data(db, user: User) -> dict[str, int]:
    seed_defaults(db)
    rng = random.Random(42)
    today = date.today()
    counts = {"steps": 0, "measurements": 0, "diet_logs": 0, "workouts": 0}

    # Ensure sensible goals are populated if not customized
    if user.target_weight_kg is None:
        user.target_weight_kg = 75.0
        db.add(user)

    # 1. Daily Steps (30 days + 6 prior-month points for comparisons)
    existing_step_dates = set(
        db.scalars(select(DailyStep.date).where(DailyStep.user_id == user.id)).all()
    )
    step_offsets = list(range(0, 31)) + [34, 37, 40, 44, 48, 52]
    for offset in step_offsets:
        d = today - timedelta(days=offset)
        if d in existing_step_dates:
            continue
        if offset <= 4:
            # 5-day goal streak ending today
            steps_val = rng.randint(10200, 12800)
        elif offset < 30:
            steps_val = rng.choice([7400, 8600, 9800, 10400, 11200, 12600])
        else:
            steps_val = rng.randint(6500, 9200)

        db.add(
            DailyStep(
                user_id=user.id,
                date=d,
                steps=steps_val,
                notes=f"Daily walk & activity {DEMO_TAG}",
            )
        )
        counts["steps"] += 1

    # 2. Body Measurements (every 15 days across 45 days)
    meas_points = [
        (45, 99.5, 85.0, 34.0, 35.4, 55.5, 36.8, 78.6, "Baseline check-in"),
        (30, 100.2, 84.1, 34.3, 35.8, 56.0, 37.0, 77.6, "15-day check-in"),
        (15, 101.0, 83.4, 34.6, 36.2, 56.4, 37.2, 77.5, "15-day check-in"),
        (1, 101.8, 82.8, 35.0, 36.7, 56.9, 37.5, 77.4, "Latest 15-day check-in"),
    ]
    for offset, chest, waist, bn, bp, thigh, calf, wt, label in meas_points:
        db.add(
            BodyMeasurement(
                user_id=user.id,
                measured_at=today - timedelta(days=offset),
                chest_cm=chest,
                waist_cm=waist,
                biceps_normal_cm=bn,
                biceps_pumped_cm=bp,
                thigh_cm=thigh,
                calf_cm=calf,
                weight_kg=wt,
                notes=f"{label} {DEMO_TAG}",
            )
        )
        counts["measurements"] += 1

    # 3. Diet & Nutrition Logs (last 21 days + 3 prior-month days)
    meal_templates = [
        ("Breakfast", "Rolled Oats & Whey", 1.0, "serving", 340, 30, 40, 6, 5),
        ("Breakfast", "Whole Eggs (3x)", 3.0, "pieces", 216, 19, 1, 14, 0),
        ("Lunch", "Chicken Breast & Rice Bowl", 350.0, "g", 610, 52, 68, 12, 4),
        ("Snacks", "Greek Yogurt & Banana", 1.0, "serving", 215, 16, 32, 2, 3),
        ("Dinner", "Paneer & Veggie Stir Fry", 250.0, "g", 580, 36, 26, 28, 6),
        ("Snacks", "Whey Protein Shake", 1.0, "serving", 130, 24, 3, 2, 1),
    ]
    for offset in list(range(0, 22)) + [33, 36, 40]:
        d = today - timedelta(days=offset)
        # Skip Snack #2 on some days for realistic calorie variation
        day_meals = meal_templates if offset % 3 != 0 else meal_templates[:-1]
        for meal_type, name, qty, unit, cal, prot, carbs, fat, fiber in day_meals:
            jitter = rng.uniform(0.95, 1.06)
            db.add(
                DietLog(
                    user_id=user.id,
                    date=d,
                    meal_type=meal_type,
                    food_name=name,
                    quantity=qty,
                    unit=unit,
                    calories=round(cal * jitter, 1),
                    protein_g=round(prot * jitter, 1),
                    carbs_g=round(carbs * jitter, 1),
                    fat_g=round(fat * jitter, 1),
                    fiber_g=round(fiber * jitter, 1),
                    notes=f"Sample meal {DEMO_TAG}",
                )
            )
            counts["diet_logs"] += 1

    # 4. Gym Workouts (4 sessions/week across last 38 days with progressive overload)
    ex_by_name = {
        ex.name: ex
        for ex in db.scalars(
            select(Exercise).where((Exercise.user_id.is_(None)) | (Exercise.user_id == user.id))
        ).all()
    }

    split_templates = [
        (
            "Push Day (Chest & Shoulders)",
            [
                ("Flat Barbell Bench Press", [(12, 50), (10, 60), (8, 67.5)]),
                ("Incline Dumbbell Press", [(12, 20), (10, 24), (8, 26)]),
                ("Overhead Barbell Press", [(10, 35), (8, 40), (8, 42.5)]),
                ("Dumbbell Lateral Raises", [(15, 10), (12, 12.5), (12, 12.5)]),
                ("Tricep Rope Pushdown", [(14, 22.5), (12, 25), (10, 27.5)]),
            ],
        ),
        (
            "Pull Day (Back & Biceps)",
            [
                ("Lat Pulldown", [(12, 45), (10, 52.5), (8, 60)]),
                ("Seated Cable Row", [(12, 45), (10, 52.5), (10, 55)]),
                ("Barbell Bent-Over Row", [(10, 50), (8, 60), (8, 65)]),
                ("Barbell Curl", [(12, 22.5), (10, 25), (8, 27.5)]),
                ("Hammer Curl", [(12, 12.5), (10, 15), (10, 15)]),
            ],
        ),
        (
            "Leg Day",
            [
                ("Barbell Back Squat", [(10, 70), (8, 85), (6, 95)]),
                ("Leg Press", [(12, 120), (10, 140), (10, 160)]),
                ("Romanian Deadlift", [(10, 60), (8, 70), (8, 75)]),
                ("Seated Leg Curl", [(12, 35), (12, 40), (10, 45)]),
                ("Standing Calf Raises", [(15, 50), (15, 60), (12, 65)]),
            ],
        ),
        (
            "Upper & Arms Pump",
            [
                ("Flat Dumbbell Bench Press", [(12, 22), (10, 26), (8, 28)]),
                ("Single-Arm Dumbbell Row", [(12, 24), (10, 28), (10, 30)]),
                ("EZ-Bar Curl", [(12, 25), (10, 30), (8, 32.5)]),
                ("Skull Crushers", [(12, 20), (10, 25), (10, 25)]),
            ],
        ),
    ]

    workout_offsets = [38, 36, 34, 32, 27, 25, 23, 21, 17, 15, 13, 11, 8, 6, 4, 2, 0]
    for idx, offset in enumerate(workout_offsets):
        d = today - timedelta(days=offset)
        title, ex_list = split_templates[idx % len(split_templates)]
        # Progressive overload bump in the final 2 weeks
        progression_bonus = 5.0 if offset <= 6 else (2.5 if offset <= 17 else 0.0)

        session = WorkoutSession(
            user_id=user.id,
            date=d,
            title=title,
            notes=f"Sample training session {DEMO_TAG}",
        )
        for ex_idx, (ex_name, set_specs) in enumerate(ex_list):
            ex_obj = ex_by_name.get(ex_name)
            if not ex_obj:
                continue
            we = WorkoutExercise(exercise_id=ex_obj.id, order_index=ex_idx)
            for s_idx, (reps, wt) in enumerate(set_specs, start=1):
                we.sets.append(
                    WorkoutSet(
                        set_number=s_idx,
                        reps=reps,
                        weight_kg=round(wt + progression_bonus, 1),
                    )
                )
            session.exercises.append(we)
        if session.exercises:
            db.add(session)
            counts["workouts"] += 1

    db.commit()
    return counts


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed or clear 1-month demo fitness data.")
    parser.add_argument("--email", required=True, help="Target user account email")
    parser.add_argument("--clear", action="store_true", help="Remove previously seeded demo data")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == args.email.strip().lower()))
        if not user:
            print(f"User not found: {args.email}")
            sys.exit(1)

        if args.clear:
            res = clear_demo_data(db, user)
            print("Cleared demo data:", res)
        else:
            # Prevent duplicating demo rows if run twice
            clear_demo_data(db, user)
            res = seed_demo_data(db, user)
            print("Seeded 1-month demo data:", res)
    finally:
        db.close()


if __name__ == "__main__":
    main()
