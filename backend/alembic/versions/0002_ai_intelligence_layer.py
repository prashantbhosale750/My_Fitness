"""add ai intelligence layer tables and user profile fields

Revision ID: 0002_ai_intelligence_layer
Revises: 0001_initial_schema
Create Date: 2026-12-08 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_ai_intelligence_layer"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    existing_tables = set(insp.get_table_names())
    user_cols = {c["name"] for c in insp.get_columns("users")}

    if "target_weight_kg" not in user_cols:
        op.add_column("users", sa.Column("target_weight_kg", sa.Float(), nullable=True))
    if "activity_level" not in user_cols:
        op.add_column(
            "users",
            sa.Column("activity_level", sa.String(length=30), nullable=False, server_default="moderate"),
        )
    if "dietary_preference" not in user_cols:
        op.add_column(
            "users",
            sa.Column("dietary_preference", sa.String(length=40), nullable=False, server_default="omnivore"),
        )
    if "fitness_goal" not in user_cols:
        op.add_column(
            "users",
            sa.Column("fitness_goal", sa.String(length=40), nullable=False, server_default="recomposition"),
        )
    if "ai_enabled" not in user_cols:
        op.add_column(
            "users",
            sa.Column("ai_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        )

    if "ai_reports" not in existing_tables:
        op.create_table(
            "ai_reports",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("report_type", sa.String(length=40), nullable=False),
            sa.Column("period_start", sa.Date(), nullable=False),
            sa.Column("period_end", sa.Date(), nullable=False),
            sa.Column("report_date", sa.Date(), nullable=False),
            sa.Column("input_hash", sa.String(length=64), nullable=False),
            sa.Column("metrics_json", sa.Text(), nullable=False),
            sa.Column("ai_json", sa.Text(), nullable=False),
            sa.Column("provider", sa.String(length=40), nullable=False, server_default="gemini"),
            sa.Column("model", sa.String(length=80), nullable=False, server_default="gemini-3.5-flash-lite"),
            sa.Column("used_fallback", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "report_type", "period_start", "period_end", name="uq_ai_reports_user_type_period"),
        )
        op.create_index("ix_ai_reports_id", "ai_reports", ["id"], unique=False)
        op.create_index("ix_ai_reports_user_id", "ai_reports", ["user_id"], unique=False)
        op.create_index("ix_ai_reports_report_type", "ai_reports", ["report_type"], unique=False)
        op.create_index("ix_ai_reports_report_date", "ai_reports", ["report_date"], unique=False)
        op.create_index("ix_ai_reports_user_type_date", "ai_reports", ["user_id", "report_type", "report_date"], unique=False)

    if "ai_chat_messages" not in existing_tables:
        op.create_table(
            "ai_chat_messages",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("role", sa.String(length=20), nullable=False),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("context_summary_json", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_ai_chat_messages_id", "ai_chat_messages", ["id"], unique=False)
        op.create_index("ix_ai_chat_messages_user_id", "ai_chat_messages", ["user_id"], unique=False)
        op.create_index("ix_ai_chat_user_created", "ai_chat_messages", ["user_id", "created_at"], unique=False)

    if "ai_usage_logs" not in existing_tables:
        op.create_table(
            "ai_usage_logs",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("date", sa.Date(), nullable=False),
            sa.Column("call_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id", "date", name="uq_ai_usage_user_date"),
        )
        op.create_index("ix_ai_usage_logs_id", "ai_usage_logs", ["id"], unique=False)
        op.create_index("ix_ai_usage_logs_user_id", "ai_usage_logs", ["user_id"], unique=False)
        op.create_index("ix_ai_usage_logs_date", "ai_usage_logs", ["date"], unique=False)


def downgrade() -> None:
    op.drop_table("ai_usage_logs")
    op.drop_table("ai_chat_messages")
    op.drop_table("ai_reports")
    op.drop_column("users", "ai_enabled")
    op.drop_column("users", "fitness_goal")
    op.drop_column("users", "dietary_preference")
    op.drop_column("users", "activity_level")
    op.drop_column("users", "target_weight_kg")
