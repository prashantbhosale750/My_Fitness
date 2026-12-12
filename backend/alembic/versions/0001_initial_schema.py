"""initial schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-07 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("daily_step_goal", sa.Integer(), nullable=False, server_default="10000"),
        sa.Column("daily_calorie_goal", sa.Integer(), nullable=False, server_default="2200"),
        sa.Column("daily_protein_goal", sa.Float(), nullable=False, server_default="150"),
        sa.Column("measurement_interval_days", sa.Integer(), nullable=False, server_default="15"),
        sa.Column("theme", sa.String(length=20), nullable=False, server_default="system"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_id", "users", ["id"], unique=False)
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "daily_steps",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("steps", sa.Integer(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "date", name="uq_daily_steps_user_date"),
    )
    op.create_index("ix_daily_steps_id", "daily_steps", ["id"], unique=False)
    op.create_index("ix_daily_steps_user_id", "daily_steps", ["user_id"], unique=False)
    op.create_index("ix_daily_steps_date", "daily_steps", ["date"], unique=False)
    op.create_index("ix_daily_steps_user_date", "daily_steps", ["user_id", "date"], unique=False)

    op.create_table(
        "body_measurements",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("measured_at", sa.Date(), nullable=False),
        sa.Column("chest_cm", sa.Float(), nullable=True),
        sa.Column("waist_cm", sa.Float(), nullable=True),
        sa.Column("biceps_normal_cm", sa.Float(), nullable=True),
        sa.Column("biceps_pumped_cm", sa.Float(), nullable=True),
        sa.Column("thigh_cm", sa.Float(), nullable=True),
        sa.Column("calf_cm", sa.Float(), nullable=True),
        sa.Column("weight_kg", sa.Float(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_body_measurements_id", "body_measurements", ["id"], unique=False)
    op.create_index("ix_body_measurements_user_id", "body_measurements", ["user_id"], unique=False)
    op.create_index("ix_body_measurements_measured_at", "body_measurements", ["measured_at"], unique=False)
    op.create_index("ix_body_measurements_user_date", "body_measurements", ["user_id", "measured_at"], unique=False)

    op.create_table(
        "food_items",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("default_quantity", sa.Float(), nullable=False, server_default="100"),
        sa.Column("default_unit", sa.String(length=30), nullable=False, server_default="g"),
        sa.Column("calories", sa.Float(), nullable=False, server_default="0"),
        sa.Column("protein_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("carbs_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("fat_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("fiber_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_food_items_id", "food_items", ["id"], unique=False)
    op.create_index("ix_food_items_user_id", "food_items", ["user_id"], unique=False)
    op.create_index("ix_food_items_name", "food_items", ["name"], unique=False)
    op.create_index("ix_food_items_user_name", "food_items", ["user_id", "name"], unique=False)

    op.create_table(
        "diet_logs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("food_item_id", sa.Integer(), nullable=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("meal_type", sa.String(length=30), nullable=False),
        sa.Column("food_name", sa.String(length=160), nullable=False),
        sa.Column("quantity", sa.Float(), nullable=False),
        sa.Column("unit", sa.String(length=30), nullable=False),
        sa.Column("calories", sa.Float(), nullable=False, server_default="0"),
        sa.Column("protein_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("carbs_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("fat_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("fiber_g", sa.Float(), nullable=False, server_default="0"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["food_item_id"], ["food_items.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_diet_logs_id", "diet_logs", ["id"], unique=False)
    op.create_index("ix_diet_logs_user_id", "diet_logs", ["user_id"], unique=False)
    op.create_index("ix_diet_logs_food_item_id", "diet_logs", ["food_item_id"], unique=False)
    op.create_index("ix_diet_logs_date", "diet_logs", ["date"], unique=False)
    op.create_index("ix_diet_logs_meal_type", "diet_logs", ["meal_type"], unique=False)
    op.create_index("ix_diet_logs_user_date_meal", "diet_logs", ["user_id", "date", "meal_type"], unique=False)

    op.create_table(
        "exercises",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=140), nullable=False),
        sa.Column("aliases", sa.Text(), nullable=True),
        sa.Column("muscle_group", sa.String(length=50), nullable=False),
        sa.Column("is_custom", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_exercises_id", "exercises", ["id"], unique=False)
    op.create_index("ix_exercises_user_id", "exercises", ["user_id"], unique=False)
    op.create_index("ix_exercises_name", "exercises", ["name"], unique=False)
    op.create_index("ix_exercises_muscle_group", "exercises", ["muscle_group"], unique=False)
    op.create_index("ix_exercises_muscle_name", "exercises", ["muscle_group", "name"], unique=False)

    op.create_table(
        "workout_sessions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workout_sessions_id", "workout_sessions", ["id"], unique=False)
    op.create_index("ix_workout_sessions_user_id", "workout_sessions", ["user_id"], unique=False)
    op.create_index("ix_workout_sessions_date", "workout_sessions", ["date"], unique=False)
    op.create_index("ix_workout_sessions_user_date", "workout_sessions", ["user_id", "date"], unique=False)

    op.create_table(
        "workout_exercises",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("session_id", sa.Integer(), nullable=False),
        sa.Column("exercise_id", sa.Integer(), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["exercise_id"], ["exercises.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["session_id"], ["workout_sessions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workout_exercises_id", "workout_exercises", ["id"], unique=False)
    op.create_index("ix_workout_exercises_session_id", "workout_exercises", ["session_id"], unique=False)
    op.create_index("ix_workout_exercises_exercise_id", "workout_exercises", ["exercise_id"], unique=False)
    op.create_index(
        "ix_workout_exercises_session_exercise",
        "workout_exercises",
        ["session_id", "exercise_id"],
        unique=False,
    )

    op.create_table(
        "workout_sets",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("workout_exercise_id", sa.Integer(), nullable=False),
        sa.Column("set_number", sa.Integer(), nullable=False),
        sa.Column("reps", sa.Integer(), nullable=False),
        sa.Column("weight_kg", sa.Float(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["workout_exercise_id"], ["workout_exercises.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workout_sets_id", "workout_sets", ["id"], unique=False)
    op.create_index("ix_workout_sets_workout_exercise_id", "workout_sets", ["workout_exercise_id"], unique=False)


def downgrade() -> None:
    op.drop_table("workout_sets")
    op.drop_table("workout_exercises")
    op.drop_table("workout_sessions")
    op.drop_table("exercises")
    op.drop_table("diet_logs")
    op.drop_table("food_items")
    op.drop_table("body_measurements")
    op.drop_table("daily_steps")
    op.drop_table("users")
