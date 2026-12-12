"""add body fat and profile gender age fields

Revision ID: 0006_body_fat_fields
Revises: 0005_supplement_logs
Create Date: 2026-12-12 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0006_body_fat_fields"
down_revision: Union[str, None] = "0005_supplement_logs"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)

    user_cols = {c["name"] for c in insp.get_columns("users")}
    if "gender" not in user_cols:
        op.add_column(
            "users",
            sa.Column("gender", sa.String(length=16), nullable=False, server_default="male"),
        )
    if "age" not in user_cols:
        op.add_column("users", sa.Column("age", sa.Integer(), nullable=True))

    meas_cols = {c["name"] for c in insp.get_columns("body_measurements")}
    if "neck_cm" not in meas_cols:
        op.add_column("body_measurements", sa.Column("neck_cm", sa.Float(), nullable=True))
    if "hip_cm" not in meas_cols:
        op.add_column("body_measurements", sa.Column("hip_cm", sa.Float(), nullable=True))
    if "body_fat_pct" not in meas_cols:
        op.add_column("body_measurements", sa.Column("body_fat_pct", sa.Float(), nullable=True))


def downgrade() -> None:
    op.drop_column("body_measurements", "body_fat_pct")
    op.drop_column("body_measurements", "hip_cm")
    op.drop_column("body_measurements", "neck_cm")
    op.drop_column("users", "age")
    op.drop_column("users", "gender")
