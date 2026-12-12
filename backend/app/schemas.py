from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

MEAL_TYPES = ("Breakfast", "Lunch", "Snacks", "Dinner")
FOOD_UNITS = ("g", "ml", "pieces", "serving")
MUSCLE_GROUPS = (
    "Chest",
    "Back",
    "Shoulders",
    "Biceps",
    "Triceps",
    "Legs",
    "Abs/Core",
    "Forearms",
    "Cardio",
)


# --- Auth & User ---


class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    daily_step_goal: int
    daily_calorie_goal: int
    daily_protein_goal: float
    measurement_interval_days: int
    theme: str
    height_cm: Optional[float] = None
    target_weight_kg: Optional[float] = None
    gender: str = "male"
    age: Optional[int] = None
    activity_level: str = "moderate"
    dietary_preference: str = "omnivore"
    fitness_goal: str = "recomposition"
    training_mode: str = "both"
    weekly_workout_goal: int = 4
    onboarding_completed: bool = False
    ai_enabled: bool = True
    created_at: datetime


class UserSettingsUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    daily_step_goal: Optional[int] = Field(default=None, ge=500, le=100000)
    daily_calorie_goal: Optional[int] = Field(default=None, ge=500, le=10000)
    daily_protein_goal: Optional[float] = Field(default=None, ge=10, le=600)
    measurement_interval_days: Optional[int] = Field(default=None, ge=1, le=90)
    theme: Optional[Literal["light", "dark", "system", "instagram", "ocean"]] = None
    height_cm: Optional[float] = Field(default=None, gt=80, le=260)
    target_weight_kg: Optional[float] = Field(default=None, gt=20, le=400)
    gender: Optional[Literal["male", "female"]] = None
    age: Optional[int] = Field(default=None, ge=10, le=120)
    activity_level: Optional[Literal["sedentary", "light", "moderate", "active", "very_active"]] = None
    dietary_preference: Optional[str] = Field(default=None, min_length=1, max_length=40)
    fitness_goal: Optional[Literal["fat_loss", "muscle_gain", "recomposition", "strength", "endurance"]] = None
    training_mode: Optional[Literal["gym", "home", "both"]] = None
    weekly_workout_goal: Optional[int] = Field(default=None, ge=1, le=7)
    ai_enabled: Optional[bool] = None


class UserOnboardingRequest(BaseModel):
    current_weight_kg: Optional[float] = Field(default=None, gt=20, le=400)
    height_cm: Optional[float] = Field(default=None, gt=80, le=260)
    fitness_goal: Optional[Literal["fat_loss", "muscle_gain", "recomposition", "strength", "endurance"]] = None
    target_weight_kg: Optional[float] = Field(default=None, gt=20, le=400)
    training_mode: Optional[Literal["gym", "home", "both"]] = None
    weekly_workout_goal: Optional[int] = Field(default=None, ge=1, le=7)
    dietary_preference: Optional[str] = Field(default=None, min_length=1, max_length=40)
    skip: bool = False


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_code: str = Field(min_length=4, max_length=32)
    new_password: str = Field(min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Daily Steps ---


class StepCreate(BaseModel):
    date: date
    steps: int = Field(ge=0, le=200000)
    notes: Optional[str] = Field(default=None, max_length=500)


class StepUpdate(BaseModel):
    date: Optional[date] = None
    steps: Optional[int] = Field(default=None, ge=0, le=200000)
    notes: Optional[str] = Field(default=None, max_length=500)


class StepOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    date: date
    steps: int
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime


# --- Body Measurements ---


class MeasurementCreate(BaseModel):
    measured_at: date
    chest_cm: Optional[float] = Field(default=None, gt=0, le=300)
    waist_cm: Optional[float] = Field(default=None, gt=0, le=300)
    neck_cm: Optional[float] = Field(default=None, gt=0, le=150)
    hip_cm: Optional[float] = Field(default=None, gt=0, le=300)
    biceps_normal_cm: Optional[float] = Field(default=None, gt=0, le=150)
    biceps_pumped_cm: Optional[float] = Field(default=None, gt=0, le=150)
    thigh_cm: Optional[float] = Field(default=None, gt=0, le=200)
    calf_cm: Optional[float] = Field(default=None, gt=0, le=150)
    weight_kg: Optional[float] = Field(default=None, gt=0, le=500)
    body_fat_pct: Optional[float] = Field(default=None, ge=2.0, le=75.0)
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("notes")
    @classmethod
    def strip_notes(cls, v: Optional[str]) -> Optional[str]:
        return v.strip() if v else None


class MeasurementUpdate(BaseModel):
    measured_at: Optional[date] = None
    chest_cm: Optional[float] = Field(default=None, gt=0, le=300)
    waist_cm: Optional[float] = Field(default=None, gt=0, le=300)
    neck_cm: Optional[float] = Field(default=None, gt=0, le=150)
    hip_cm: Optional[float] = Field(default=None, gt=0, le=300)
    biceps_normal_cm: Optional[float] = Field(default=None, gt=0, le=150)
    biceps_pumped_cm: Optional[float] = Field(default=None, gt=0, le=150)
    thigh_cm: Optional[float] = Field(default=None, gt=0, le=200)
    calf_cm: Optional[float] = Field(default=None, gt=0, le=150)
    weight_kg: Optional[float] = Field(default=None, gt=0, le=500)
    body_fat_pct: Optional[float] = Field(default=None, ge=2.0, le=75.0)
    notes: Optional[str] = Field(default=None, max_length=1000)


class MeasurementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    measured_at: date
    chest_cm: Optional[float]
    waist_cm: Optional[float]
    neck_cm: Optional[float] = None
    hip_cm: Optional[float] = None
    biceps_normal_cm: Optional[float]
    biceps_pumped_cm: Optional[float]
    thigh_cm: Optional[float]
    calf_cm: Optional[float]
    weight_kg: Optional[float]
    body_fat_pct: Optional[float] = None
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime


# --- Food Items & Diet Logs ---


class FoodItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    default_quantity: float = Field(default=100.0, gt=0, le=10000)
    default_unit: Literal["g", "ml", "pieces", "serving"] = "g"
    calories: float = Field(default=0.0, ge=0, le=10000)
    protein_g: float = Field(default=0.0, ge=0, le=1000)
    carbs_g: float = Field(default=0.0, ge=0, le=1000)
    fat_g: float = Field(default=0.0, ge=0, le=1000)
    fiber_g: float = Field(default=0.0, ge=0, le=500)


class FoodItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: Optional[int]
    name: str
    default_quantity: float
    default_unit: str
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float


class NutritionEstimateRequest(BaseModel):
    food_name: str = Field(min_length=1, max_length=160)
    quantity: float = Field(gt=0, le=10000)
    unit: Literal["g", "ml", "pieces", "serving"]


class NutritionEstimateResponse(BaseModel):
    food_item_id: Optional[int] = None
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    source: str
    note: Optional[str] = None


class DietLogCreate(BaseModel):
    date: date
    meal_type: Literal["Breakfast", "Lunch", "Snacks", "Dinner"]
    food_name: str = Field(min_length=1, max_length=160)
    quantity: float = Field(gt=0, le=10000)
    unit: Literal["g", "ml", "pieces", "serving"]
    calories: float = Field(ge=0, le=10000)
    protein_g: float = Field(ge=0, le=1000)
    carbs_g: float = Field(default=0.0, ge=0, le=1000)
    fat_g: float = Field(default=0.0, ge=0, le=1000)
    fiber_g: float = Field(default=0.0, ge=0, le=500)
    food_item_id: Optional[int] = None
    save_as_food_item: bool = False
    notes: Optional[str] = Field(default=None, max_length=500)


class DietLogUpdate(BaseModel):
    date: Optional[date] = None
    meal_type: Optional[Literal["Breakfast", "Lunch", "Snacks", "Dinner"]] = None
    food_name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    quantity: Optional[float] = Field(default=None, gt=0, le=10000)
    unit: Optional[Literal["g", "ml", "pieces", "serving"]] = None
    calories: Optional[float] = Field(default=None, ge=0, le=10000)
    protein_g: Optional[float] = Field(default=None, ge=0, le=1000)
    carbs_g: Optional[float] = Field(default=None, ge=0, le=1000)
    fat_g: Optional[float] = Field(default=None, ge=0, le=1000)
    fiber_g: Optional[float] = Field(default=None, ge=0, le=500)
    notes: Optional[str] = Field(default=None, max_length=500)


class DietLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    food_item_id: Optional[int]
    date: date
    meal_type: str
    food_name: str
    quantity: float
    unit: str
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime


# --- Exercises & Workouts ---


class ExerciseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=140)
    aliases: Optional[str] = Field(default=None, max_length=500)
    muscle_group: Literal[
        "Chest",
        "Back",
        "Shoulders",
        "Biceps",
        "Triceps",
        "Legs",
        "Abs/Core",
        "Forearms",
        "Cardio",
    ]


class ExerciseUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=140)
    aliases: Optional[str] = Field(default=None, max_length=500)
    muscle_group: Optional[
        Literal[
            "Chest",
            "Back",
            "Shoulders",
            "Biceps",
            "Triceps",
            "Legs",
            "Abs/Core",
            "Forearms",
            "Cardio",
        ]
    ] = None


class ExerciseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: Optional[int]
    name: str
    aliases: Optional[str]
    muscle_group: str
    is_custom: bool


class WorkoutSetIn(BaseModel):
    set_number: int = Field(ge=1, le=50)
    reps: int = Field(ge=1, le=1000)
    weight_kg: float = Field(ge=0, le=1500)
    notes: Optional[str] = Field(default=None, max_length=300)


class WorkoutSetOut(BaseModel):
    id: int
    set_number: int
    reps: int
    weight_kg: float
    notes: Optional[str]
    volume: float


class WorkoutExerciseIn(BaseModel):
    exercise_id: int
    order_index: int = Field(default=0, ge=0)
    notes: Optional[str] = Field(default=None, max_length=500)
    sets: list[WorkoutSetIn] = Field(min_length=1)


class WorkoutExerciseOut(BaseModel):
    id: int
    exercise_id: int
    exercise_name: str
    muscle_group: str
    order_index: int
    notes: Optional[str]
    total_volume: float
    max_weight: float
    sets: list[WorkoutSetOut]


class WorkoutSessionCreate(BaseModel):
    date: date
    title: Optional[str] = Field(default=None, max_length=160)
    notes: Optional[str] = Field(default=None, max_length=1000)
    exercises: list[WorkoutExerciseIn] = Field(min_length=1)


class WorkoutSessionUpdate(BaseModel):
    date: Optional[date] = None
    title: Optional[str] = Field(default=None, max_length=160)
    notes: Optional[str] = Field(default=None, max_length=1000)
    exercises: Optional[list[WorkoutExerciseIn]] = None


class WorkoutSessionOut(BaseModel):
    id: int
    date: date
    title: Optional[str]
    notes: Optional[str]
    total_volume: float
    total_sets: int
    exercises: list[WorkoutExerciseOut]
    created_at: datetime
    updated_at: datetime


# --- AI Intelligence Layer ---


class AIChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)


class AIChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: str
    content: str
    created_at: datetime


class AIReportOut(BaseModel):
    id: int
    report_type: str
    period_start: date
    period_end: date
    report_date: date
    metrics: dict
    insights: dict
    provider: str
    model: str
    used_fallback: bool
    cached: bool = False
    disclaimer: str
    created_at: datetime
    updated_at: datetime


# --- Supplements & Protein Pack Logs ---


class SupplementLogCreate(BaseModel):
    category: str = Field(min_length=1, max_length=50)
    sub_type: Optional[str] = Field(default=None, max_length=80)
    name: str = Field(min_length=1, max_length=160)
    brand: Optional[str] = Field(default=None, max_length=100)
    pack_size: Optional[str] = Field(default=None, max_length=60)
    started_at: date
    finished_at: Optional[date] = None
    notes: Optional[str] = Field(default=None, max_length=500)


class SupplementLogUpdate(BaseModel):
    category: Optional[str] = Field(default=None, min_length=1, max_length=50)
    sub_type: Optional[str] = Field(default=None, max_length=80)
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    brand: Optional[str] = Field(default=None, max_length=100)
    pack_size: Optional[str] = Field(default=None, max_length=60)
    started_at: Optional[date] = None
    finished_at: Optional[date] = None
    clear_finished_at: bool = False
    notes: Optional[str] = Field(default=None, max_length=500)


class SupplementLogOut(BaseModel):
    id: int
    category: str
    sub_type: Optional[str]
    name: str
    brand: Optional[str]
    pack_size: Optional[str]
    started_at: date
    finished_at: Optional[date]
    status: str
    days_used: int
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime
