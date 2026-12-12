from collections import defaultdict
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.database import get_db
from app.models import Exercise, User, WorkoutExercise, WorkoutSession, WorkoutSet
from app.schemas import (
    ExerciseCreate,
    ExerciseOut,
    ExerciseUpdate,
    MUSCLE_GROUPS,
    WorkoutExerciseIn,
    WorkoutExerciseOut,
    WorkoutSessionCreate,
    WorkoutSessionOut,
    WorkoutSessionUpdate,
    WorkoutSetOut,
)

router = APIRouter(prefix="/api", tags=["workouts"])


def _serialize_session(session: WorkoutSession) -> WorkoutSessionOut:
    exercises_out: list[WorkoutExerciseOut] = []
    total_volume = 0.0
    total_sets = 0

    for we in sorted(session.exercises, key=lambda item: item.order_index):
        sets_out: list[WorkoutSetOut] = []
        ex_vol = 0.0
        max_w = 0.0
        for s in sorted(we.sets, key=lambda item: item.set_number):
            vol = round(s.reps * s.weight_kg, 2)
            ex_vol += vol
            if s.weight_kg > max_w:
                max_w = s.weight_kg
            sets_out.append(
                WorkoutSetOut(
                    id=s.id,
                    set_number=s.set_number,
                    reps=s.reps,
                    weight_kg=s.weight_kg,
                    notes=s.notes,
                    volume=vol,
                )
            )
        total_volume += ex_vol
        total_sets += len(sets_out)
        exercises_out.append(
            WorkoutExerciseOut(
                id=we.id,
                exercise_id=we.exercise_id,
                exercise_name=we.exercise.name,
                muscle_group=we.exercise.muscle_group,
                order_index=we.order_index,
                notes=we.notes,
                total_volume=round(ex_vol, 2),
                max_weight=max_w,
                sets=sets_out,
            )
        )

    return WorkoutSessionOut(
        id=session.id,
        date=session.date,
        title=session.title,
        notes=session.notes,
        total_volume=round(total_volume, 2),
        total_sets=total_sets,
        exercises=exercises_out,
        created_at=session.created_at,
        updated_at=session.updated_at,
    )


def _validate_exercise_ids(db: Session, user_id: int, exercises_in: list[WorkoutExerciseIn]) -> None:
    requested_ids = {ex.exercise_id for ex in exercises_in}
    accessible = set(
        db.scalars(
            select(Exercise.id).where(
                Exercise.id.in_(requested_ids),
                or_(Exercise.user_id.is_(None), Exercise.user_id == user_id),
            )
        ).all()
    )
    missing = requested_ids - accessible
    if missing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown exercise id(s): {sorted(missing)}",
        )


def _attach_exercises(session: WorkoutSession, exercises_in: list[WorkoutExerciseIn]) -> None:
    for idx, ex_in in enumerate(exercises_in):
        we = WorkoutExercise(
            exercise_id=ex_in.exercise_id,
            order_index=ex_in.order_index if ex_in.order_index else idx,
            notes=ex_in.notes.strip() if ex_in.notes else None,
        )
        for s_in in ex_in.sets:
            we.sets.append(
                WorkoutSet(
                    set_number=s_in.set_number,
                    reps=s_in.reps,
                    weight_kg=s_in.weight_kg,
                    notes=s_in.notes.strip() if s_in.notes else None,
                )
            )
        session.exercises.append(we)


def _load_session(db: Session, session_id: int, user_id: int) -> WorkoutSession:
    session = db.scalar(
        select(WorkoutSession)
        .options(
            joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.exercise),
            joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.sets),
        )
        .where(WorkoutSession.id == session_id, WorkoutSession.user_id == user_id)
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout session not found.")
    return session


@router.get("/exercises", response_model=list[ExerciseOut])
def list_exercises(
    q: Optional[str] = Query(default=None),
    muscle_group: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ExerciseOut]:
    stmt = select(Exercise).where(
        or_(Exercise.user_id.is_(None), Exercise.user_id == current_user.id)
    )
    if muscle_group and muscle_group != "All":
        stmt = stmt.where(Exercise.muscle_group == muscle_group)
    if q:
        term = f"%{q.strip()}%"
        stmt = stmt.where(or_(Exercise.name.ilike(term), Exercise.aliases.ilike(term)))

    items = list(db.scalars(stmt.order_by(Exercise.muscle_group.asc(), Exercise.name.asc())).all())
    return [ExerciseOut.model_validate(item) for item in items]


@router.post("/exercises", response_model=ExerciseOut, status_code=status.HTTP_201_CREATED)
def create_custom_exercise(
    payload: ExerciseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExerciseOut:
    name_clean = payload.name.strip()
    existing = db.scalar(
        select(Exercise).where(
            Exercise.name.ilike(name_clean),
            or_(Exercise.user_id.is_(None), Exercise.user_id == current_user.id),
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Exercise '{existing.name}' already exists in your library.",
        )

    exercise = Exercise(
        user_id=current_user.id,
        name=name_clean,
        aliases=payload.aliases.strip() if payload.aliases else None,
        muscle_group=payload.muscle_group,
        is_custom=True,
    )
    db.add(exercise)
    db.commit()
    db.refresh(exercise)
    return ExerciseOut.model_validate(exercise)


@router.put("/exercises/{exercise_id}", response_model=ExerciseOut)
def update_custom_exercise(
    exercise_id: int,
    payload: ExerciseUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExerciseOut:
    exercise = db.scalar(
        select(Exercise).where(
            Exercise.id == exercise_id,
            Exercise.user_id == current_user.id,
            Exercise.is_custom.is_(True),
        )
    )
    if not exercise:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Custom exercise not found.",
        )

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"]:
        data["name"] = data["name"].strip()
    if "aliases" in data:
        data["aliases"] = data["aliases"].strip() if data["aliases"] else None
    for field, value in data.items():
        setattr(exercise, field, value)

    db.add(exercise)
    db.commit()
    db.refresh(exercise)
    return ExerciseOut.model_validate(exercise)


@router.delete("/exercises/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_custom_exercise(
    exercise_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    exercise = db.scalar(
        select(Exercise).where(
            Exercise.id == exercise_id,
            Exercise.user_id == current_user.id,
            Exercise.is_custom.is_(True),
        )
    )
    if not exercise:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Custom exercise not found.",
        )
    in_use = db.scalar(
        select(WorkoutExercise.id).where(WorkoutExercise.exercise_id == exercise.id).limit(1)
    )
    if in_use is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete this custom exercise because it is used in logged workouts.",
        )
    db.delete(exercise)
    db.commit()


@router.get("/exercises/{exercise_id}/history")
def get_exercise_history(
    exercise_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    exercise = db.scalar(
        select(Exercise).where(
            Exercise.id == exercise_id,
            or_(Exercise.user_id.is_(None), Exercise.user_id == current_user.id),
        )
    )
    if not exercise:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exercise not found.")

    rows = list(
        db.scalars(
            select(WorkoutExercise)
            .join(WorkoutSession, WorkoutExercise.session_id == WorkoutSession.id)
            .options(
                joinedload(WorkoutExercise.session),
                joinedload(WorkoutExercise.sets),
            )
            .where(
                WorkoutSession.user_id == current_user.id,
                WorkoutExercise.exercise_id == exercise_id,
            )
            .order_by(WorkoutSession.date.desc(), WorkoutSession.id.desc())
        ).unique().all()
    )

    history = []
    best_weight = 0.0
    best_volume = 0.0
    best_est_1rm = 0.0

    for we in rows:
        sets_sorted = sorted(we.sets, key=lambda s: s.set_number)
        max_w = max((s.weight_kg for s in sets_sorted), default=0.0)
        vol = round(sum(s.reps * s.weight_kg for s in sets_sorted), 2)
        est_1rm = max(
            (round(s.weight_kg * (1 + s.reps / 30.0), 2) for s in sets_sorted),
            default=0.0,
        )
        best_weight = max(best_weight, max_w)
        best_volume = max(best_volume, vol)
        best_est_1rm = max(best_est_1rm, est_1rm)

        history.append(
            {
                "session_id": we.session_id,
                "date": we.session.date.isoformat(),
                "session_title": we.session.title,
                "max_weight": max_w,
                "total_volume": vol,
                "estimated_1rm": est_1rm,
                "sets": [
                    {
                        "set_number": s.set_number,
                        "reps": s.reps,
                        "weight_kg": s.weight_kg,
                    }
                    for s in sets_sorted
                ],
            }
        )

    return {
        "exercise": ExerciseOut.model_validate(exercise),
        "personal_best_weight": best_weight,
        "personal_best_volume": best_volume,
        "personal_best_est_1rm": best_est_1rm,
        "history": history,
    }


@router.get("/workouts/weekly-sets")
def get_weekly_muscle_sets(
    target_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return total sets, reps, and volume done per muscle group for a Monday-Sunday week."""
    anchor = target_date or date.today()
    week_start = anchor - timedelta(days=anchor.weekday())
    week_end = week_start + timedelta(days=6)

    sessions = list(
        db.scalars(
            select(WorkoutSession)
            .options(
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.exercise),
                joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.sets),
            )
            .where(
                WorkoutSession.user_id == current_user.id,
                WorkoutSession.date >= week_start,
                WorkoutSession.date <= week_end,
            )
        ).unique().all()
    )

    stats: dict[str, dict] = defaultdict(lambda: {"sets": 0, "reps": 0, "volume": 0.0})
    for s in sessions:
        for we in s.exercises:
            mg = we.exercise.muscle_group if we.exercise else "Other"
            stats[mg]["sets"] += len(we.sets)
            stats[mg]["reps"] += sum(st.reps for st in we.sets)
            stats[mg]["volume"] += sum(st.reps * st.weight_kg for st in we.sets)

    all_groups = list(dict.fromkeys([*MUSCLE_GROUPS, *stats.keys()]))
    muscles = [
        {
            "muscle_group": mg,
            "sets": stats[mg]["sets"],
            "reps": stats[mg]["reps"],
            "volume": round(stats[mg]["volume"], 2),
        }
        for mg in sorted(all_groups, key=lambda g: (-stats[g]["sets"], g))
    ]

    return {
        "week_start": week_start.isoformat(),
        "week_end": week_end.isoformat(),
        "total_sets": sum(m["sets"] for m in muscles),
        "muscles": muscles,
    }


@router.get("/workouts", response_model=list[WorkoutSessionOut])
def list_workouts(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WorkoutSessionOut]:
    stmt = (
        select(WorkoutSession)
        .options(
            joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.exercise),
            joinedload(WorkoutSession.exercises).joinedload(WorkoutExercise.sets),
        )
        .where(WorkoutSession.user_id == current_user.id)
    )
    if start_date:
        stmt = stmt.where(WorkoutSession.date >= start_date)
    if end_date:
        stmt = stmt.where(WorkoutSession.date <= end_date)

    sessions = list(
        db.scalars(
            stmt.order_by(WorkoutSession.date.desc(), WorkoutSession.id.desc())
            .offset(offset)
            .limit(limit)
        ).unique().all()
    )
    return [_serialize_session(s) for s in sessions]


@router.post("/workouts", response_model=WorkoutSessionOut, status_code=status.HTTP_201_CREATED)
def create_workout(
    payload: WorkoutSessionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkoutSessionOut:
    _validate_exercise_ids(db, current_user.id, payload.exercises)

    session = WorkoutSession(
        user_id=current_user.id,
        date=payload.date,
        title=payload.title.strip() if payload.title else None,
        notes=payload.notes.strip() if payload.notes else None,
    )
    _attach_exercises(session, payload.exercises)
    db.add(session)
    db.commit()
    loaded = _load_session(db, session.id, current_user.id)
    return _serialize_session(loaded)


@router.put("/workouts/{session_id}", response_model=WorkoutSessionOut)
def update_workout(
    session_id: int,
    payload: WorkoutSessionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkoutSessionOut:
    session = _load_session(db, session_id, current_user.id)

    if payload.date is not None:
        session.date = payload.date
    if payload.title is not None:
        session.title = payload.title.strip() or None
    if payload.notes is not None:
        session.notes = payload.notes.strip() or None

    if payload.exercises is not None:
        if len(payload.exercises) == 0:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A workout session must contain at least one exercise.",
            )
        _validate_exercise_ids(db, current_user.id, payload.exercises)
        session.exercises.clear()
        db.flush()
        _attach_exercises(session, payload.exercises)

    db.add(session)
    db.commit()
    loaded = _load_session(db, session.id, current_user.id)
    return _serialize_session(loaded)


@router.delete("/workouts/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workout(
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    session = db.scalar(
        select(WorkoutSession).where(
            WorkoutSession.id == session_id,
            WorkoutSession.user_id == current_user.id,
        )
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workout session not found.")
    db.delete(session)
    db.commit()
