from __future__ import annotations

import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional
from uuid import uuid4

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine, get_db, get_dialect_name
from .guards import (
    append_audit_log,
    compute_allowed_actions,
    enforce_official_lock,
    geo_check,
    push_notification,
)
from .models import (
    AgentTrace,
    AuditLog,
    Dispute,
    EvidenceUpload,
    Grievance,
    Notification,
    User,
    new_uuid,
    utc_now_iso,
)
from .pipeline import (
    run_escalation_pipeline,
    run_intake_pipeline,
    run_verification_pipeline,
)
from .schemas import (
    AcceptRequest,
    AdminDecisionRequest,
    ConfirmRequest,
    CreateUserRequest,
    LoginRequest,
    RegisterRequest,
    RejectRequest,
    UpdateUserRequest,
)
from .security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    seed_admin_from_env,
    serialize_user,
    verify_password,
)


def api_error_response(http_status: int, code: str, message: str, details: dict | None = None):
    return JSONResponse(
        status_code=http_status,
        content={"error": {"code": code, "message": message, "details": details or {}}},
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_admin_from_env(db)
    finally:
        db.close()
    yield


app = FastAPI(title="CIVIX AI / CivicResolve (GOV-01) API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def _http_exception_handler(_request: Request, exc: HTTPException):
    if isinstance(exc.detail, dict) and "error" in exc.detail:
        return JSONResponse(status_code=exc.status_code, content=exc.detail)
    return api_error_response(exc.status_code, f"HTTP_{exc.status_code}", str(exc.detail))


def _serialize_grievance(db: Session, g: Grievance) -> dict:
    open_dispute = (
        db.query(Dispute)
        .filter(Dispute.grievance_id == g.id, Dispute.status.in_(["OPEN", "UNDER_ADMIN_REVIEW"]))
        .count()
        > 0
    )
    ev_count = db.query(EvidenceUpload).filter(EvidenceUpload.grievance_id == g.id).count()
    dsp_count = db.query(Dispute).filter(Dispute.grievance_id == g.id).count()
    return {
        "id": g.id,
        "title": g.title,
        "description": g.description,
        "category": g.category,
        "status": g.status,
        "department": g.department,
        "dept_ack_status": g.dept_ack_status,
        "routing_matrix_key": g.routing_matrix_key,
        "latitude": g.latitude,
        "longitude": g.longitude,
        "gps_accuracy_m": g.gps_accuracy_m,
        "location_label": g.location_label,
        "road_segment_id": g.road_segment_id,
        "side_of_road": g.side_of_road,
        "gate_label": g.gate_label,
        "parent_grievance_id": g.parent_grievance_id,
        "priority": g.priority,
        "citizen_id": g.citizen_id,
        "citizen_name": g.citizen_name,
        "contact_email": g.contact_email,
        "contact_phone": g.contact_phone,
        "estimated_next_update": g.estimated_next_update,
        "due_at": g.due_at,
        "official_lock": g.official_lock,
        "needs_admin_review": g.needs_admin_review,
        "escalation_level": g.escalation_level,
        "citizen_confirmed": g.citizen_confirmed,
        "revision_count": g.revision_count,
        "confidence_score": g.confidence_score,
        "last_agent_name": g.last_agent_name,
        "current_conclusion": g.current_conclusion,
        "uncertainty_note": g.uncertainty_note,
        "official_decision_by": g.official_decision_by,
        "official_decision_role": g.official_decision_role,
        "official_decision_at": g.official_decision_at,
        "official_decision_note": g.official_decision_note,
        "has_open_dispute": open_dispute,
        "evidence_count": ev_count,
        "dispute_count": dsp_count,
        "created_at": g.created_at,
        "updated_at": g.updated_at,
    }


def _serialize_evidence(ev: EvidenceUpload) -> dict:
    return {
        "id": ev.id,
        "grievance_id": ev.grievance_id,
        "role": ev.role,
        "uploader_id": ev.uploader_id,
        "uploader_name": ev.uploader_name,
        "uploader_role": ev.uploader_role,
        "file_path": ev.file_path,
        "mime_type": ev.mime_type,
        "caption": ev.caption,
        "latitude": ev.latitude,
        "longitude": ev.longitude,
        "gps_accuracy_m": ev.gps_accuracy_m,
        "side_of_road": ev.side_of_road,
        "gate_label": ev.gate_label,
        "captured_at": ev.captured_at,
        "uploaded_at": ev.uploaded_at,
        "analysis_model_id": ev.analysis_model_id,
        "ai_analysis_json": ev.ai_analysis_json,
        "raw_reasoning_excerpt": ev.raw_reasoning_excerpt,
    }


def _serialize_dispute(d: Dispute) -> dict:
    return {
        "id": d.id,
        "grievance_id": d.grievance_id,
        "trigger_evidence_id": d.trigger_evidence_id,
        "related_grievance_id": d.related_grievance_id,
        "triggered_by_role": d.triggered_by_role,
        "escalated_by_agent": d.escalated_by_agent,
        "dispute_type": d.dispute_type,
        "status": d.status,
        "summary": d.summary,
        "geo_comparison_json": d.geo_comparison_json,
        "visual_comparison_json": d.visual_comparison_json,
        "previous_conclusion": d.previous_conclusion,
        "revised_conclusion": d.revised_conclusion,
        "uncertainty_statement": d.uncertainty_statement,
        "created_at": d.created_at,
        "resolved_at": d.resolved_at,
        "resolved_by_official": d.resolved_by_official,
        "official_rationale": d.official_rationale,
    }


def _serialize_trace(t: AgentTrace) -> dict:
    return {
        "id": t.id,
        "grievance_id": t.grievance_id,
        "run_id": t.run_id,
        "seq": t.seq,
        "phase": t.phase,
        "agent_name": t.agent_name,
        "model_id": t.model_id,
        "endpoint_type": t.endpoint_type,
        "key_alias": t.key_alias,
        "tool_calls": t.tool_calls_json or [],
        "confidence_score": t.confidence_score,
        "uncertainty_note": t.uncertainty_note,
        "fallback_used": t.fallback_used,
        "summary": t.summary,
        "payload": t.payload_json or {},
        "latency_ms": t.latency_ms,
        "retry_count": t.retry_count,
        "created_at": t.created_at,
    }


def _serialize_audit(l: AuditLog) -> dict:
    return {
        "id": l.id,
        "grievance_id": l.grievance_id,
        "actor_id": l.actor_id,
        "actor_role": l.actor_role,
        "action": l.action,
        "from_status": l.from_status,
        "to_status": l.to_status,
        "rationale": l.rationale,
        "metadata_json": l.metadata_json or {},
        "created_at": l.created_at,
    }


def _serialize_notification(n: Notification) -> dict:
    return {
        "id": n.id,
        "role": n.recipient_role,
        "title": n.title,
        "message": n.message,
        "type": n.type,
        "grievanceId": n.grievance_id,
        "createdAt": n.created_at,
        "read": n.read,
    }


def _build_detail(db: Session, grievance_id: str) -> dict:
    g = db.get(Grievance, grievance_id)
    if not g:
        raise HTTPException(status_code=404, detail={"error": {"code": "NOT_FOUND", "message": "Grievance not found.", "details": {}}})
    evidence = (
        db.query(EvidenceUpload)
        .filter(EvidenceUpload.grievance_id == g.id)
        .order_by(EvidenceUpload.uploaded_at.asc())
        .all()
    )
    disputes = (
        db.query(Dispute)
        .filter(Dispute.grievance_id == g.id)
        .order_by(Dispute.created_at.desc())
        .all()
    )
    traces = (
        db.query(AgentTrace)
        .filter(AgentTrace.grievance_id == g.id)
        .order_by(AgentTrace.created_at.asc(), AgentTrace.seq.asc())
        .all()
    )
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.grievance_id == g.id)
        .order_by(AuditLog.created_at.desc())
        .all()
    )
    has_open = any(d.status in ("OPEN", "UNDER_ADMIN_REVIEW") for d in disputes)
    return {
        "grievance": _serialize_grievance(db, g),
        "evidence_uploads": [_serialize_evidence(e) for e in evidence],
        "disputes": [_serialize_dispute(d) for d in disputes],
        "agent_traces": [_serialize_trace(t) for t in traces],
        "audit_logs": [_serialize_audit(l) for l in logs],
        "road_reference": None,
        "allowed_actions": compute_allowed_actions(g, has_open),
    }


async def _save_upload(upload: UploadFile) -> tuple[str, str]:
    suffix = Path(upload.filename or "upload.jpg").suffix.lower()
    if suffix not in {".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf", ".txt"}:
        suffix = ".jpg"
    filename = f"{uuid4()}{suffix}"
    dest = (settings.UPLOADS_DIR / filename).resolve()
    if settings.UPLOADS_DIR not in dest.parents:
        raise HTTPException(status_code=400, detail="Invalid upload path.")
    raw = await upload.read()
    dest.write_bytes(raw)
    mime = upload.content_type or mimetypes.guess_type(filename)[0] or "application/octet-stream"
    return str(dest), mime


# ---------------------------------------------------------------------------
# System & Health
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "database_dialect": get_dialect_name(),
        "nvidia_keys_configured": settings.key_readiness(),
        "models": settings.MODELS,
    }


# ---------------------------------------------------------------------------
# Auth Endpoints (Real scrypt + HMAC bearer tokens)
# ---------------------------------------------------------------------------
@app.post("/api/auth/login")
def auth_login(payload: LoginRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(or_(func.lower(User.username) == ident.lower(), func.lower(User.email) == ident.lower()))
        .first()
    )
    if not user or user.status != "ACTIVE" or not verify_password(payload.password, user.password_hash):
        return api_error_response(401, "INVALID_CREDENTIALS", "Invalid username/email or password.")
    user.last_login_at = utc_now_iso()
    db.commit()
    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@app.post("/api/auth/register", status_code=201)
def auth_register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    username = (payload.username or email.split("@")[0]).strip()
    existing = (
        db.query(User)
        .filter(or_(func.lower(User.email) == email, func.lower(User.username) == username.lower()))
        .first()
    )
    if existing:
        if existing.email and existing.email.lower() == email:
            return api_error_response(409, "EMAIL_EXISTS", "An account with this email already exists.")
        username = f"{username}-{uuid4().hex[:4]}"

    user = User(
        id=new_uuid(),
        username=username,
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="CITIZEN",
        ward=payload.ward,
        phone=payload.phone,
        status="ACTIVE",
        created_at=utc_now_iso(),
        last_login_at=utc_now_iso(),
    )
    db.add(user)
    db.commit()
    token = create_access_token(user)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@app.get("/api/auth/me")
def auth_me(user: User = Depends(get_current_user)):
    return {"user": serialize_user(user)}


# ---------------------------------------------------------------------------
# Notifications & User Management
# ---------------------------------------------------------------------------
@app.get("/api/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Notification).filter(
        or_(Notification.recipient_user_id == user.id, Notification.recipient_role == user.role)
    )
    rows = q.order_by(Notification.created_at.desc()).limit(60).all()
    return [_serialize_notification(n) for n in rows]


@app.post("/api/notifications/{notification_id}/read")
def read_notification(
    notification_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = db.get(Notification, notification_id)
    if not n:
        return api_error_response(404, "NOT_FOUND", "Notification not found.")
    if n.recipient_user_id and n.recipient_user_id != user.id and user.role != "ADMINISTRATOR":
        return api_error_response(403, "FORBIDDEN", "Not authorised.")
    n.read = True
    db.commit()
    return _serialize_notification(n)


@app.post("/api/notifications/read-all")
def read_all_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Notification).filter(
        or_(Notification.recipient_user_id == user.id, Notification.recipient_role == user.role),
        Notification.read == False,  # noqa: E712
    ).all()
    for n in rows:
        n.read = True
    db.commit()
    return {"updated": len(rows)}


@app.get("/api/users")
def list_users(
    _admin: User = Depends(require_roles(["ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    rows = db.query(User).order_by(User.created_at.desc()).all()
    return [serialize_user(u) for u in rows]


@app.post("/api/users", status_code=201)
def create_user(
    payload: CreateUserRequest,
    _admin: User = Depends(require_roles(["ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower() if payload.email else None
    dup = db.query(User).filter(func.lower(User.username) == payload.username.strip().lower()).first()
    if dup:
        return api_error_response(409, "USERNAME_EXISTS", "Username is already taken.")
    if email and db.query(User).filter(func.lower(User.email) == email).first():
        return api_error_response(409, "EMAIL_EXISTS", "Email is already registered.")
    user = User(
        id=new_uuid(),
        username=payload.username.strip(),
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        department=payload.department,
        ward=payload.ward,
        phone=payload.phone,
        status="ACTIVE",
        created_at=utc_now_iso(),
    )
    db.add(user)
    db.commit()
    return serialize_user(user)


@app.patch("/api/users/{user_id}")
def update_user(
    user_id: str,
    payload: UpdateUserRequest,
    _admin: User = Depends(require_roles(["ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if not user:
        return api_error_response(404, "NOT_FOUND", "User not found.")
    for field_name in ("full_name", "role", "department", "ward", "phone", "status"):
        val = getattr(payload, field_name)
        if val is not None:
            setattr(user, field_name, val)
    db.commit()
    return serialize_user(user)


# ---------------------------------------------------------------------------
# Shared Grievance & Global Telemetry Read Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/grievances")
def list_grievances(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    department: Optional[str] = None,
    dept_ack_status: Optional[str] = None,
    has_open_dispute: Optional[bool] = None,
    needs_admin_review: Optional[bool] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(Grievance)
    if status_filter:
        q = q.filter(Grievance.status == status_filter)
    if department:
        q = q.filter(Grievance.department == department)
    if dept_ack_status:
        q = q.filter(Grievance.dept_ack_status == dept_ack_status)
    if needs_admin_review is not None:
        q = q.filter(Grievance.needs_admin_review == needs_admin_review)
    if search and search.strip():
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Grievance.id.ilike(like),
                Grievance.title.ilike(like),
                Grievance.description.ilike(like),
                Grievance.location_label.ilike(like),
                Grievance.gate_label.ilike(like),
                Grievance.department.ilike(like),
            )
        )
    rows = q.order_by(Grievance.updated_at.desc()).all()
    serialized = [_serialize_grievance(db, g) for g in rows]
    if has_open_dispute is not None:
        serialized = [r for r in serialized if bool(r["has_open_dispute"]) == has_open_dispute]
    return serialized


@app.get("/api/grievances/{grievance_id}")
def get_grievance(grievance_id: str, db: Session = Depends(get_db)):
    return _build_detail(db, grievance_id)


@app.get("/api/grievances/{grievance_id}/traces")
def get_grievance_traces(
    grievance_id: str,
    run_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(AgentTrace).filter(AgentTrace.grievance_id == grievance_id)
    if run_id:
        q = q.filter(AgentTrace.run_id == run_id)
    rows = q.order_by(AgentTrace.created_at.asc(), AgentTrace.seq.asc()).all()
    return [_serialize_trace(t) for t in rows]


@app.get("/api/grievances/{grievance_id}/disputes")
def get_grievance_disputes(grievance_id: str, db: Session = Depends(get_db)):
    rows = (
        db.query(Dispute)
        .filter(Dispute.grievance_id == grievance_id)
        .order_by(Dispute.created_at.desc())
        .all()
    )
    return [_serialize_dispute(d) for d in rows]


@app.get("/api/grievances/{grievance_id}/audit-logs")
def get_grievance_audit_logs(grievance_id: str, db: Session = Depends(get_db)):
    rows = (
        db.query(AuditLog)
        .filter(AuditLog.grievance_id == grievance_id)
        .order_by(AuditLog.created_at.desc())
        .all()
    )
    return [_serialize_audit(l) for l in rows]


@app.get("/api/traces")
def list_all_traces(
    agent_name: Optional[str] = None,
    fallback_only: bool = False,
    _admin: User = Depends(require_roles(["ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    q = db.query(AgentTrace)
    if agent_name:
        q = q.filter(AgentTrace.agent_name == agent_name)
    if fallback_only:
        q = q.filter(AgentTrace.fallback_used == True)  # noqa: E712
    rows = q.order_by(AgentTrace.created_at.desc(), AgentTrace.seq.asc()).limit(250).all()
    return [_serialize_trace(t) for t in rows]


@app.get("/api/disputes")
def list_all_disputes(
    user: User = Depends(require_roles(["CITIZEN", "DEPARTMENT_OFFICIAL", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    q = db.query(Dispute)
    if user.role == "CITIZEN":
        my_ids = [r[0] for r in db.query(Grievance.id).filter(Grievance.citizen_id == user.id).all()]
        if not my_ids:
            return []
        q = q.filter(Dispute.grievance_id.in_(my_ids))
    rows = q.order_by(Dispute.created_at.desc()).limit(200).all()
    return [_serialize_dispute(d) for d in rows]


@app.get("/api/audit-logs")
def list_all_audit_logs(
    _admin: User = Depends(require_roles(["ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(300).all()
    return [_serialize_audit(l) for l in rows]


@app.get("/api/evidence/{evidence_id}/file")
def get_evidence_file(evidence_id: str, db: Session = Depends(get_db)):
    ev = db.get(EvidenceUpload, evidence_id)
    if not ev:
        return api_error_response(404, "NOT_FOUND", "Evidence record not found.")
    path = Path(ev.file_path).resolve()
    if settings.UPLOADS_DIR not in path.parents or not path.exists():
        return api_error_response(404, "FILE_NOT_FOUND", "Stored evidence file not found.")
    return FileResponse(path, media_type=ev.mime_type)


# ---------------------------------------------------------------------------
# Citizen Endpoints
# ---------------------------------------------------------------------------
@app.post("/api/citizen/grievances", status_code=201)
async def create_citizen_grievance(
    title: str = Form(...),
    description: str = Form(...),
    category: str = Form(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    gps_accuracy_m: Optional[float] = Form(default=None),
    location_label: Optional[str] = Form(default=None),
    road_segment_id: Optional[str] = Form(default=None),
    side_of_road: str = Form(default="UNCERTAIN"),
    gate_label: Optional[str] = Form(default=None),
    priority: str = Form(default="MEDIUM"),
    caption: Optional[str] = Form(default=None),
    contact_email: Optional[str] = Form(default=None),
    contact_phone: Optional[str] = Form(default=None),
    captured_at: Optional[str] = Form(default=None),
    photo: Optional[UploadFile] = File(default=None),
    supporting_document: Optional[UploadFile] = File(default=None),
    user: User = Depends(require_roles(["CITIZEN", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    now = utc_now_iso()
    g = Grievance(
        id=new_uuid(),
        title=title.strip(),
        description=description.strip(),
        category=category.strip(),
        status="OPEN",
        department="general_civic",
        dept_ack_status="PENDING_ACK",
        latitude=latitude,
        longitude=longitude,
        gps_accuracy_m=gps_accuracy_m,
        location_label=(location_label or "").strip() or f"{latitude:.6f}, {longitude:.6f}",
        road_segment_id=(road_segment_id or "").strip() or None,
        side_of_road=(side_of_road or "UNCERTAIN").upper(),
        gate_label=(gate_label or "").strip() or None,
        priority=(priority or "MEDIUM").upper(),
        citizen_id=user.id,
        citizen_name=user.full_name,
        contact_email=(contact_email or user.email or "").strip() or None,
        contact_phone=(contact_phone or user.phone or "").strip() or None,
        official_lock=True,
        needs_admin_review=False,
        created_at=now,
        updated_at=now,
    )
    db.add(g)
    db.flush()

    if photo and photo.filename:
        saved_path, mime = await _save_upload(photo)
        db.add(
            EvidenceUpload(
                id=new_uuid(),
                grievance_id=g.id,
                role="RESIDENT_INITIAL",
                uploader_id=user.id,
                uploader_name=user.full_name,
                uploader_role=user.role,
                file_path=saved_path,
                mime_type=mime,
                caption=(caption or "Resident live capture / initial photo").strip(),
                latitude=latitude,
                longitude=longitude,
                gps_accuracy_m=gps_accuracy_m,
                side_of_road=g.side_of_road,
                gate_label=g.gate_label,
                captured_at=captured_at or now,
                uploaded_at=now,
            )
        )
    if supporting_document and supporting_document.filename:
        saved_doc, doc_mime = await _save_upload(supporting_document)
        db.add(
            EvidenceUpload(
                id=new_uuid(),
                grievance_id=g.id,
                role="RESIDENT_INITIAL",
                uploader_id=user.id,
                uploader_name=user.full_name,
                uploader_role=user.role,
                file_path=saved_doc,
                mime_type=doc_mime,
                caption=f"Supporting document: {supporting_document.filename}",
                latitude=latitude,
                longitude=longitude,
                gps_accuracy_m=gps_accuracy_m,
                side_of_road=g.side_of_road,
                gate_label=g.gate_label,
                captured_at=now,
                uploaded_at=now,
            )
        )

    append_audit_log(
        db,
        g.id,
        user.id,
        user.role,
        "GRIEVANCE_SUBMITTED",
        None,
        "OPEN",
        rationale=f"Submitted with GPS {latitude:.6f}, {longitude:.6f}.",
        metadata={"gps_accuracy_m": gps_accuracy_m, "gate_label": g.gate_label},
    )
    db.commit()

    await run_intake_pipeline(db, g)
    return _build_detail(db, g.id)


@app.post("/api/citizen/grievances/{grievance_id}/confirm")
def citizen_confirm(
    grievance_id: str,
    payload: ConfirmRequest,
    user: User = Depends(require_roles(["CITIZEN", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")
    g.citizen_confirmed = True
    g.official_lock = True  # RED LINE: NEVER unlocks or closes!
    g.updated_at = utc_now_iso()
    append_audit_log(
        db,
        g.id,
        user.id,
        user.role,
        "CITIZEN_CONFIRMED",
        g.status,
        g.status,
        rationale=payload.note or "Citizen confirmed resolution; official_lock remains TRUE.",
        metadata={"official_lock": True},
    )
    push_notification(
        db,
        "ADMINISTRATOR",
        "Citizen Confirmed Resolution",
        f"{g.title} confirmed by citizen. Official sign-off still required to close.",
        ntype="info",
        grievance_id=g.id,
    )
    db.commit()
    return _build_detail(db, g.id)


@app.post("/api/citizen/grievances/{grievance_id}/dispute", status_code=201)
async def citizen_dispute(
    grievance_id: str,
    description: str = Form(...),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    gps_accuracy_m: Optional[float] = Form(default=None),
    side_of_road: str = Form(default="UNCERTAIN"),
    gate_label: Optional[str] = Form(default=None),
    photo: Optional[UploadFile] = File(default=None),
    user: User = Depends(require_roles(["CITIZEN", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")
    prev_status = g.status
    prev_conclusion = g.current_conclusion
    now = utc_now_iso()
    trigger_ev: EvidenceUpload | None = None

    if photo and photo.filename:
        saved_path, mime = await _save_upload(photo)
        trigger_ev = EvidenceUpload(
            id=new_uuid(),
            grievance_id=g.id,
            role="RESIDENT_DISPUTE",
            uploader_id=user.id,
            uploader_name=user.full_name,
            uploader_role=user.role,
            file_path=saved_path,
            mime_type=mime,
            caption=description.strip(),
            latitude=latitude if latitude is not None else g.latitude,
            longitude=longitude if longitude is not None else g.longitude,
            gps_accuracy_m=gps_accuracy_m,
            side_of_road=(side_of_road or "UNCERTAIN").upper(),
            gate_label=(gate_label or "").strip() or None,
            captured_at=now,
            uploaded_at=now,
        )
        db.add(trigger_ev)
        db.flush()

    geo_cmp = geo_check(
        g.latitude,
        g.longitude,
        g.side_of_road,
        g.gate_label,
        latitude if latitude is not None else g.latitude,
        longitude if longitude is not None else g.longitude,
        (side_of_road or "UNCERTAIN").upper(),
        gate_label,
        gps_accuracy_m,
    )
    dtype = "OPPOSITE_SIDE_UNRESOLVED" if geo_cmp["relation"] == "OPPOSITE_SIDE" else "PARTIAL_RESOLUTION"

    dispute = Dispute(
        id=new_uuid(),
        grievance_id=g.id,
        trigger_evidence_id=trigger_ev.id if trigger_ev else None,
        triggered_by_role=user.role,
        escalated_by_agent="escalation",
        dispute_type=dtype,
        status="UNDER_ADMIN_REVIEW",
        summary=description.strip(),
        geo_comparison_json=geo_cmp,
        visual_comparison_json=None,
        previous_conclusion=prev_conclusion,
        created_at=now,
    )
    db.add(dispute)

    g.status = "DISPUTED"
    g.official_lock = True
    g.needs_admin_review = True
    g.revision_count += 1
    g.updated_at = now

    append_audit_log(
        db,
        g.id,
        user.id,
        user.role,
        "CITIZEN_DISPUTE_FILED",
        prev_status,
        "DISPUTED",
        rationale=description.strip(),
        metadata={"dispute_id": dispute.id, "geo_relation": geo_cmp["relation"]},
    )
    db.commit()

    all_ev = (
        db.query(EvidenceUpload)
        .filter(EvidenceUpload.grievance_id == g.id)
        .order_by(EvidenceUpload.uploaded_at.asc())
        .all()
    )
    if trigger_ev:
        await run_verification_pipeline(db, g, all_ev, f"Dispute counter-evidence: {description}")
        dispute.visual_comparison_json = trigger_ev.ai_analysis_json
    await run_escalation_pipeline(db, g, description.strip(), dispute=dispute)
    return _build_detail(db, g.id)


# ---------------------------------------------------------------------------
# Department Official Endpoints
# ---------------------------------------------------------------------------
@app.post("/api/department/grievances/{grievance_id}/accept")
def dept_accept(
    grievance_id: str,
    payload: AcceptRequest,
    user: User = Depends(require_roles(["DEPARTMENT_OFFICIAL", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")
    prev = g.status
    g.dept_ack_status = "ACCEPTED"
    g.status = "IN_PROGRESS"
    g.updated_at = utc_now_iso()
    append_audit_log(db, g.id, user.id, user.role, "DEPT_ACCEPT", prev, "IN_PROGRESS", payload.note or "Accepted assignment.")
    push_notification(db, "CITIZEN", "Crew Accepted Grievance", f"{g.title} is now In Progress.", "info", g.id, g.citizen_id)
    db.commit()
    return _build_detail(db, g.id)


@app.post("/api/department/grievances/{grievance_id}/reject")
async def dept_reject(
    grievance_id: str,
    payload: RejectRequest,
    user: User = Depends(require_roles(["DEPARTMENT_OFFICIAL", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")
    prev = g.status
    now = utc_now_iso()
    g.dept_ack_status = "REJECTED"
    g.status = "ESCALATED"
    g.needs_admin_review = True
    g.official_lock = True
    g.updated_at = now
    dispute = Dispute(
        id=new_uuid(),
        grievance_id=g.id,
        triggered_by_role=user.role,
        escalated_by_agent="escalation",
        dispute_type="DEPT_REJECTION",
        status="OPEN",
        summary=payload.reason.strip(),
        previous_conclusion=g.current_conclusion,
        created_at=now,
    )
    db.add(dispute)
    append_audit_log(db, g.id, user.id, user.role, "DEPT_REJECTED", prev, "ESCALATED", payload.reason.strip())
    db.commit()
    await run_escalation_pipeline(db, g, f"Department rejected: {payload.reason.strip()}", dispute=dispute)
    return _build_detail(db, g.id)


@app.post("/api/department/grievances/{grievance_id}/progress")
async def dept_progress(
    grievance_id: str,
    note: str = Form(...),
    side_of_road: Optional[str] = Form(default=None),
    gate_label: Optional[str] = Form(default=None),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    photo: Optional[UploadFile] = File(default=None),
    user: User = Depends(require_roles(["DEPARTMENT_OFFICIAL", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")
    now = utc_now_iso()
    prev = g.status
    if g.status == "ASSIGNED":
        g.status = "IN_PROGRESS"
        g.dept_ack_status = "ACCEPTED"
    g.updated_at = now
    if photo and photo.filename:
        saved_path, mime = await _save_upload(photo)
        db.add(
            EvidenceUpload(
                id=new_uuid(),
                grievance_id=g.id,
                role="DEPT_PROGRESS",
                uploader_id=user.id,
                uploader_name=user.full_name,
                uploader_role=user.role,
                file_path=saved_path,
                mime_type=mime,
                caption=note.strip(),
                latitude=latitude if latitude is not None else g.latitude,
                longitude=longitude if longitude is not None else g.longitude,
                side_of_road=(side_of_road or g.side_of_road).upper(),
                gate_label=(gate_label or g.gate_label or "").strip() or None,
                captured_at=now,
                uploaded_at=now,
            )
        )
    append_audit_log(db, g.id, user.id, user.role, "DEPT_PROGRESS_UPDATE", prev, g.status, note.strip())
    db.commit()
    return _build_detail(db, g.id)


@app.post("/api/department/grievances/{grievance_id}/completion-evidence")
async def dept_completion_evidence(
    grievance_id: str,
    note: str = Form(...),
    side_of_road: str = Form(default="UNCERTAIN"),
    gate_label: Optional[str] = Form(default=None),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    photo: Optional[UploadFile] = File(default=None),
    user: User = Depends(require_roles(["DEPARTMENT_OFFICIAL", "ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")
    now = utc_now_iso()
    prev = g.status
    ev_obj: EvidenceUpload | None = None
    if photo and photo.filename:
        saved_path, mime = await _save_upload(photo)
        ev_obj = EvidenceUpload(
            id=new_uuid(),
            grievance_id=g.id,
            role="DEPT_COMPLETION",
            uploader_id=user.id,
            uploader_name=user.full_name,
            uploader_role=user.role,
            file_path=saved_path,
            mime_type=mime,
            caption=note.strip(),
            latitude=latitude if latitude is not None else g.latitude,
            longitude=longitude if longitude is not None else g.longitude,
            side_of_road=(side_of_road or g.side_of_road).upper(),
            gate_label=(gate_label or "").strip() or None,
            captured_at=now,
            uploaded_at=now,
        )
        db.add(ev_obj)

    # RED LINE: NEVER auto-CLOSED!
    g.status = "PENDING_VERIFICATION"
    g.official_lock = True
    g.needs_admin_review = True
    g.updated_at = now
    append_audit_log(
        db,
        g.id,
        user.id,
        user.role,
        "COMPLETION_EVIDENCE_UPLOADED",
        prev,
        "PENDING_VERIFICATION",
        note.strip(),
        metadata={"official_lock": True},
    )
    push_notification(
        db,
        "ADMINISTRATOR",
        "Completion Evidence Awaiting Approval",
        f"{g.title} moved to PENDING_VERIFICATION (official_lock remains TRUE).",
        "warning",
        g.id,
    )
    db.commit()

    all_ev = (
        db.query(EvidenceUpload)
        .filter(EvidenceUpload.grievance_id == g.id)
        .order_by(EvidenceUpload.uploaded_at.asc())
        .all()
    )
    await run_verification_pipeline(db, g, all_ev, note.strip())
    return _build_detail(db, g.id)


# ---------------------------------------------------------------------------
# Authorised Official / Administrator Endpoints
# ---------------------------------------------------------------------------
@app.post("/api/admin/grievances/{grievance_id}/decision")
def admin_decision(
    grievance_id: str,
    payload: AdminDecisionRequest,
    user: User = Depends(require_roles(["ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    if payload.actor_role != "ADMINISTRATOR" or not payload.rationale.strip():
        return api_error_response(403, "UNAUTHORIZED_OFFICIAL", "Valid ADMINISTRATOR actor and rationale required.")

    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")

    open_disputes = (
        db.query(Dispute)
        .filter(Dispute.grievance_id == g.id, Dispute.status.in_(["OPEN", "UNDER_ADMIN_REVIEW"]))
        .all()
    )
    allowed, err_code, err_msg = enforce_official_lock(
        user.role, payload.action, len(open_disputes) > 0, payload.override_dispute_warning
    )
    if not allowed:
        return api_error_response(409, err_code or "OFFICIAL_LOCK_ACTIVE", err_msg or "Blocked by official_lock.")

    now = utc_now_iso()
    prev = g.status
    actor_label = user.username

    if payload.action == "APPROVE_CLOSE":
        g.status = "CLOSED"
        g.official_lock = False
        g.needs_admin_review = False
        for d in open_disputes:
            d.status = "DISMISSED_BY_OFFICIAL"
            d.resolved_at = now
            d.resolved_by_official = actor_label
            d.official_rationale = payload.rationale.strip()
    elif payload.action == "REQUEST_MORE_EVIDENCE":
        g.status = "IN_PROGRESS"
        g.official_lock = True
        g.needs_admin_review = False
    elif payload.action == "MARK_PARTIAL":
        g.status = "PARTIALLY_RESOLVED"
        g.official_lock = True
        g.needs_admin_review = True
    elif payload.action == "REOPEN":
        g.status = "IN_PROGRESS"
        g.official_lock = True
        g.needs_admin_review = False
        for d in open_disputes:
            d.status = "UPHELD_REOPENED"
            d.resolved_at = now
            d.resolved_by_official = actor_label
            d.official_rationale = payload.rationale.strip()
    elif payload.action == "SPLIT_NEW_CASE":
        g.status = "PARTIALLY_RESOLVED"
        g.official_lock = True
        g.needs_admin_review = False
        split_ev = db.get(EvidenceUpload, payload.split_evidence_id) if payload.split_evidence_id else None
        child = Grievance(
            id=new_uuid(),
            title=f"[Split Scope] {g.title}"[:200],
            description=split_ev.caption if split_ev else payload.rationale.strip(),
            category=g.category,
            status="ASSIGNED",
            department=g.department,
            dept_ack_status="PENDING_ACK",
            latitude=split_ev.latitude if split_ev and split_ev.latitude is not None else g.latitude,
            longitude=split_ev.longitude if split_ev and split_ev.longitude is not None else g.longitude,
            location_label=g.location_label,
            side_of_road=split_ev.side_of_road if split_ev else "UNCERTAIN",
            gate_label=split_ev.gate_label if split_ev else "Split Scope",
            parent_grievance_id=g.id,
            priority=g.priority,
            citizen_id=g.citizen_id,
            citizen_name=g.citizen_name,
            official_lock=True,
            needs_admin_review=False,
            created_at=now,
            updated_at=now,
        )
        db.add(child)
        db.flush()
        for d in open_disputes:
            d.status = "UPHELD_SPLIT_SCOPE"
            d.related_grievance_id = child.id
            d.resolved_at = now
            d.resolved_by_official = actor_label
            d.official_rationale = payload.rationale.strip()
    elif payload.action == "REASSIGN_DEPT":
        if payload.target_department:
            g.department = payload.target_department
            g.dept_ack_status = "PENDING_ACK"
        g.status = "ASSIGNED"
        g.official_lock = True
        g.needs_admin_review = False
    elif payload.action == "DISMISS_DISPUTE":
        g.status = "PENDING_VERIFICATION"
        g.official_lock = True
        for d in open_disputes:
            d.status = "DISMISSED_BY_OFFICIAL"
            d.resolved_at = now
            d.resolved_by_official = actor_label
            d.official_rationale = payload.rationale.strip()

    g.official_decision_by = actor_label
    g.official_decision_role = "ADMINISTRATOR"
    g.official_decision_at = now
    g.official_decision_note = payload.rationale.strip()
    g.last_agent_name = "human:official"
    g.updated_at = now

    append_audit_log(
        db,
        g.id,
        actor_label,
        "ADMINISTRATOR",
        f"OFFICIAL_DECISION_{payload.action}",
        prev,
        g.status,
        payload.rationale.strip(),
        metadata={
            "target_department": payload.target_department,
            "split_evidence_id": payload.split_evidence_id,
            "override_dispute_warning": payload.override_dispute_warning,
        },
    )
    db.add(
        AgentTrace(
            id=new_uuid(),
            grievance_id=g.id,
            run_id=new_uuid(),
            seq=1,
            phase="DECISION",
            agent_name="human:official",
            model_id=None,
            endpoint_type="local_python",
            key_alias=f"official:{actor_label}",
            tool_calls_json=[
                {"tool": "official_lock", "args": {"action": payload.action}, "result": {"from": prev, "to": g.status, "official_lock": g.official_lock}}
            ],
            confidence_score=1.0,
            fallback_used=False,
            summary=f"Authorised Official {actor_label} executed {payload.action} -> {g.status}.",
            payload_json={"rationale": payload.rationale.strip()},
            latency_ms=1,
            retry_count=0,
            created_at=now,
        )
    )
    push_notification(
        db,
        "CITIZEN",
        f"Official Decision: {payload.action.replace('_', ' ')}",
        payload.rationale.strip(),
        "success" if g.status == "CLOSED" else "info",
        g.id,
        g.citizen_id,
    )
    db.commit()
    return _build_detail(db, g.id)


@app.post("/api/admin/grievances/{grievance_id}/analyze")
async def admin_analyze(
    grievance_id: str,
    _admin: User = Depends(require_roles(["ADMINISTRATOR"])),
    db: Session = Depends(get_db),
):
    g = db.get(Grievance, grievance_id)
    if not g:
        return api_error_response(404, "NOT_FOUND", "Grievance not found.")
    ev_list = db.query(EvidenceUpload).filter(EvidenceUpload.grievance_id == g.id).order_by(EvidenceUpload.uploaded_at.asc()).all()
    if ev_list:
        run_id = await run_verification_pipeline(db, g, ev_list, "Administrator re-analysis triggered.")
    else:
        run_id = await run_intake_pipeline(db, g)
    traces = (
        db.query(AgentTrace)
        .filter(AgentTrace.grievance_id == g.id, AgentTrace.run_id == run_id)
        .order_by(AgentTrace.seq.asc())
        .all()
    )
    return {"run_id": run_id, "traces": [_serialize_trace(t) for t in traces]}
