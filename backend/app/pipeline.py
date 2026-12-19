from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List

from sqlalchemy.orm import Session

from .guards import (
    DEPARTMENT_MATRIX,
    append_audit_log,
    cosine_similarity,
    department_router,
    duplicate_guard,
    geo_check,
    push_notification,
)
from .models import AgentTrace, Dispute, EvidenceUpload, Grievance, new_uuid, utc_now_iso
from .nim_client import nim_client


def _emit_trace(
    db: Session,
    grievance_id: str,
    run_id: str,
    seq: int,
    phase: str,
    agent_name: str,
    model_id: str | None,
    endpoint_type: str,
    key_alias: str,
    summary: str,
    tool_calls: list | None = None,
    confidence_score: float | None = None,
    uncertainty_note: str | None = None,
    fallback_used: bool = False,
    payload: dict | None = None,
    latency_ms: int | None = None,
    retry_count: int = 0,
) -> AgentTrace:
    tr = AgentTrace(
        id=new_uuid(),
        grievance_id=grievance_id,
        run_id=run_id,
        seq=seq,
        phase=phase,
        agent_name=agent_name,
        model_id=model_id,
        endpoint_type=endpoint_type,
        key_alias=key_alias,
        tool_calls_json=tool_calls or [],
        confidence_score=confidence_score,
        uncertainty_note=uncertainty_note,
        fallback_used=fallback_used,
        summary=summary,
        payload_json=payload or {},
        latency_ms=latency_ms,
        retry_count=retry_count,
        created_at=utc_now_iso(),
    )
    db.add(tr)
    return tr


def _safe_read_image(upload: EvidenceUpload) -> tuple[str, bytes, str] | None:
    try:
        p = Path(upload.file_path)
        if p.exists() and p.is_file() and upload.mime_type.startswith("image/"):
            return (upload.role, p.read_bytes(), upload.mime_type)
    except Exception:
        pass
    return None


async def run_intake_pipeline(db: Session, grievance: Grievance) -> str:
    """Runs Safety (optional) -> Intake -> Investigation -> Routing -> Coordination."""
    run_id = new_uuid()
    seq = 0
    missing_fields: List[str] = []
    if not grievance.gate_label:
        missing_fields.append("gate_label")
    if grievance.side_of_road == "UNCERTAIN":
        missing_fields.append("side_of_road")

    # 0. Optional Safety Guardrail
    seq += 1
    safety_res = await nim_client.safety_check(f"{grievance.title}\n{grievance.description}")
    _emit_trace(
        db,
        grievance.id,
        run_id,
        seq,
        "TOOL_RESULT",
        "safety",
        safety_res.model_id,
        safety_res.endpoint_type,
        safety_res.key_alias,
        "Safety check skipped (key unset)."
        if (safety_res.data or {}).get("skipped")
        else f"Safety screen completed (safe={(safety_res.data or {}).get('safe', True)}).",
        fallback_used=safety_res.fallback_used,
        payload=safety_res.data or {},
        latency_ms=safety_res.latency_ms,
        retry_count=safety_res.retry_count,
    )

    # 1. Intake Agent (non-blocking even if gate_label omitted)
    seq += 1
    intake_res = await nim_client.chat_json(
        "intake",
        "You are CIVIX AI Intake Agent. Return ONLY JSON: "
        "{\"summary\": str, \"severity\": \"LOW\"|\"MEDIUM\"|\"HIGH\"|\"CRITICAL\", "
        "\"asset_hint\": str, \"landmark_clues\": str, \"uncertainty_note\": str}",
        f"Title: {grievance.title}\nDescription: {grievance.description}\nCategory: {grievance.category}\n"
        f"Lat/Lng: {grievance.latitude}, {grievance.longitude} (acc ±{grievance.gps_accuracy_m}m)\n"
        f"Side: {grievance.side_of_road}, Gate: {grievance.gate_label or 'OMITTED'}",
    )
    intake_data = intake_res.data if isinstance(intake_res.data, dict) else {}
    intake_summary = intake_data.get("summary") or f"Structured {grievance.category} grievance recorded."
    intake_uncertainty = intake_data.get("uncertainty_note") or (
        f"Non-critical field(s) omitted: {', '.join(missing_fields)}; proceeding safely."
        if missing_fields
        else None
    )
    _emit_trace(
        db,
        grievance.id,
        run_id,
        seq,
        "PLAN",
        "intake",
        intake_res.model_id,
        intake_res.endpoint_type,
        intake_res.key_alias,
        intake_summary,
        confidence_score=0.88 if intake_res.ok else 0.65,
        uncertainty_note=intake_uncertainty if intake_res.ok else f"Intake fallback note: {intake_res.error}",
        fallback_used=intake_res.fallback_used,
        payload={"intake": intake_data, "missing_fields": missing_fields},
        latency_ms=intake_res.latency_ms,
        retry_count=intake_res.retry_count,
    )

    # 2. Investigation Agent (embed-1b + rerank-1b w/ cosine fallback + hard geo_check)
    query_text = f"{grievance.title}. {grievance.description}. {grievance.location_label or ''}"
    embed_res = await nim_client.embed_text(query_text, input_type="passage")
    query_vec = embed_res.data if embed_res.ok and isinstance(embed_res.data, list) else None
    if query_vec:
        grievance.embedding_json = query_vec

    others = (
        db.query(Grievance)
        .filter(Grievance.id != grievance.id)
        .order_by(Grievance.created_at.desc())
        .limit(12)
        .all()
    )
    best_sim = 0.0
    best_geo = {"distance_m": None, "relation": "NONE", "merge_allowed": False, "reason": "No prior nearby cases."}
    nearest_id: str | None = None
    fallback_used_inv = embed_res.fallback_used
    inv_endpoint = embed_res.endpoint_type

    if others:
        rerank_res = await nim_client.rerank(
            query_text, [f"{o.title}. {o.description}" for o in others]
        )
        if not rerank_res.ok:
            fallback_used_inv = True
            inv_endpoint = "local_cosine_fallback"

        for other in others:
            sim = cosine_similarity(query_vec, other.embedding_json) if query_vec and other.embedding_json else 0.0
            geo = geo_check(
                grievance.latitude,
                grievance.longitude,
                grievance.side_of_road,
                grievance.gate_label,
                other.latitude,
                other.longitude,
                other.side_of_road,
                other.gate_label,
                grievance.gps_accuracy_m,
            )
            if geo["distance_m"] is not None and (best_geo["distance_m"] is None or geo["distance_m"] < best_geo["distance_m"]):
                best_geo = geo
                best_sim = sim
                nearest_id = other.id

    dup_verdict = duplicate_guard(best_sim, best_geo) if nearest_id else {"verdict": "NO_MERGE", "merge_allowed": False, "distance_m": None, "geo_relation": "NONE", "semantic_similarity": 0.0}
    seq += 1
    _emit_trace(
        db,
        grievance.id,
        run_id,
        seq,
        "TOOL_RESULT",
        "investigation",
        embed_res.model_id,
        inv_endpoint,
        embed_res.key_alias,
        f"Dedup check verdict: {dup_verdict['verdict']} (nearest={nearest_id or 'none'}, relation={dup_verdict['geo_relation']}, sim={dup_verdict['semantic_similarity']}).",
        tool_calls=[
            {"tool": "geo_check", "args": {"nearest_id": nearest_id}, "result": best_geo},
            {"tool": "duplicate_guard", "args": {"similarity": best_sim}, "result": dup_verdict},
        ],
        confidence_score=0.9 if embed_res.ok else 0.6,
        uncertainty_note=(
            "Hosted reranker unavailable; used local cosine similarity fallback. Hard geo_check governs merge safety."
            if inv_endpoint == "local_cosine_fallback"
            else embed_res.error
        ),
        fallback_used=fallback_used_inv,
        payload={"dup_verdict": dup_verdict, "geo": best_geo},
        latency_ms=embed_res.latency_ms,
        retry_count=embed_res.retry_count,
    )

    # 3. Routing & Gating Agent (Decision 8B w/ Lightning fallback + deterministic department_router)
    dept_options = sorted(set(DEPARTMENT_MATRIX.values()))
    route_state = {
        "category": grievance.category,
        "geo_relation": best_geo.get("relation"),
        "distance_m": best_geo.get("distance_m"),
        "missing_fields": missing_fields,
        "open_disputes": 0,
    }
    decision_res = await nim_client.decision_gate(route_state, dept_options)
    ai_choice = None
    conf_score = 0.85
    if isinstance(decision_res.data, dict):
        ai_choice = decision_res.data.get("department_route")
        if isinstance(decision_res.data.get("answers"), dict):
            ai_choice = decision_res.data["answers"].get("department_route", ai_choice)
        raw_conf = decision_res.data.get("resolution_confidence")
        if isinstance(raw_conf, (int, float)):
            conf_score = max(0.0, min(1.0, float(raw_conf)))

    dept, matrix_key = department_router(grievance.category, ai_choice if isinstance(ai_choice, str) else None)
    prev_status = grievance.status
    grievance.department = dept
    grievance.routing_matrix_key = matrix_key
    grievance.status = "ASSIGNED"
    grievance.dept_ack_status = "PENDING_ACK"
    grievance.confidence_score = round(conf_score, 3)
    grievance.official_lock = True
    grievance.estimated_next_update = (datetime.now(timezone.utc) + timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M:%SZ")
    grievance.due_at = (datetime.now(timezone.utc) + timedelta(hours=48)).strftime("%Y-%m-%dT%H:%M:%SZ")

    seq += 1
    _emit_trace(
        db,
        grievance.id,
        run_id,
        seq,
        "DECISION",
        "routing",
        decision_res.model_id,
        decision_res.endpoint_type,
        decision_res.key_alias,
        f"Routed via department_router -> {dept} (key={matrix_key}).",
        tool_calls=[
            {"tool": "department_router", "args": {"category": grievance.category, "ai_choice": ai_choice}, "result": {"department": dept, "routing_matrix_key": matrix_key}},
        ],
        confidence_score=conf_score,
        uncertainty_note=decision_res.error if decision_res.fallback_used else None,
        fallback_used=decision_res.fallback_used,
        payload={"decision_raw": decision_res.data, "department": dept},
        latency_ms=decision_res.latency_ms,
        retry_count=decision_res.retry_count,
    )

    # 4. Coordination Agent
    coord_res = await nim_client.chat_json(
        "coordination",
        "Return ONLY JSON: {\"handoff_brief\": str, \"citizen_update\": str}",
        f"Case {grievance.id} assigned to {dept}. Title: {grievance.title}. Missing: {missing_fields}. "
        f"Geo relation: {best_geo.get('relation')}. Write concise handoff and citizen estimate notice.",
        max_tokens=300,
    )
    coord_data = coord_res.data if isinstance(coord_res.data, dict) else {}
    handoff = coord_data.get("handoff_brief") or coord_data.get("summary") or f"Assigned to {dept} for field inspection."
    grievance.current_conclusion = f"{intake_summary} {handoff}".strip()
    grievance.uncertainty_note = intake_uncertainty or (
        "Hosted rerank fell back to local cosine similarity." if inv_endpoint == "local_cosine_fallback" else None
    )
    grievance.last_agent_name = "coordination"
    grievance.updated_at = utc_now_iso()

    seq += 1
    _emit_trace(
        db,
        grievance.id,
        run_id,
        seq,
        "DECISION",
        "coordination",
        coord_res.model_id,
        coord_res.endpoint_type,
        coord_res.key_alias,
        handoff,
        confidence_score=0.9 if coord_res.ok else 0.7,
        uncertainty_note=coord_res.error if coord_res.fallback_used else None,
        fallback_used=coord_res.fallback_used,
        payload=coord_data,
        latency_ms=coord_res.latency_ms,
        retry_count=coord_res.retry_count,
    )

    append_audit_log(
        db,
        grievance.id,
        "system:router",
        "SYSTEM_GUARD",
        "DEPARTMENT_ASSIGNED",
        prev_status,
        "ASSIGNED",
        rationale=f"Assigned to {dept} ({matrix_key}); duplicate guard={dup_verdict['verdict']}.",
        metadata={"run_id": run_id, "missing_fields": missing_fields},
    )
    push_notification(
        db,
        "DEPARTMENT_OFFICIAL",
        "New Grievance Assigned",
        f"{grievance.title} routed to {dept.replace('_', ' ')}.",
        ntype="info",
        grievance_id=grievance.id,
    )
    push_notification(
        db,
        "CITIZEN",
        "Grievance Intake Complete",
        f"Your complaint was routed to {dept.replace('_', ' ')}.",
        ntype="success",
        grievance_id=grievance.id,
        recipient_user_id=grievance.citizen_id,
    )
    db.commit()
    return run_id


async def run_verification_pipeline(
    db: Session,
    grievance: Grievance,
    evidence_items: List[EvidenceUpload],
    context_note: str,
) -> str:
    """Runs Omni 30B Vision -> Decision 8B + Python official_lock (NEVER auto-CLOSED)."""
    run_id = new_uuid()
    images = []
    for ev in evidence_items:
        loaded = _safe_read_image(ev)
        if loaded:
            images.append(loaded)

    vision_res = await nim_client.verify_vision(
        f"Compare civic grievance photos for: {grievance.title}. "
        f"Location side={grievance.side_of_road}, gate={grievance.gate_label or 'unknown'}. "
        f"Context: {context_note}. Check if issue is genuinely resolved across the full scene, or partial/opposite-side.",
        images,
    )
    vdata = vision_res.data if isinstance(vision_res.data, dict) else {}
    latest_ev = evidence_items[-1] if evidence_items else None
    if latest_ev:
        latest_ev.analysis_model_id = vision_res.model_id
        latest_ev.ai_analysis_json = vdata
        latest_ev.raw_reasoning_excerpt = vision_res.raw_excerpt

    conf = float(vdata.get("confidence_score", 0.5)) if isinstance(vdata.get("confidence_score"), (int, float)) else 0.5
    verdict = str(vdata.get("verdict", "UNCERTAIN"))
    uncertainty = vdata.get("uncertainty_note") or vision_res.error

    grievance.official_lock = True  # RED LINE: NEVER unlock/close!
    grievance.needs_admin_review = True
    grievance.confidence_score = round(conf, 3)
    grievance.last_agent_name = "verification"
    grievance.uncertainty_note = uncertainty
    grievance.current_conclusion = (
        f"Verification verdict: {verdict} (confidence {round(conf * 100)}%). "
        "official_lock remains TRUE pending explicit Authorised Official sign-off."
    )
    grievance.updated_at = utc_now_iso()

    _emit_trace(
        db,
        grievance.id,
        run_id,
        1,
        "TOOL_RESULT",
        "verification",
        vision_res.model_id,
        vision_res.endpoint_type,
        vision_res.key_alias,
        f"Vision check verdict={verdict}; official_lock kept TRUE (never auto-CLOSED).",
        tool_calls=[
            {"tool": "official_lock", "args": {"attempted_close": False}, "result": {"official_lock": True, "status": grievance.status}},
        ],
        confidence_score=conf,
        uncertainty_note=uncertainty,
        fallback_used=vision_res.fallback_used,
        payload=vdata,
        latency_ms=vision_res.latency_ms,
        retry_count=vision_res.retry_count,
    )
    db.commit()
    return run_id


async def run_escalation_pipeline(
    db: Session,
    grievance: Grievance,
    trigger_summary: str,
    dispute: Dispute | None = None,
) -> str:
    """Runs Escalation Agent -> Administrator Review (needs_admin_review=True, official_lock=True)."""
    run_id = new_uuid()
    esc_res = await nim_client.chat_json(
        "escalation",
        "Return ONLY JSON: {\"admin_brief\": str, \"recommended_action\": str, \"uncertainty_note\": str}",
        f"Case {grievance.id}: {grievance.title}\nTrigger: {trigger_summary}\n"
        f"Current status: {grievance.status}, side={grievance.side_of_road}, gate={grievance.gate_label or 'omitted'}.",
        max_tokens=260,
    )
    edata = esc_res.data if isinstance(esc_res.data, dict) else {}
    brief = edata.get("admin_brief") or edata.get("summary") or f"Escalated to Administrator Review: {trigger_summary}"

    grievance.needs_admin_review = True
    grievance.official_lock = True
    grievance.escalation_level = max(grievance.escalation_level + 1, 1)
    grievance.last_agent_name = "escalation"
    grievance.current_conclusion = brief
    if edata.get("uncertainty_note"):
        grievance.uncertainty_note = str(edata["uncertainty_note"])
    grievance.updated_at = utc_now_iso()

    if dispute:
        dispute.revised_conclusion = brief
        dispute.uncertainty_statement = grievance.uncertainty_note

    _emit_trace(
        db,
        grievance.id,
        run_id,
        1,
        "DECISION",
        "escalation",
        esc_res.model_id,
        esc_res.endpoint_type,
        esc_res.key_alias,
        brief,
        confidence_score=0.72 if esc_res.ok else 0.6,
        uncertainty_note=esc_res.error if esc_res.fallback_used else grievance.uncertainty_note,
        fallback_used=esc_res.fallback_used,
        payload=edata,
        latency_ms=esc_res.latency_ms,
        retry_count=esc_res.retry_count,
    )
    push_notification(
        db,
        "ADMINISTRATOR",
        "Escalation Requires Review",
        f"{grievance.title}: {trigger_summary[:140]}",
        ntype="alert",
        grievance_id=grievance.id,
    )
    db.commit()
    return run_id
