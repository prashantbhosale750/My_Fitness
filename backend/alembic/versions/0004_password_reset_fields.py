"""add password reset fields to users

Revision ID: 0004_password_reset_fields
Revises: 0003_user_onboarding_fields
Create Date: 2026-12-09 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0004_password_reset_fields"
down_revision: Union[str, None] = "0003_user_onboarding_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    user_cols = {c["name"] for c in insp.get_columns("users")}

    if "reset_token_hash" not in user_cols:
        op.add_column("users", sa.Column("reset_token_hash", sa.String(length=128), nullable=True))
    if "reset_token_expires_at" not in user_cols:
        op.add_column("users", sa.Column("reset_token_expires_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "reset_token_expires_at")
    op.drop_column("users", "reset_token_hash")
