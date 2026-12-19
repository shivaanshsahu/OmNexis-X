---
trigger: always_on
description: Mirror of CivicResolve (GOV-01) core project rules.
---

# CivicResolve (GOV-01) — Core Workspace Rules

Mirror of key rules from `GEMINI.md`. Keep both aligned.

- **Architecture (Hybrid Neuro-Symbolic):** Gemini (`gemini-3.8-flash`, `GEMINI_API_KEY` from `.env`, exponential backoff retry on HTTP `429`) handles multimodal reasoning, text understanding, and photo comparison. Deterministic Python tools in FastAPI handle hard rules: GPS distance/side-of-road (`geo_check`), department ownership matrix (`department_router`), anti-blind-merge (`duplicate_guard`), lifecycle transitions (`state_machine`), and `official_lock`.
- **Mandatory Red Line:** An authorised municipal official ALWAYS retains final decision authority. The agent may route, verify evidence, flag partial resolutions, and open/preserve disputes, but MUST NEVER autonomously override an official or force-close a disputed case without explicit official sign-off.
- **Required Agentic Behaviors:**
  1. Verify before acting.
  2. Revise conclusions when new evidence arrives (never erase prior conclusions).
  3. Explicitly state remaining uncertainty.
  4. Never over-block safe actions when one non-critical detail is missing.
- **Zero Mock Rule:** Never fake or hardcode agent reasoning or tool results. Every step executes real Python/API logic and emits structured trace events (`PLAN -> TOOL_CALL -> TOOL_RESULT -> UNCERTAINTY/DECISION`) into SQLite `agent_traces`.
- **Workspace Discipline:** Strict `/backend` (FastAPI + SQLite) and `/frontend` (React/Vite or Next.js + Leaflet) separation governed by `CONTRACT.md`. Local-first (SQLite, no Docker/Postgres). Always present a plan before editing multiple files. Never commit `.env`, `.env.*`, or local DB files.
