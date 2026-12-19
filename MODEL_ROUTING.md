# CivicResolve (GOV-01) — Multi-API Model Router & Key Pool

Authoritative runtime routing specification for CivicResolve's **6-agent NVIDIA NIM architecture** (plus optional Round 3 safety guardrail). All runtime AI calls use NVIDIA NIM exclusively.

## 1. Architecture Flow

```mermaid
flowchart LR
    C[Citizen / Dept / Admin] --> S["Optional Safety Guardrail<br/>nemoguard-jailbreak-detect<br/>(NVIDIA_API_KEY_SAFETY)"]
    S --> A1["1. Intake Agent<br/>nemotron-3.5-lightning-30b-a3b<br/>/v1/chat/completions"]
    A1 --> A2["2. Investigation Agent<br/>embed-1b + rerank-1b<br/>(cosine fallback)<br/>+ Python geo_check"]
    A2 --> A3["3. Routing & Gating Agent<br/>nemotron-3.5-decision-8b<br/>/v1/systemone<br/>(Lightning fallback)"]
    A3 --> A4["4. Coordination Agent<br/>nemotron-3.5-lightning-30b-a3b<br/>/v1/chat/completions"]
    A4 --> A5["5. Verification Agent<br/>nemotron-3-nano-omni-30b-a3b-reasoning<br/>(base64 vision + defensive JSON)<br/>-> Decision 8B + Python checks"]
    A5 --> A6["6. Escalation Agent<br/>nemotron-3.5-lightning-30b-a3b<br/>+ Python rules"]
    A6 --> H["Authorised Official Approval<br/>(Hard Python official_lock)"]
```

## 2. Routing Matrix

| Agent / Role | Model ID | Endpoint | Endpoint Type | Primary Env Key | Mandatory Fallback |
|---|---|---|---|---|---|
| **Intake Agent** | `nvidia/nemotron-3.5-lightning-30b-a3b` | `POST https://integrate.api.nvidia.com/v1/chat/completions` | `chat_completions` | `NVIDIA_API_KEY_INTAKE` | Key pool -> `NVIDIA_API_KEY` |
| **Investigation (Embeddings)** | `nvidia/nemotron-3.5-embed-1b` | `POST https://integrate.api.nvidia.com/v1/embeddings` | `embeddings` | `NVIDIA_API_KEY_RETRIEVAL` | Key pool -> `NVIDIA_API_KEY` |
| **Investigation (Reranker)** | `nvidia/nemotron-3.5-rerank-1b` | `POST https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking` | `reranking` | `NVIDIA_API_KEY_RETRIEVAL` | **Local cosine similarity** on `403`/`404`/timeout |
| **Routing & Gating Agent** | `nvidia/nemotron-3.5-decision-8b` | `POST https://integrate.api.nvidia.com/v1/systemone` | `systemone` | `NVIDIA_API_KEY_ROUTING` | **`nvidia/nemotron-3.5-lightning-30b-a3b`** on error |
| **Coordination Agent** | `nvidia/nemotron-3.5-lightning-30b-a3b` | `POST https://integrate.api.nvidia.com/v1/chat/completions` | `chat_completions` | `NVIDIA_API_KEY_INTAKE` | Key pool -> `NVIDIA_API_KEY` |
| **Verification Agent (Vision)** | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | `POST https://integrate.api.nvidia.com/v1/chat/completions` | `vision_chat` | `NVIDIA_API_KEY_VISION` | Defensive JSON retry; else mark uncertain & escalate |
| **Escalation Agent** | `nvidia/nemotron-3.5-lightning-30b-a3b` + Python rules | `POST https://integrate.api.nvidia.com/v1/chat/completions` | `chat_completions` | `NVIDIA_API_KEY_INTAKE` | Deterministic Python escalation rules |
| **Safety Guardrail (Optional R3)** | `nvidia/nemoguard-jailbreak-detect` | `POST https://integrate.api.nvidia.com/v1/chat/completions` | `safety_guard` | `NVIDIA_API_KEY_SAFETY` | Bypass cleanly only if key unset (log `skipped`) |

## 3. Per-Agent Implementation Contracts

### Intake & Coordination Agent (`NVIDIA_API_KEY_INTAKE`)
- Model: `nvidia/nemotron-3.5-lightning-30b-a3b` via OpenAI-SDK-compatible `POST https://integrate.api.nvidia.com/v1/chat/completions`.
- Supports structured JSON output and tool calling.
- **Intake & Priority Ranking:** Extracts category, asset hints, severity (`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`), short `priority_reasoning`, landmarks, road-side clues, and missing non-critical fields (never over-blocking safe routing when e.g. `gate_label` is omitted).
- **Coordination & Action Plan:** Generates department handoff briefs, SLA target (`sla_hours`), interactive Officer `resolution_checklist`, plain-language citizen acknowledgment/next-step updates (`POST /api/grievances/{id}/draft-update`), and missing-evidence requests without overriding server-side state transitions.

### Investigation Agent — Semantic + Spatial Deduplication (`NVIDIA_API_KEY_RETRIEVAL`)
1. **Embeddings:** `nvidia/nemotron-3.5-embed-1b` via `POST https://integrate.api.nvidia.com/v1/embeddings`:
   - Pass `input_type="passage"` when embedding stored grievance records.
   - Pass incoming grievance text (`input_type="query"`).
2. **Reranker:** `nvidia/nemotron-3.5-rerank-1b` via `POST https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking`.
   - **Mandatory Automatic Fallback:** If the hosted rerank endpoint returns HTTP `403`, `404`, timeout, or connection error, immediately compute **local cosine similarity** over the `embed-1b` vectors and log `endpoint_type="local_cosine_fallback"`, `fallback_used=true` in `agent_traces`.
3. **Hard Symbolic Guard (Non-Negotiable):** Deterministic Python Haversine distance + road-centerline signed-offset / landmark check (`geo_check`) **ALWAYS overrides semantic similarity**. Two reports on opposite sides of a school road (e.g., North Gate vs. South Gate) or conflicting landmarks **MUST NEVER** be blindly merged regardless of embedding or rerank score.

### Routing & Gating Agent (`NVIDIA_API_KEY_ROUTING`)
- Model: `nvidia/nemotron-3.5-decision-8b` via `POST https://integrate.api.nvidia.com/v1/systemone`.
- Payload shape (NVIDIA Decision API):
  ```json
  {
    "model": "nvidia/nemotron-3.5-decision-8b",
    "state": {
      "category": "drainage_waterlogging",
      "geo_relation": "OPPOSITE_SIDE",
      "distance_m": 31.4,
      "vision_verdict": "active_standing_water_different_gate",
      "open_disputes": 0
    },
    "questions": [
      {
        "id": "department_route",
        "type": "choice",
        "prompt": "Which municipal department owns this issue?",
        "options": ["stormwater_drainage", "roads_pwd", "sanitation", "water_supply", "street_lighting", "school_zone_safety"]
      },
      {
        "id": "resolution_confidence",
        "type": "score",
        "prompt": "Confidence that the entire original complaint is resolved"
      },
      {
        "id": "blind_merge_risk",
        "type": "noul",
        "prompt": "Could merging this report hide unresolved opposite-side scope?"
      }
    ]
  }
  ```
- Returns calibrated probabilities & confidence scores paired with deterministic Python `department_router` and `state_machine`.
- **Mandatory Fallback:** If `/v1/systemone` errors, times out, or returns an unexpected payload, fall back to `nvidia/nemotron-3.5-lightning-30b-a3b` via `/v1/chat/completions` and log `fallback_used=true` + fallback reason in `agent_traces`.

### Verification Agent — Photo Comparison & Authenticity (`NVIDIA_API_KEY_VISION`)
- Model: `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` via `POST https://integrate.api.nvidia.com/v1/chat/completions` with base64 data-URI image inputs (`RESIDENT_INITIAL`, `DEPT_COMPLETION`, `RESIDENT_DISPUTE`).
- **Intake Image Authenticity Screening:** On initial submission with an attached image, assesses authenticity (`Likely Genuine` | `Suspicious` | `Irrelevant` | `Uncertain`), confidence score, visible issue summary, and match-vs-description note, saving to `evidence_uploads.ai_analysis_json` and `grievances.ai_analysis.image_verification`.
- **Known Model Constraints:**
  - Strict structured output (`response_format`) is **NOT** supported.
  - Reasoning mode is **ON** by default (responses may contain reasoning blocks before the final answer).
- **Mandatory Defensive Parsing Pipeline:**
  1. Strip reasoning sections (e.g., `<think>...</think>` or separate `reasoning_content` field, keeping a short safe excerpt in `raw_reasoning_excerpt` for audit).
  2. Extract the last valid JSON object from fenced markdown or balanced braces.
  3. Validate strictly with Pydantic (`verdict`, `standing_water_detected`, `drain_state`, `same_scene_or_opposite_side_clues`, `occlusion_or_lighting_issues`, `confidence_score`, `uncertainty_note`).
  4. Feed the validated verdict into **Decision 8B** (`nemotron-3.5-decision-8b`) and deterministic Python state checks.
  5. If parsing fails after retry, do **NOT** fabricate a verdict—record `verdict="UNCERTAIN"`, `fallback_used=true`, and route to **Escalation Agent** / Administrator Review.

### Escalation & Executive Briefing Agent — Agent 6 (`NVIDIA_API_KEY_INTAKE`)
- Model: `nvidia/nemotron-3.5-lightning-30b-a3b` paired with deterministic server-side escalation rules.
- Triggers automatically on:
  - Department rejection (`POST /api/department/grievances/{id}/reject`)
  - Citizen dispute / counter-evidence (`POST /api/citizen/grievances/{id}/dispute`)
  - `OPPOSITE_SIDE` spatial check or `NO_MERGE` conflict
  - Unparseable/low-confidence vision verification, suspicious/irrelevant initial image authenticity, or uncertain evidence
  - Manual **AI Auto-Escalation Sweep** (`POST /api/staff/escalation-sweep`) scanning active cases for overdue SLA, stale high/critical assignments, or unaddressed disputes
- Also generates **Executive Briefings** (`POST /api/staff/statistics/briefing`) grounded strictly in live Neon Postgres statistics (`hotspots`, `priority_risks`, `recommended_actions`, `data_limitations`).
- Routes case to **Administrator / Authorised Official Review** (`needs_admin_review = true`, `official_lock = true`). Never auto-closes a case.

## 4. Multi-Key Pool & Resilience Policy

### Exact Key Resolution Order
Every NVIDIA NIM call resolves credentials strictly in this order:
1. **Role-specific key:** `NVIDIA_API_KEY_INTAKE`, `NVIDIA_API_KEY_RETRIEVAL`, `NVIDIA_API_KEY_ROUTING`, `NVIDIA_API_KEY_VISION`, or `NVIDIA_API_KEY_SAFETY`.
2. **`NVIDIA_API_KEYS_POOL`:** Comma-separated backup keys (`nvapi-key1,nvapi-key2`), iterated round-robin with automatic rotation on HTTP `429` or timeout.
3. **`NVIDIA_API_KEY`:** Global fallback default NVIDIA NIM key.

### Retry & Rotation Behavior
- On HTTP `429` (rate limit), timeout, or transient `5xx`:
  1. Rotate to the next unused key in the resolved chain.
  2. Apply jittered exponential backoff (`base=0.35s`, capped at `2.0s`, up to `NVIDIA_MAX_RETRIES=4`).
  3. Record every attempt's `retry_count`, `latency_ms`, and masked `key_alias` in `agent_traces`.
- **Vercel Hobby Runtime Budget:** `Intake` and `Embeddings` execute in parallel (`Promise.all`), reranking and `/v1/systemone` use tight timeouts (`6s`/`8s`) with immediate deterministic fallbacks, and the overall pipeline enforces a `45s` budget under `maxDuration: 60` so serverless invocations always return structured JSON before gateway timeout.
- If all keys are exhausted, execute the agent's documented fallback (cosine similarity / Lightning 30B / `UNCERTAIN` escalation) or record an explicit `error`/degraded state—**never** fabricate outputs.

### Secret Masking Rule
- Never log, return, or store raw API keys.
- Emit masked `key_alias` only, e.g., `intake:nvapi-...a1b2`, `pool[1]:nvapi-...c3d4`, `default:nvapi-...e5f6`.

## 5. Required Trace Fields

Every API call, fallback, and symbolic guard execution writes an immutable row to `agent_traces` recording:
- `agent_name`, `model_id`, `endpoint_type`, `key_alias`
- `tool_calls` (deterministic symbolic guards executed in `api/_lib/guards.js` + outcomes)
- `confidence_score`, `uncertainty_note`, `fallback_used`
- `latency_ms`, `retry_count`, `phase`, `summary`, `payload_json`, `created_at`
