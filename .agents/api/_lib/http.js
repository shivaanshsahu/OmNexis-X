import Busboy from 'busboy';

export class ApiHttpError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

export function handleOptions(req, res) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

export function sendJson(res, status, data) {
  setCorsHeaders(res);
  const body = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(body);
}

export function sendError(res, status, code, message, details = {}) {
  return sendJson(res, status, {
    error: {
      code,
      message,
      details,
    },
  });
}

export function handleHandlerError(res, err) {
  if (err instanceof ApiHttpError) {
    return sendError(res, err.status, err.code, err.message, err.details);
  }
  const msg = err instanceof Error ? err.message : 'Unexpected server error.';
  if (msg.includes('DATABASE_URL')) {
    return sendError(res, 503, 'DATABASE_NOT_CONFIGURED', msg);
  }
  return sendError(res, 500, 'INTERNAL_SERVER_ERROR', msg);
}

export function getRequestUrl(req) {
  const raw = req.url || '/';
  return new URL(raw, 'https://vercel.invalid');
}

export function getPathname(req) {
  const pathname = getRequestUrl(req).pathname.replace(/\/+$/, '');
  return pathname || '/';
}

export function getQueryParams(req) {
  const url = getRequestUrl(req);
  const params = {};
  for (const [k, v] of url.searchParams.entries()) {
    params[k] = v;
  }
  if (req.query && typeof req.query === 'object') {
    for (const [k, v] of Object.entries(req.query)) {
      if (v !== undefined && params[k] === undefined) {
        params[k] = Array.isArray(v) ? String(v[0] ?? '') : String(v);
      }
    }
  }
  return params;
}

async function readRawStream(req, maxBytes = 6 * 1024 * 1024) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');

  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        reject(new ApiHttpError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds serverless limit (4.5 MB on Vercel Hobby).'));
        req.destroy?.();
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', (err) => reject(err));
  });
}

export async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  const raw = await readRawStream(req, 2 * 1024 * 1024);
  if (!raw || raw.length === 0) return {};
  try {
    const parsed = JSON.parse(raw.toString('utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    throw new ApiHttpError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
  }
}

/**
 * Parses either multipart/form-data (via Busboy, zero temp files) or application/json.
 * Returns { fields: Record<string, string>, files: Record<string, Array<{ fieldname, filename, mimeType, buffer, size }>> }.
 */
export async function parseMultipartOrJson(req, maxFileBytes = 4 * 1024 * 1024) {
  const ct = String(req.headers?.['content-type'] || '').toLowerCase();
  if (!ct.includes('multipart/form-data')) {
    const obj = await parseJsonBody(req);
    const fields = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined && v !== null) {
        fields[k] = typeof v === 'object' ? JSON.stringify(v) : String(v);
      }
    }
    return { fields, files: {} };
  }

  return new Promise((resolve, reject) => {
    const fields = {};
    const files = {};
    let settled = false;
    const fail = (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    let bb;
    try {
      bb = Busboy({
        headers: req.headers,
        limits: {
          fileSize: maxFileBytes,
          files: 6,
          fields: 40,
          fieldSize: 256 * 1024,
        },
      });
    } catch (err) {
      fail(new ApiHttpError(400, 'INVALID_MULTIPART', `Unable to parse multipart upload: ${err?.message || err}`));
      return;
    }

    bb.on('field', (name, val) => {
      fields[name] = val;
    });

    bb.on('file', (fieldname, stream, info) => {
      const filename = info?.filename || 'upload.bin';
      const mimeType = info?.mimeType || 'application/octet-stream';
      const chunks = [];
      let truncated = false;
      let size = 0;

      stream.on('data', (chunk) => {
        chunks.push(chunk);
        size += chunk.length;
      });
      stream.on('limit', () => {
        truncated = true;
      });
      stream.on('end', () => {
        if (truncated) {
          fail(
            new ApiHttpError(
              413,
              'FILE_TOO_LARGE',
              `Uploaded file "${filename}" exceeds the ${Math.round(maxFileBytes / (1024 * 1024))} MB serverless upload limit.`,
            ),
          );
          return;
        }
        if (size === 0) return;
        if (!files[fieldname]) files[fieldname] = [];
        files[fieldname].push({
          fieldname,
          filename,
          mimeType,
          buffer: Buffer.concat(chunks),
          size,
        });
      });
    });

    bb.on('error', (err) => {
      fail(new ApiHttpError(400, 'MULTIPART_ERROR', `Multipart parse failed: ${err?.message || err}`));
    });

    bb.on('close', () => {
      if (!settled) {
        settled = true;
        resolve({ fields, files });
      }
    });

    if (Buffer.isBuffer(req.body)) {
      bb.end(req.body);
    } else if (typeof req.body === 'string') {
      bb.end(Buffer.from(req.body, 'binary'));
    } else {
      req.pipe(bb);
    }
  });
}

export function getFirstFile(files, fieldNames) {
  for (const name of fieldNames) {
    if (files[name] && files[name].length > 0) {
      return files[name][0];
    }
  }
  return null;
}

export function toNullableNumber(val) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function toNullableBoolean(val) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const s = String(val).trim().toLowerCase();
  if (s === 'true' || s === '1') return true;
  if (s === 'false' || s === '0') return false;
  return null;
}

export function cleanText(val, maxLen = 2000) {
  if (val === undefined || val === null) return '';
  return String(val).trim().slice(0, maxLen);
}
