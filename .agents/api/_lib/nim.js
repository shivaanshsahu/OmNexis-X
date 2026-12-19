import { getKeyReadiness, getNvidiaConfig, resolveKeyChain } from './config.js';

/**
 * Defensive balanced-brace JSON extraction for reasoning / chat models.
 */
export function extractJsonObjects(text) {
  const results = [];
  if (!text || typeof text !== 'string') return results;

  // 1. Strip <think>...</think> blocks
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

  // 2. Fenced ```json blocks first
  const fenceRe = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/gi;
  let match;
  while ((match = fenceRe.exec(cleaned)) !== null) {
    try {
      const obj = JSON.parse(match[1]);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        results.push(obj);
      }
    } catch {
      // continue scanning
    }
  }
  if (results.length > 0) return results;

  // 3. Balanced-brace scan
  let start = null;
  let depth = 0;
  let inStr = false;
  let esc = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === '\\' && inStr) {
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;

    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start !== null) {
        const snippet = cleaned.slice(start, i + 1);
        try {
          const obj = JSON.parse(snippet);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
            results.push(obj);
          }
        } catch {
          // ignore invalid JSON object candidate
        }
        start = null;
      }
    }
  }

  return results;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postWithRotation(role, url, payload, timeoutMs, maxAttemptsOverride = null) {
  const cfg = getNvidiaConfig();
  const chain = resolveKeyChain(role);
  if (chain.length === 0) {
    return {
      ok: false,
      body: null,
      alias: `${role}:unset`,
      latencyMs: 0,
      retries: 0,
      error: 'No NVIDIA API key configured in environment variables.',
      httpStatus: null,
    };
  }

  const defaultAttempts = Math.min(Math.max(cfg.maxRetries, chain.length), 3);
  const attempts = maxAttemptsOverride
    ? Math.max(1, Math.min(maxAttemptsOverride, defaultAttempts))
    : defaultAttempts;
  const startAll = Date.now();
  let lastErr = null;
  let lastStatus = null;
  let lastAlias = chain[0].alias;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const { alias, key } = chain[attempt % chain.length];
    lastAlias = alias;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      lastStatus = resp.status;

      if (resp.ok) {
        const body = await resp.json();
        clearTimeout(timer);
        return {
          ok: true,
          body,
          alias,
          latencyMs: Date.now() - startAll,
          retries: attempt,
          error: null,
          httpStatus: resp.status,
        };
      }

      const txt = await resp.text().catch(() => '');
      lastErr = `HTTP ${resp.status}: ${txt.slice(0, 200)}`;
      clearTimeout(timer);

      // Non-retryable client errors return immediately so documented fallbacks trigger fast
      if ([400, 401, 403, 404, 422].includes(resp.status)) {
        return {
          ok: false,
          body: null,
          alias,
          latencyMs: Date.now() - startAll,
          retries: attempt,
          error: lastErr,
          httpStatus: resp.status,
        };
      }
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err && (err.name === 'AbortError' || String(err).includes('aborted'));
      lastErr = isAbort ? `Timeout after ${timeoutMs}ms` : String(err?.message || err);
    }

    if (attempt < attempts - 1) {
      const backoffMs = Math.min(1800, 350 * 2 ** attempt + Math.floor(Math.random() * 150));
      await sleep(backoffMs);
    }
  }

  return {
    ok: false,
    body: null,
    alias: lastAlias,
    latencyMs: Date.now() - startAll,
    retries: Math.max(0, attempts - 1),
    error: lastErr || 'NVIDIA NIM request failed.',
    httpStatus: lastStatus,
  };
}

export async function safetyCheck(text) {
  const cfg = getNvidiaConfig();
  const modelId = cfg.models.safety;
  if (!getKeyReadiness().safety) {
    return {
      ok: true,
      modelId,
      endpointType: 'safety_guard',
      keyAlias: 'safety:skipped',
      latencyMs: 0,
      retryCount: 0,
      fallbackUsed: false,
      data: { safe: true, skipped: true },
      error: null,
      rawExcerpt: null,
    };
  }

  const res = await postWithRotation(
    'safety',
    'https://ai.api.nvidia.com/v1/security/nvidia/nemoguard-jailbreak-detect',
    {
      input: String(text || '').slice(0, 1500),
    },
    2500,
    1,
  );

  if (!res.ok || !res.body) {
    return {
      ok: true,
      modelId,
      endpointType: 'safety_guard',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: true,
      data: { safe: true, guard_error: res.error },
      error: res.error,
      rawExcerpt: null,
    };
  }

  const rawJailbreak = res.body?.jailbreak;
  const jailbreakScore = Number(res.body?.score);
  const jailbreak =
    rawJailbreak === true ||
    String(rawJailbreak).toLowerCase() === 'true' ||
    (Number.isFinite(jailbreakScore) && jailbreakScore >= 0.5);
  const rawExcerpt = JSON.stringify(res.body).slice(0, 120);
  return {
    ok: true,
    modelId,
    endpointType: 'safety_guard',
    keyAlias: res.alias,
    latencyMs: res.latencyMs,
    retryCount: res.retries,
    fallbackUsed: false,
    data: { safe: !jailbreak, raw: rawExcerpt },
    error: null,
    rawExcerpt,
  };
}

export async function chatJson(role, systemPrompt, userPrompt, maxTokens = 450, timeoutMs = 14000) {
  const cfg = getNvidiaConfig();
  const modelId = cfg.models.intake_coordination_escalation;
  const res = await postWithRotation(
    role,
    `${cfg.baseUrl}/chat/completions`,
    {
      model: modelId,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.15,
      max_tokens: Math.max(maxTokens, 400),
      // Disable verbose reasoning blocks on Nemotron 3.5 Lightning so structured JSON
      // lands directly in message.content quickly within Vercel Hobby timeouts.
      chat_template_kwargs: { enable_thinking: false },
    },
    Math.min(cfg.timeoutMs, timeoutMs),
  );

  if (!res.ok || !res.body) {
    return {
      ok: false,
      modelId,
      endpointType: 'chat_completions',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: true,
      data: null,
      error: res.error,
      rawExcerpt: null,
    };
  }

  const msg = res.body?.choices?.[0]?.message || {};
  const content = String(msg.content || '');
  const reasoning = String(msg.reasoning_content || '');
  const candidate = content.trim() ? content : reasoning;
  const objs = extractJsonObjects(candidate);
  if (objs.length > 0) {
    return {
      ok: true,
      modelId,
      endpointType: 'chat_completions',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: false,
      data: objs[objs.length - 1],
      error: null,
      rawExcerpt: candidate.slice(0, 300),
    };
  }

  return {
    ok: true,
    modelId,
    endpointType: 'chat_completions',
    keyAlias: res.alias,
    latencyMs: res.latencyMs,
    retryCount: res.retries,
    fallbackUsed: false,
    data: { summary: candidate.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().slice(0, 600) },
    error: null,
    rawExcerpt: candidate.slice(0, 300),
  };
}

export async function embedText(text, inputType = 'query') {
  const cfg = getNvidiaConfig();
  const modelId = cfg.models.embeddings;
  const res = await postWithRotation(
    'retrieval',
    `${cfg.baseUrl}/embeddings`,
    {
      model: modelId,
      input: [String(text || '').slice(0, 3000)],
      input_type: inputType,
    },
    10000,
  );

  if (!res.ok || !res.body) {
    return {
      ok: false,
      modelId,
      endpointType: 'embeddings',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: true,
      data: null,
      error: res.error,
      rawExcerpt: null,
    };
  }

  const vec = res.body?.data?.[0]?.embedding;
  if (!Array.isArray(vec)) {
    return {
      ok: false,
      modelId,
      endpointType: 'embeddings',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: true,
      data: null,
      error: 'Malformed embedding response from NVIDIA NIM.',
      rawExcerpt: null,
    };
  }

  return {
    ok: true,
    modelId,
    endpointType: 'embeddings',
    keyAlias: res.alias,
    latencyMs: res.latencyMs,
    retryCount: res.retries,
    fallbackUsed: false,
    data: vec,
    error: null,
    rawExcerpt: null,
  };
}

export async function rerank(query, passages) {
  const cfg = getNvidiaConfig();
  const modelId = cfg.models.rerank;
  if (!Array.isArray(passages) || passages.length === 0) {
    return {
      ok: true,
      modelId,
      endpointType: 'reranking',
      keyAlias: 'retrieval:none',
      latencyMs: 0,
      retryCount: 0,
      fallbackUsed: false,
      data: [],
      error: null,
    };
  }

  const res = await postWithRotation(
    'retrieval',
    cfg.rerankUrl,
    {
      model: modelId,
      query: { text: String(query || '').slice(0, 1000) },
      passages: passages.slice(0, 10).map((p) => ({ text: String(p || '').slice(0, 1000) })),
    },
    3000,
    1,
  );

  if (!res.ok || !res.body) {
    return {
      ok: false,
      modelId,
      endpointType: 'local_cosine_fallback',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: true,
      data: null,
      error: res.error,
    };
  }

  return {
    ok: true,
    modelId,
    endpointType: 'reranking',
    keyAlias: res.alias,
    latencyMs: res.latencyMs,
    retryCount: res.retries,
    fallbackUsed: false,
    data: res.body.rankings || res.body.data || [],
    error: null,
  };
}

/**
 * Calls NVIDIA Decision 8B /v1/systemone; mandatory fallback to Lightning 30B on error.
 */
export async function decisionGate(state, options) {
  const cfg = getNvidiaConfig();
  const modelId = cfg.models.routing;
  const res = await postWithRotation(
    'routing',
    `${cfg.baseUrl}/systemone`,
    {
      model: modelId,
      state,
      questions: [
        {
          id: 'department_route',
          type: 'choice',
          prompt: 'Which municipal department owns this issue?',
          options,
        },
        {
          id: 'resolution_confidence',
          type: 'score',
          prompt: 'Confidence that the entire original complaint is resolved',
        },
        {
          id: 'blind_merge_risk',
          type: 'noul',
          prompt: 'Could merging this report hide unresolved opposite-side scope?',
        },
      ],
    },
    3500,
    1,
  );

  if (res.ok && res.body) {
    return {
      ok: true,
      modelId,
      endpointType: 'systemone',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: false,
      data: res.body,
      error: null,
    };
  }

  const fb = await chatJson(
    'routing',
    'Return ONLY strict JSON: {"department_route": string, "resolution_confidence": float 0-1, "blind_merge_risk": float 0-1, "rationale": string}',
    `State: ${JSON.stringify(state)}\nOptions: ${JSON.stringify(options)}`,
    220,
    10000,
  );

  return {
    ok: fb.ok,
    modelId: fb.modelId,
    endpointType: 'chat_completions',
    keyAlias: fb.keyAlias,
    latencyMs: res.latencyMs + fb.latencyMs,
    retryCount: res.retries + fb.retryCount + 1,
    fallbackUsed: true,
    data: fb.data,
    error: `systemone unavailable (${res.error}); fell back to ${fb.modelId}${fb.ok ? '' : ` (${fb.error})`}`,
  };
}

/**
 * Calls nemotron-3-nano-omni-30b-a3b-reasoning with base64 data URIs & defensive JSON parsing.
 * NEVER fabricates a verdict if parsing fails or endpoint is unavailable.
 */
export async function verifyVision(prompt, images) {
  const cfg = getNvidiaConfig();
  const modelId = cfg.models.vision;

  if (!Array.isArray(images) || images.length === 0) {
    return {
      ok: false,
      modelId,
      endpointType: 'vision_chat',
      keyAlias: 'vision:no-image',
      latencyMs: 0,
      retryCount: 0,
      fallbackUsed: false,
      data: {
        verdict: 'UNCERTAIN',
        standing_water_detected: null,
        drain_state: null,
        same_scene_or_opposite_side_clues: null,
        occlusion_or_lighting_issues: null,
        confidence_score: 0.4,
        uncertainty_note: 'No photo attached; visual verification requires image evidence.',
      },
      error: 'No images provided.',
      rawExcerpt: null,
    };
  }

  const contentParts = [
    {
      type: 'text',
      text:
        `${prompt}\n\nRespond with a valid JSON object at the end containing keys: ` +
        'verdict, standing_water_detected, drain_state, same_scene_or_opposite_side_clues, ' +
        'occlusion_or_lighting_issues, confidence_score (0.0-1.0), uncertainty_note.',
    },
  ];

  for (const img of images.slice(0, 3)) {
    const safeMime = img.mimeType?.startsWith('image/') ? img.mimeType : 'image/jpeg';
    contentParts.push({ type: 'text', text: `Image role: ${img.role}` });
    contentParts.push({
      type: 'image_url',
      image_url: {
        url: img.dataUrl || `data:${safeMime};base64,${img.base64}`,
      },
    });
  }

  const res = await postWithRotation(
    'vision',
    `${cfg.baseUrl}/chat/completions`,
    {
      model: modelId,
      messages: [{ role: 'user', content: contentParts }],
      temperature: 0.1,
      max_tokens: 750,
    },
    Math.min(cfg.timeoutMs, 24000),
  );

  if (!res.ok || !res.body) {
    return {
      ok: false,
      modelId,
      endpointType: 'vision_chat',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: true,
      data: {
        verdict: 'UNCERTAIN',
        standing_water_detected: null,
        drain_state: null,
        same_scene_or_opposite_side_clues: null,
        occlusion_or_lighting_issues: null,
        confidence_score: 0.35,
        uncertainty_note: `Vision endpoint unavailable (${res.error}); escalated for official review.`,
      },
      error: res.error,
      rawExcerpt: null,
    };
  }

  const message = res.body?.choices?.[0]?.message || {};
  const rawContent = String(message.content || '');
  const reasoning = String(message.reasoning_content || '');
  const excerpt = (reasoning || rawContent).trim().slice(0, 400) || null;

  const objs = extractJsonObjects(rawContent);
  if (objs.length > 0) {
    const parsed = objs[objs.length - 1];
    const confRaw = Number(parsed.confidence_score);
    const conf = Number.isFinite(confRaw) ? Math.max(0, Math.min(1, confRaw)) : 0.5;
    return {
      ok: true,
      modelId,
      endpointType: 'vision_chat',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: false,
      data: {
        verdict: String(parsed.verdict || 'UNCERTAIN'),
        standing_water_detected:
          typeof parsed.standing_water_detected === 'boolean'
            ? parsed.standing_water_detected
            : null,
        drain_state: parsed.drain_state ? String(parsed.drain_state) : null,
        same_scene_or_opposite_side_clues: parsed.same_scene_or_opposite_side_clues
          ? String(parsed.same_scene_or_opposite_side_clues)
          : null,
        occlusion_or_lighting_issues: parsed.occlusion_or_lighting_issues
          ? String(parsed.occlusion_or_lighting_issues)
          : null,
        confidence_score: conf,
        uncertainty_note: parsed.uncertainty_note ? String(parsed.uncertainty_note) : null,
        raw_excerpt: excerpt,
      },
      error: null,
      rawExcerpt: excerpt,
    };
  }

  return {
    ok: false,
    modelId,
    endpointType: 'vision_chat',
    keyAlias: res.alias,
    latencyMs: res.latencyMs,
    retryCount: res.retries,
    fallbackUsed: true,
    data: {
      verdict: 'UNCERTAIN',
      standing_water_detected: null,
      drain_state: null,
      same_scene_or_opposite_side_clues: null,
      occlusion_or_lighting_issues: null,
      confidence_score: 0.35,
      uncertainty_note:
        'Defensive parse uncertain (no valid JSON extracted from vision output); escalated for official review.',
      raw_excerpt: excerpt,
    },
    error: 'No valid JSON object extracted from vision response.',
    rawExcerpt: excerpt,
  };
}

const AUTH_STATUS_LABELS = {
  LIKELY_GENUINE: 'Likely Genuine',
  SUSPICIOUS: 'Suspicious',
  IRRELEVANT: 'Irrelevant',
  UNCERTAIN: 'Uncertain',
};

function normalizeAuthenticityStatus(raw) {
  const s = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (s.includes('GENUINE') || s.includes('AUTHENTIC') || s.includes('VALID') || s === 'REAL') {
    return 'LIKELY_GENUINE';
  }
  if (s.includes('SUSPIC') || s.includes('EDITED') || s.includes('MANIPULAT') || s.includes('STOCK') || s.includes('SCREENSHOT')) {
    return 'SUSPICIOUS';
  }
  if (s.includes('IRRELEV') || s.includes('UNRELATED') || s.includes('MISMATCH') || s.includes('WRONG')) {
    return 'IRRELEVANT';
  }
  return 'UNCERTAIN';
}

/**
 * Assesses authenticity and description-match for an initial citizen complaint photo
 * using nemotron-3-nano-omni-30b-a3b-reasoning. Never fabricates results on error.
 */
export async function assessImageAuthenticity({ title, description, category, image }) {
  const cfg = getNvidiaConfig();
  const modelId = cfg.models.vision;

  if (!image || (!image.dataUrl && !image.base64)) {
    return {
      ok: false,
      modelId,
      endpointType: 'vision_chat',
      keyAlias: 'vision:no-image',
      latencyMs: 0,
      retryCount: 0,
      fallbackUsed: false,
      data: {
        authenticity_status: 'NO_PHOTO',
        authenticity_label: 'No Photo',
        confidence_score: null,
        matches_description: null,
        match_note: 'No photo was attached to this complaint.',
        visible_issue_summary: null,
        uncertainty_note: 'Attach a clear photo for visual authenticity review.',
      },
      error: 'No image provided.',
      rawExcerpt: null,
    };
  }

  const safeMime = image.mimeType?.startsWith('image/') ? image.mimeType : 'image/jpeg';
  const promptText =
    `You are CivicResolve Vision Authenticity Agent inspecting a citizen-submitted photo.\n` +
    `Complaint Title: ${String(title || '').slice(0, 200)}\n` +
    `Category: ${String(category || '').slice(0, 80)}\n` +
    `Description: ${String(description || '').slice(0, 1200)}\n\n` +
    `Assess whether this photo looks like a genuine on-site photo of the reported civic issue, suspicious (edited/screenshot/stock/blurry), or irrelevant/unrelated.\n` +
    `Respond with ONLY a valid JSON object at the end with keys:\n` +
    `{"authenticity_status": "LIKELY_GENUINE"|"SUSPICIOUS"|"IRRELEVANT"|"UNCERTAIN", ` +
    `"matches_description": true|false|null, ` +
    `"confidence_score": 0.0-1.0, ` +
    `"match_note": "concise 1-sentence match-vs-description note", ` +
    `"visible_issue_summary": "concise 1-sentence visual description", ` +
    `"uncertainty_note": "lighting/angle/occlusion note or null"}`;

  const res = await postWithRotation(
    'vision',
    `${cfg.baseUrl}/chat/completions`,
    {
      model: modelId,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: promptText },
            {
              type: 'image_url',
              image_url: {
                url: image.dataUrl || `data:${safeMime};base64,${image.base64}`,
              },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 600,
    },
    Math.min(cfg.timeoutMs, 18000),
    1,
  );

  if (!res.ok || !res.body) {
    return {
      ok: false,
      modelId,
      endpointType: 'vision_chat',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: true,
      data: {
        authenticity_status: 'UNCERTAIN',
        authenticity_label: 'Uncertain',
        confidence_score: null,
        matches_description: null,
        match_note: 'Visual authenticity check could not complete automatically; manual staff inspection recommended.',
        visible_issue_summary: null,
        uncertainty_note: `Vision endpoint unavailable (${res.error}).`,
      },
      error: res.error,
      rawExcerpt: null,
    };
  }

  const message = res.body?.choices?.[0]?.message || {};
  const rawContent = String(message.content || '');
  const reasoning = String(message.reasoning_content || '');
  const excerpt = (reasoning || rawContent).trim().slice(0, 400) || null;
  const objs = extractJsonObjects(rawContent);

  if (objs.length > 0) {
    const parsed = objs[objs.length - 1];
    const status = normalizeAuthenticityStatus(parsed.authenticity_status || parsed.verdict);
    const confRaw = Number(parsed.confidence_score);
    const conf = Number.isFinite(confRaw) ? Math.max(0, Math.min(1, confRaw)) : 0.5;
    return {
      ok: true,
      modelId,
      endpointType: 'vision_chat',
      keyAlias: res.alias,
      latencyMs: res.latencyMs,
      retryCount: res.retries,
      fallbackUsed: false,
      data: {
        authenticity_status: status,
        authenticity_label: AUTH_STATUS_LABELS[status] || 'Uncertain',
        confidence_score: Math.round(conf * 1000) / 1000,
        matches_description:
          typeof parsed.matches_description === 'boolean' ? parsed.matches_description : null,
        match_note: parsed.match_note
          ? String(parsed.match_note).slice(0, 320)
          : status === 'LIKELY_GENUINE'
            ? 'Image appears consistent with the reported civic issue.'
            : 'Image requires closer staff review against the complaint description.',
        visible_issue_summary: parsed.visible_issue_summary
          ? String(parsed.visible_issue_summary).slice(0, 260)
          : null,
        uncertainty_note: parsed.uncertainty_note ? String(parsed.uncertainty_note).slice(0, 260) : null,
      },
      error: null,
      rawExcerpt: excerpt,
    };
  }

  return {
    ok: false,
    modelId,
    endpointType: 'vision_chat',
    keyAlias: res.alias,
    latencyMs: res.latencyMs,
    retryCount: res.retries,
    fallbackUsed: true,
    data: {
      authenticity_status: 'UNCERTAIN',
      authenticity_label: 'Uncertain',
      confidence_score: null,
      matches_description: null,
      match_note: 'Vision response did not contain structured authenticity data; manual check required.',
      visible_issue_summary: null,
      uncertainty_note: 'Defensive parse uncertain (no valid JSON extracted).',
    },
    error: 'No valid JSON object extracted from vision authenticity response.',
    rawExcerpt: excerpt,
  };
}
