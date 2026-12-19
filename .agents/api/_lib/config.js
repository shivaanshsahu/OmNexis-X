// Shared NVIDIA NIM & runtime configuration (read strictly from process.env).
// Zero hardcoded API keys, zero local paths, masked key_alias only.

const PLACEHOLDER_TOKENS = [
  'your-key',
  'your-nvidia',
  'nvapi-key1',
  'nvapi-key2',
  'replace-with',
  'example',
];

const ROLE_ENV_MAP = {
  intake: 'NVIDIA_API_KEY_INTAKE',
  coordination: 'NVIDIA_API_KEY_INTAKE',
  escalation: 'NVIDIA_API_KEY_INTAKE',
  retrieval: 'NVIDIA_API_KEY_RETRIEVAL',
  routing: 'NVIDIA_API_KEY_ROUTING',
  vision: 'NVIDIA_API_KEY_VISION',
  safety: 'NVIDIA_API_KEY_SAFETY',
};

let poolCursor = 0;

export function isRealKey(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 8) return false;
  const lowered = trimmed.toLowerCase();
  return !PLACEHOLDER_TOKENS.some((tok) => lowered.includes(tok));
}

export function maskKey(label, key) {
  if (!key || typeof key !== 'string' || key.trim().length < 4) {
    return `${label}:unset`;
  }
  const tail = key.trim().slice(-4);
  return `${label}:nvapi-...${tail}`;
}

export function getNvidiaConfig() {
  const baseUrl = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(
    /\/+$/,
    '',
  );
  const rerankUrl = (
    process.env.NVIDIA_RERANK_URL ||
    'https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking'
  ).replace(/\/+$/, '');
  const timeoutS = Number(process.env.NVIDIA_REQUEST_TIMEOUT_S || '18');
  const maxRetries = Number(process.env.NVIDIA_MAX_RETRIES || '4');

  return {
    baseUrl,
    rerankUrl,
    timeoutMs: Number.isFinite(timeoutS) && timeoutS > 0 ? Math.min(timeoutS * 1000, 35000) : 18000,
    maxRetries: Number.isFinite(maxRetries) && maxRetries >= 1 ? Math.min(Math.floor(maxRetries), 4) : 3,
    models: {
      intake_coordination_escalation:
        process.env.NVIDIA_MODEL_INTAKE || 'nvidia/nemotron-3.5-lightning-30b-a3b',
      embeddings: process.env.NVIDIA_MODEL_EMBED || 'nvidia/nemotron-3.5-embed-1b',
      rerank: process.env.NVIDIA_MODEL_RERANK || 'nvidia/nemotron-3.5-rerank-1b',
      routing: process.env.NVIDIA_MODEL_ROUTING || 'nvidia/nemotron-3.5-decision-8b',
      vision: process.env.NVIDIA_MODEL_VISION || 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
      safety: process.env.NVIDIA_MODEL_SAFETY || 'nvidia/nemoguard-jailbreak-detect',
    },
  };
}

export function getPoolKeys() {
  const raw = process.env.NVIDIA_API_KEYS_POOL || '';
  return raw
    .split(',')
    .map((k) => k.trim())
    .filter((k) => isRealKey(k));
}

export function getDefaultKey() {
  const k = process.env.NVIDIA_API_KEY;
  return isRealKey(k) ? k.trim() : null;
}

export function getKeyReadiness() {
  return {
    intake: isRealKey(process.env.NVIDIA_API_KEY_INTAKE),
    retrieval: isRealKey(process.env.NVIDIA_API_KEY_RETRIEVAL),
    routing: isRealKey(process.env.NVIDIA_API_KEY_ROUTING),
    vision: isRealKey(process.env.NVIDIA_API_KEY_VISION),
    pool_count: getPoolKeys().length,
    default: isRealKey(process.env.NVIDIA_API_KEY),
    safety: isRealKey(process.env.NVIDIA_API_KEY_SAFETY),
  };
}

/**
 * Exact key resolution order:
 * 1. Role-specific key (NVIDIA_API_KEY_INTAKE / RETRIEVAL / ROUTING / VISION / SAFETY)
 * 2. NVIDIA_API_KEYS_POOL (round-robin rotation)
 * 3. NVIDIA_API_KEY (global fallback default)
 *
 * Returns Array<{ alias: string, key: string }>. Never log or expose `.key`.
 */
export function resolveKeyChain(role) {
  const chain = [];
  const seen = new Set();

  const envName = ROLE_ENV_MAP[role];
  if (envName) {
    const roleKey = process.env[envName];
    if (isRealKey(roleKey)) {
      const val = roleKey.trim();
      chain.push({ alias: maskKey(role, val), key: val });
      seen.add(val);
    }
  }

  const pool = getPoolKeys();
  if (pool.length > 0) {
    const start = poolCursor % pool.length;
    poolCursor += 1;
    for (let offset = 0; offset < pool.length; offset += 1) {
      const idx = (start + offset) % pool.length;
      const val = pool[idx];
      if (!seen.has(val)) {
        chain.push({ alias: maskKey(`pool[${idx}]`, val), key: val });
        seen.add(val);
      }
    }
  }

  const def = getDefaultKey();
  if (def && !seen.has(def)) {
    chain.push({ alias: maskKey('default', def), key: def });
    seen.add(def);
  }

  return chain;
}
