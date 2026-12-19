from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


def new_uuid() -> str:
    return str(uuid4())


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    email: Mapped[str | None] = mapped_column(String(160), unique=True, index=True, nullable=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), index=True, nullable=False, default="CITIZEN")
    department: Mapped[str | None] = mapped_column(String(60), nullable=True)
    ward: Mapped[str | None] = mapped_column(String(80), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    state: Mapped[str | None] = mapped_column(String(80), nullable=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    municipal_authority: Mapped[str | None] = mapped_column(String(160), nullable=True)
    ward_number: Mapped[str | None] = mapped_column(String(40), nullable=True)
    ward_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    residential_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    pin_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    firebase_uid: Mapped[str | None] = mapped_column(String(128), unique=True, index=True, nullable=True)
    auth_provider: Mapped[str | None] = mapped_column(String(32), nullable=True, default="local")
    email_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")
    created_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)
    last_login_at: Mapped[str | None] = mapped_column(String(30), nullable=True)


class Grievance(Base):
    __tablename__ = "grievances"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(40), index=True, nullable=False, default="OPEN")
    department: Mapped[str] = mapped_column(String(60), index=True, nullable=False, default="general_civic")
    dept_ack_status: Mapped[str] = mapped_column(String(20), nullable=False, default="PENDING_ACK")
    routing_matrix_key: Mapped[str | None] = mapped_column(String(80), nullable=True)

    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    gps_accuracy_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_label: Mapped[str | None] = mapped_column(String(255), nullable=True)
    road_segment_id: Mapped[str | None] = mapped_column(String(80), index=True, nullable=True)
    side_of_road: Mapped[str] = mapped_column(String(20), nullable=False, default="UNCERTAIN")
    gate_label: Mapped[str | None] = mapped_column(String(80), nullable=True)

    parent_grievance_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("grievances.id"), nullable=True
    )
    embedding_json: Mapped[list | None] = mapped_column(JSON, nullable=True)

    priority: Mapped[str] = mapped_column(String(20), nullable=False, default="MEDIUM")
    citizen_id: Mapped[str | None] = mapped_column(String(80), index=True, nullable=True)
    citizen_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    contact_email: Mapped[str | None] = mapped_column(String(160), nullable=True)
    contact_phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    estimated_next_update: Mapped[str | None] = mapped_column(String(30), nullable=True)
    due_at: Mapped[str | None] = mapped_column(String(30), nullable=True)

    official_lock: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    needs_admin_review: Mapped[bool] = mapped_column(Boolean, index=True, nullable=False, default=False)
    escalation_level: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    citizen_confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    revision_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    last_agent_name: Mapped[str | None] = mapped_column(String(40), nullable=True)
    current_conclusion: Mapped[str | None] = mapped_column(Text, nullable=True)
    uncertainty_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    official_decision_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    official_decision_role: Mapped[str | None] = mapped_column(String(32), nullable=True)
    official_decision_at: Mapped[str | None] = mapped_column(String(30), nullable=True)
    official_decision_note: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)
    updated_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)


class EvidenceUpload(Base):
    __tablename__ = "evidence_uploads"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    grievance_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("grievances.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(32), nullable=False)
    uploader_id: Mapped[str] = mapped_column(String(80), nullable=False)
    uploader_name: Mapped[str] = mapped_column(String(120), nullable=False)
    uploader_role: Mapped[str] = mapped_column(String(32), nullable=False)
    file_path: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    mime_type: Mapped[str] = mapped_column(String(80), nullable=False)
    media_type: Mapped[str | None] = mapped_column(String(128), nullable=True)
    caption: Mapped[str] = mapped_column(Text, nullable=False, default="")
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    gps_accuracy_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    side_of_road: Mapped[str] = mapped_column(String(20), nullable=False, default="UNCERTAIN")
    gate_label: Mapped[str | None] = mapped_column(String(80), nullable=True)
    captured_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)
    uploaded_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)
    analysis_model_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    ai_analysis_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    raw_reasoning_excerpt: Mapped[str | None] = mapped_column(Text, nullable=True)


class Dispute(Base):
    __tablename__ = "disputes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    grievance_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("grievances.id", ondelete="CASCADE"), index=True, nullable=False
    )
    trigger_evidence_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("evidence_uploads.id"), nullable=True
    )
    related_grievance_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("grievances.id"), nullable=True
    )
    triggered_by_role: Mapped[str] = mapped_column(String(32), nullable=False)
    escalated_by_agent: Mapped[str] = mapped_column(String(40), nullable=False)
    dispute_type: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(32), index=True, nullable=False, default="OPEN")
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    geo_comparison_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    visual_comparison_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    previous_conclusion: Mapped[str | None] = mapped_column(Text, nullable=True)
    revised_conclusion: Mapped[str | None] = mapped_column(Text, nullable=True)
    uncertainty_statement: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)
    resolved_at: Mapped[str | None] = mapped_column(String(30), nullable=True)
    resolved_by_official: Mapped[str | None] = mapped_column(String(120), nullable=True)
    official_rationale: Mapped[str | None] = mapped_column(Text, nullable=True)


class AgentTrace(Base):
    __tablename__ = "agent_traces"
    __table_args__ = (UniqueConstraint("run_id", "seq", name="uq_trace_run_seq"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    grievance_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("grievances.id", ondelete="CASCADE"), index=True, nullable=False
    )
    run_id: Mapped[str] = mapped_column(String(36), index=True, nullable=False)
    seq: Mapped[int] = mapped_column(Integer, nullable=False)
    phase: Mapped[str] = mapped_column(String(20), nullable=False)
    agent_name: Mapped[str] = mapped_column(String(40), nullable=False)
    model_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    endpoint_type: Mapped[str] = mapped_column(String(40), nullable=False)
    key_alias: Mapped[str] = mapped_column(String(60), nullable=False)
    tool_calls_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    uncertainty_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    fallback_used: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    latency_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    grievance_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("grievances.id", ondelete="CASCADE"), index=True, nullable=False
    )
    actor_id: Mapped[str] = mapped_column(String(80), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), nullable=False)
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    from_status: Mapped[str | None] = mapped_column(String(40), nullable=True)
    to_status: Mapped[str | None] = mapped_column(String(40), nullable=True)
    rationale: Mapped[str | None] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    recipient_role: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    recipient_user_id: Mapped[str | None] = mapped_column(String(36), index=True, nullable=True)
    grievance_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("grievances.id", ondelete="CASCADE"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False, default="info")
    read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[str] = mapped_column(String(30), nullable=False, default=utc_now_iso)
