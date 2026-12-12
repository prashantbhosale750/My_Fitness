"""add supplement_logs table

Revision ID: 0005_supplement_logs
Revises: 0004_password_reset_fields
Create Date: 2026-12-10 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0005_supplement_logs"
down_revision: Union[str, None] = "0004_password_reset_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    if "supplement_logs" not in set(insp.get_table_names()):
        op.create_table(
            "supplement_logs",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("category", sa.String(length=50), nullable=False),
            sa.Column("sub_type", sa.String(length=80), nullable=True),
            sa.Column("name", sa.String(length=160), nullable=False),
            sa.Column("brand", sa.String(length=100), nullable=True),
            sa.Column("pack_size", sa.String(length=60), nullable=True),
            sa.Column("started_at", sa.Date(), nullable=False),
            sa.Column("finished_at", sa.Date(), nullable=True),
            sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_supplement_logs_id", "supplement_logs", ["id"], unique=False)
        op.create_index("ix_supplement_logs_user_id", "supplement_logs", ["user_id"], unique=False)
        op.create_index("ix_supplement_logs_category", "supplement_logs", ["category"], unique=False)
        op.create_index("ix_supplement_logs_started_at", "supplement_logs", ["started_at"], unique=False)
        op.create_index("ix_supplement_logs_finished_at", "supplement_logs", ["finished_at"], unique=False)
        op.create_index(
            "ix_supplement_logs_user_cat_start",
            "supplement_logs",
            ["user_id", "category", "started_at"],
            unique=False,
        )


def downgrade() -> None:
    op.drop_table("supplement_logs")
