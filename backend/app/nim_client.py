from __future__ import annotations

import asyncio
import base64
import json
import random
import re
import time
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import httpx

from .config import settings
from .schemas import VisionVerdict, extract_json_objects


@dataclass
class NimCallResult:
    ok: bool
    model_id: str | None
    endpoint_type: str
    key_alias: str
    latency_ms: int
    retry_count: int
    fallback_used: bool
    data: Any = None
    error: str | None = None
    raw_excerpt: str | None = None
    meta: Dict[str, Any] = field(default_factory=dict)


class NimClient:
    """Real multi-key NVIDIA NIM client with rotation, exponential backoff & mandatory fallbacks."""

    def __init__(self) -> None:
        self.timeout = settings.NVIDIA_REQUEST_TIMEOUT_S
        self.max_retries = max(1, settings.NVIDIA_MAX_RETRIES)

    async def _post_with_rotation(
        self,
        role: str,
        url: str,
        payload: dict,
        timeout_s: float | None = None,
    ) -> tuple[bool, dict | None, str, int, int, str | None, int | None]:
        chain = settings.resolve_key_chain(role)
        if not chain:
            return False, None, f"{role}:unset", 0, 0, "No NVIDIA API key configured.", None

        attempts = max(self.max_retries, len(chain))
        attempts = min(attempts, 5)
        start_all = time.perf_counter()
        last_err: str | None = None
        last_status: int | None = None
        last_alias = chain[0][0]

        async with httpx.AsyncClient(timeout=timeout_s or self.timeout) as client:
            for attempt in range(attempts):
                alias, key = chain[attempt % len(chain)]
                last_alias = alias
                headers = {
                    "Authorization": f"Bearer {key}",
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                }
                try:
                    resp = await client.post(url, headers=headers, json=payload)
                    last_status = resp.status_code
                    if resp.status_code == 200:
                        latency = int((time.perf_counter() - start_all) * 1000)
                        return True, resp.json(), alias, latency, attempt, None, 200

                    # Non-retryable client errors like 403/404 return immediately so callers fall back
                    if resp.status_code in (400, 401, 403, 404, 422):
                        last_err = f"HTTP {resp.status_code}: {resp.text[:220]}"
                        latency = int((time.perf_counter() - start_all) * 1000)
                        return False, None, alias, latency, attempt, last_err, resp.status_code

                    # Transient 429 / 5xx -> rotate & jittered backoff
                    last_err = f"HTTP {resp.status_code}: {resp.text[:200]}"
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    last_err = f"{type(exc).__name__}: {exc}"

                if attempt < attempts - 1:
                    sleep_s = min(4.0, (0.65 * (2 ** attempt)) + random.uniform(0.05, 0.35))
                    await asyncio.sleep(sleep_s)

        latency = int((time.perf_counter() - start_all) * 1000)
        return False, None, last_alias, latency, attempts - 1, last_err, last_status

    async def chat_json(
        self,
        role: str,
        system_prompt: str,
        user_prompt: str,
        max_tokens: int = 550,
    ) -> NimCallResult:
        model_id = settings.MODELS["intake_coordination_escalation"]
        url = f"{settings.NVIDIA_BASE_URL}/chat/completions"
        payload = {
            "model": model_id,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.15,
            "max_tokens": max_tokens,
        }
        ok, body, alias, latency, retries, err, status_code = await self._post_with_rotation(
            role, url, payload, timeout_s=min(self.timeout, 25.0)
        )
        if not ok or not body:
            return NimCallResult(
                ok=False,
                model_id=model_id,
                endpoint_type="chat_completions",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=True,
                error=err,
                meta={"http_status": status_code},
            )
        content = ""
        try:
            msg = body["choices"][0]["message"]
            content = msg.get("content") or ""
        except Exception as exc:
            return NimCallResult(
                ok=False,
                model_id=model_id,
                endpoint_type="chat_completions",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=True,
                error=f"Malformed chat response: {exc}",
            )

        objs = extract_json_objects(content)
        if objs:
            return NimCallResult(
                ok=True,
                model_id=model_id,
                endpoint_type="chat_completions",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=False,
                data=objs[-1],
                raw_excerpt=content[:300],
            )
        return NimCallResult(
            ok=True,
            model_id=model_id,
            endpoint_type="chat_completions",
            key_alias=alias,
            latency_ms=latency,
            retry_count=retries,
            fallback_used=False,
            data={"summary": re.sub(r"<think>.*?</think>", "", content, flags=re.DOTALL).strip()[:600]},
            raw_excerpt=content[:300],
        )

    async def safety_check(self, text: str) -> NimCallResult:
        if not settings.key_readiness().get("safety"):
            return NimCallResult(
                ok=True,
                model_id=settings.MODELS["safety"],
                endpoint_type="safety_guard",
                key_alias="safety:skipped",
                latency_ms=0,
                retry_count=0,
                fallback_used=False,
                data={"safe": True, "skipped": True},
            )
        model_id = settings.MODELS["safety"]
        url = f"{settings.NVIDIA_BASE_URL}/chat/completions"
        payload = {
            "model": model_id,
            "messages": [{"role": "user", "content": text[:1500]}],
            "max_tokens": 64,
            "temperature": 0.0,
        }
        ok, body, alias, latency, retries, err, status_code = await self._post_with_rotation(
            "safety", url, payload, timeout_s=10.0
        )
        if not ok or not body:
            return NimCallResult(
                ok=True,
                model_id=model_id,
                endpoint_type="safety_guard",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=True,
                data={"safe": True, "guard_error": err},
                error=err,
                meta={"http_status": status_code},
            )
        content = (body.get("choices", [{}])[0].get("message", {}).get("content") or "").lower()
        jailbreak = "yes" in content and "no" not in content
        return NimCallResult(
            ok=True,
            model_id=model_id,
            endpoint_type="safety_guard",
            key_alias=alias,
            latency_ms=latency,
            retry_count=retries,
            fallback_used=False,
            data={"safe": not jailbreak, "raw": content[:120]},
        )

    async def embed_text(self, text: str, input_type: str = "query") -> NimCallResult:
        model_id = settings.MODELS["embeddings"]
        url = f"{settings.NVIDIA_BASE_URL}/embeddings"
        payload = {
            "model": model_id,
            "input": [text[:3000]],
            "input_type": input_type,
        }
        ok, body, alias, latency, retries, err, status_code = await self._post_with_rotation(
            "retrieval", url, payload, timeout_s=15.0
        )
        if not ok or not body:
            return NimCallResult(
                ok=False,
                model_id=model_id,
                endpoint_type="embeddings",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=True,
                error=err,
                meta={"http_status": status_code},
            )
        try:
            vec = body["data"][0]["embedding"]
            return NimCallResult(
                ok=True,
                model_id=model_id,
                endpoint_type="embeddings",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=False,
                data=vec,
            )
        except Exception as exc:
            return NimCallResult(
                ok=False,
                model_id=model_id,
                endpoint_type="embeddings",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=True,
                error=f"Malformed embedding response: {exc}",
            )

    async def rerank(self, query: str, passages: List[str]) -> NimCallResult:
        model_id = settings.MODELS["rerank"]
        if not passages:
            return NimCallResult(
                ok=True,
                model_id=model_id,
                endpoint_type="reranking",
                key_alias="retrieval:none",
                latency_ms=0,
                retry_count=0,
                fallback_used=False,
                data=[],
            )
        payload = {
            "model": model_id,
            "query": {"text": query[:1000]},
            "passages": [{"text": p[:1000]} for p in passages[:10]],
        }
        ok, body, alias, latency, retries, err, status_code = await self._post_with_rotation(
            "retrieval", settings.NVIDIA_RERANK_URL, payload, timeout_s=10.0
        )
        if not ok or not body:
            return NimCallResult(
                ok=False,
                model_id=model_id,
                endpoint_type="local_cosine_fallback",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=True,
                error=err,
                meta={"http_status": status_code},
            )
        return NimCallResult(
            ok=True,
            model_id=model_id,
            endpoint_type="reranking",
            key_alias=alias,
            latency_ms=latency,
            retry_count=retries,
            fallback_used=False,
            data=body.get("rankings", body.get("data", [])),
        )

    async def decision_gate(self, state: dict, options: List[str]) -> NimCallResult:
        """Calls NVIDIA Decision 8B /v1/systemone; mandatory fallback to Lightning 30B on error."""
        model_id = settings.MODELS["routing"]
        url = f"{settings.NVIDIA_BASE_URL}/systemone"
        payload = {
            "model": model_id,
            "state": state,
            "questions": [
                {
                    "id": "department_route",
                    "type": "choice",
                    "prompt": "Which municipal department owns this issue?",
                    "options": options,
                },
                {
                    "id": "resolution_confidence",
                    "type": "score",
                    "prompt": "Confidence that the entire original complaint is resolved",
                },
                {
                    "id": "blind_merge_risk",
                    "type": "noul",
                    "prompt": "Could merging this report hide unresolved opposite-side scope?",
                },
            ],
        }
        ok, body, alias, latency, retries, err, status_code = await self._post_with_rotation(
            "routing", url, payload, timeout_s=12.0
        )
        if ok and body:
            return NimCallResult(
                ok=True,
                model_id=model_id,
                endpoint_type="systemone",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=False,
                data=body,
            )

        # Mandatory fallback to Lightning 30B
        fb = await self.chat_json(
            "routing",
            "Return ONLY strict JSON: {\"department_route\": string, \"resolution_confidence\": float 0-1, \"blind_merge_risk\": float 0-1, \"rationale\": string}",
            f"State: {json.dumps(state)}\nOptions: {options}",
            max_tokens=220,
        )
        return NimCallResult(
            ok=fb.ok,
            model_id=fb.model_id,
            endpoint_type="chat_completions",
            key_alias=fb.key_alias,
            latency_ms=latency + fb.latency_ms,
            retry_count=retries + fb.retry_count + 1,
            fallback_used=True,
            data=fb.data,
            error=f"systemone unavailable ({err}); fell back to {fb.model_id}",
            meta={"systemone_status": status_code},
        )

    async def verify_vision(
        self,
        prompt: str,
        images: List[tuple[str, bytes, str]],
    ) -> NimCallResult:
        """Calls nemotron-3-nano-omni-30b-a3b-reasoning with defensive JSON parsing."""
        model_id = settings.MODELS["vision"]
        if not images:
            return NimCallResult(
                ok=False,
                model_id=model_id,
                endpoint_type="vision_chat",
                key_alias="vision:no-image",
                latency_ms=0,
                retry_count=0,
                fallback_used=False,
                data=VisionVerdict(
                    verdict="UNCERTAIN",
                    confidence_score=0.4,
                    uncertainty_note="No photo attached; visual verification requires image evidence.",
                ).model_dump(),
                error="No images provided.",
            )

        content_parts: List[dict] = [
            {
                "type": "text",
                "text": (
                    prompt
                    + "\n\nRespond with a valid JSON object at the end containing keys: "
                    "verdict, standing_water_detected, drain_state, same_scene_or_opposite_side_clues, "
                    "occlusion_or_lighting_issues, confidence_score (0.0-1.0), uncertainty_note."
                ),
            }
        ]
        for label, data_bytes, mime in images[:3]:
            b64 = base64.b64encode(data_bytes).decode("ascii")
            safe_mime = mime if mime.startswith("image/") else "image/jpeg"
            content_parts.append({"type": "text", "text": f"Image role: {label}"})
            content_parts.append(
                {"type": "image_url", "image_url": {"url": f"data:{safe_mime};base64,{b64}"}}
            )

        payload = {
            "model": model_id,
            "messages": [{"role": "user", "content": content_parts}],
            "temperature": 0.1,
            "max_tokens": 900,
        }
        url = f"{settings.NVIDIA_BASE_URL}/chat/completions"
        ok, body, alias, latency, retries, err, status_code = await self._post_with_rotation(
            "vision", url, payload, timeout_s=min(self.timeout, 35.0)
        )
        if not ok or not body:
            return NimCallResult(
                ok=False,
                model_id=model_id,
                endpoint_type="vision_chat",
                key_alias=alias,
                latency_ms=latency,
                retry_count=retries,
                fallback_used=True,
                data=VisionVerdict(
                    verdict="UNCERTAIN",
                    confidence_score=0.35,
                    uncertainty_note=f"Vision endpoint unavailable ({err}); escalated for human review.",
                ).model_dump(),
                error=err,
                meta={"http_status": status_code},
            )

        message = body.get("choices", [{}])[0].get("message", {})
        raw_content = message.get("content") or ""
        reasoning = message.get("reasoning_content") or ""
        excerpt_src = (reasoning or raw_content).strip()
        excerpt = excerpt_src[:400] if excerpt_src else None

        objs = extract_json_objects(raw_content)
        if objs:
            parsed_raw = objs[-1]
            try:
                verdict = VisionVerdict(
                    verdict=str(parsed_raw.get("verdict", "UNCERTAIN")),
                    standing_water_detected=parsed_raw.get("standing_water_detected"),
                    drain_state=parsed_raw.get("drain_state"),
                    same_scene_or_opposite_side_clues=parsed_raw.get("same_scene_or_opposite_side_clues"),
                    occlusion_or_lighting_issues=parsed_raw.get("occlusion_or_lighting_issues"),
                    confidence_score=float(parsed_raw.get("confidence_score", 0.5)),
                    uncertainty_note=parsed_raw.get("uncertainty_note"),
                    extra={k: v for k, v in parsed_raw.items() if k not in VisionVerdict.model_fields},
                    raw_excerpt=excerpt,
                )
                return NimCallResult(
                    ok=True,
                    model_id=model_id,
                    endpoint_type="vision_chat",
                    key_alias=alias,
                    latency_ms=latency,
                    retry_count=retries,
                    fallback_used=False,
                    data=verdict.model_dump(),
                    raw_excerpt=excerpt,
                )
            except Exception as exc:
                err = f"Vision JSON validation failed: {exc}"
        else:
            err = "No valid JSON object extracted from vision response."

        return NimCallResult(
            ok=False,
            model_id=model_id,
            endpoint_type="vision_chat",
            key_alias=alias,
            latency_ms=latency,
            retry_count=retries,
            fallback_used=True,
            data=VisionVerdict(
                verdict="UNCERTAIN",
                confidence_score=0.35,
                uncertainty_note=f"Defensive parse uncertain ({err}); never fabricated — escalated for official review.",
                raw_excerpt=excerpt,
            ).model_dump(),
            error=err,
            raw_excerpt=excerpt,
        )


nim_client = NimClient()
