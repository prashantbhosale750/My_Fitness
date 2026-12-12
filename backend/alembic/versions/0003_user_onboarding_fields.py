"""add user onboarding fields

Revision ID: 0003_user_onboarding_fields
Revises: 0002_ai_intelligence_layer
Create Date: 2026-12-09 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_user_onboarding_fields"
down_revision: Union[str, None] = "0002_ai_intelligence_layer"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    user_cols = {c["name"] for c in insp.get_columns("users")}

    if "height_cm" not in user_cols:
        op.add_column("users", sa.Column("height_cm", sa.Float(), nullable=True))
    if "training_mode" not in user_cols:
        op.add_column(
            "users",
            sa.Column("training_mode", sa.String(length=20), nullable=False, server_default="both"),
        )
    if "weekly_workout_goal" not in user_cols:
        op.add_column(
            "users",
            sa.Column("weekly_workout_goal", sa.Integer(), nullable=False, server_default="4"),
        )
    if "onboarding_completed" not in user_cols:
        op.add_column(
            "users",
            sa.Column("onboarding_completed", sa.Boolean(), nullable=False, server_default=sa.true()),
        )


def downgrade() -> None:
    op.drop_column("users", "onboarding_completed")
    op.drop_column("users", "weekly_workout_goal")
    op.drop_column("users", "training_mode")
    op.drop_column("users", "height_cm")
