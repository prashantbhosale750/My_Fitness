from datetime import date, datetime, timedelta, timezone
from email.message import EmailMessage
import hashlib
import logging
import secrets
import smtplib

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, hash_password, verify_password
from app.config import get_settings
from app.database import get_db
from app.models import BodyMeasurement, User
from app.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserLogin,
    UserOnboardingRequest,
    UserOut,
    UserRegister,
    UserSettingsUpdate,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _estimate_starting_targets(
    weight_kg: float,
    height_cm: float | None,
    fitness_goal: str,
    weekly_workout_goal: int,
) -> tuple[int, float]:
    """Deterministic Python estimate for starting daily calories and protein."""
    activity_mult = 1.35 + min(weekly_workout_goal, 6) * 0.04
    if height_cm:
        bmr_est = (10.0 * weight_kg) + (6.25 * height_cm) - 120.0
        maintenance = bmr_est * activity_mult
    else:
        maintenance = weight_kg * 30.0 * (activity_mult / 1.45)

    goal_adj = {
        "fat_loss": -400,
        "muscle_gain": 300,
        "recomposition": 0,
        "strength": 150,
        "endurance": 100,
    }.get(fitness_goal, 0)

    calories = int(max(1300, min(4500, round((maintenance + goal_adj) / 50.0) * 50)))
    protein_mult = 2.0 if fitness_goal in ("fat_loss", "muscle_gain", "recomposition") else 1.7
    protein_g = float(max(60, min(280, round(weight_kg * protein_mult))))
    return calories, protein_g


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)) -> TokenResponse:
    email_norm = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email_norm))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=email_norm,
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> TokenResponse:
    email_norm = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email_norm))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found with this email. Please create an account first.",
        )
    if not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password. Please try again or use Forgot Password.",
        )

    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


def _hash_reset_code(code: str) -> str:
    return hashlib.sha256(code.strip().upper().encode("utf-8")).hexdigest()


def _send_reset_email(to_email: str, code: str) -> bool:
    settings = get_settings()
    if not settings.SMTP_HOST.strip():
        return False
    msg = EmailMessage()
    msg["Subject"] = "LetMeFit Password Reset Code"
    msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER or "noreply@letmefit.app"
    msg["To"] = to_email
    msg.set_content(
        f"Your LetMeFit password reset code is: {code}\n\n"
        "This code expires in 15 minutes. If you did not request this, ignore this email."
    )
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Failed to send reset email: %s", exc)
        return False


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> dict:
    email_norm = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email_norm))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found with this email. Please create an account first.",
        )

    code = secrets.token_hex(3).upper()  # 6-char hex code
    user.reset_token_hash = _hash_reset_code(code)
    user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
    db.add(user)
    db.commit()

    sent_email = _send_reset_email(email_norm, code)
    settings = get_settings()
    if sent_email:
        return {
            "email_sent": True,
            "message": "A 6-character password reset code was sent to your email (valid for 15 minutes).",
        }
    if settings.ENVIRONMENT.lower() == "development":
        return {
            "email_sent": False,
            "dev_reset_code": code,
            "message": "Email delivery is not configured in local dev. Use the reset code shown below (valid for 15 minutes).",
        }
    return {
        "email_sent": False,
        "message": "Email delivery is not configured on this server. Contact the app owner to reset your password.",
    }


@router.post("/reset-password", response_model=TokenResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email_norm = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email_norm))
    if not user or not user.reset_token_hash or not user.reset_token_expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active password reset request found. Request a new reset code first.",
        )

    expires_at = user.reset_token_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset code has expired. Please request a new one.",
        )

    if not secrets.compare_digest(_hash_reset_code(payload.reset_code), user.reset_token_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid reset code. Please check and try again.",
        )

    user.hashed_password = hash_password(payload.new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.hashed_password = hash_password(payload.new_password)
    db.add(current_user)
    db.commit()
    return {"message": "Password updated successfully."}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.put("/settings", response_model=UserOut)
def update_settings(
    payload: UserSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        if field == "full_name" and value is not None:
            value = value.strip()
        setattr(current_user, field, value)

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.post("/onboarding", response_model=UserOut)
def complete_onboarding(
    payload: UserOnboardingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    if not payload.skip:
        if payload.height_cm is not None:
            current_user.height_cm = payload.height_cm
        if payload.fitness_goal is not None:
            current_user.fitness_goal = payload.fitness_goal
        if payload.target_weight_kg is not None:
            current_user.target_weight_kg = payload.target_weight_kg
        if payload.training_mode is not None:
            current_user.training_mode = payload.training_mode
        if payload.weekly_workout_goal is not None:
            current_user.weekly_workout_goal = payload.weekly_workout_goal
        if payload.dietary_preference is not None:
            current_user.dietary_preference = payload.dietary_preference.strip()

        if payload.current_weight_kg is not None:
            cals, prot = _estimate_starting_targets(
                weight_kg=payload.current_weight_kg,
                height_cm=current_user.height_cm,
                fitness_goal=current_user.fitness_goal,
                weekly_workout_goal=current_user.weekly_workout_goal,
            )
            current_user.daily_calorie_goal = cals
            current_user.daily_protein_goal = prot

            today = date.today()
            existing_meas = db.scalar(
                select(BodyMeasurement).where(
                    BodyMeasurement.user_id == current_user.id,
                    BodyMeasurement.measured_at == today,
                )
            )
            if existing_meas is None:
                db.add(
                    BodyMeasurement(
                        user_id=current_user.id,
                        measured_at=today,
                        weight_kg=payload.current_weight_kg,
                        notes="Onboarding baseline",
                    )
                )

    current_user.onboarding_completed = True
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)
