import { put } from '@vercel/blob';
import { newUuid } from './db.js';
import { isRealKey } from './config.js';

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp4',
  '.webm',
  '.mov',
  '.pdf',
  '.txt',
]);

const MAX_INLINE_DATA_URL_BYTES = 2 * 1024 * 1024; // 2 MB fallback if Blob token unset

function sanitizeExt(filename, mimeType) {
  const dot = String(filename || '').lastIndexOf('.');
  if (dot >= 0) {
    const ext = String(filename).slice(dot).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext)) return ext;
  }
  const m = String(mimeType || '').toLowerCase();
  if (m === 'image/png') return '.png';
  if (m === 'image/webp') return '.webp';
  if (m === 'image/gif') return '.gif';
  if (m === 'video/mp4') return '.mp4';
  if (m === 'video/webm') return '.webm';
  if (m === 'application/pdf') return '.pdf';
  if (m === 'text/plain') return '.txt';
  return '.jpg';
}

export function isBlobConfigured() {
  return isRealKey(process.env.BLOB_READ_WRITE_TOKEN);
}

/**
 * Stores uploaded media without touching local disk or OS paths:
 * 1. If BLOB_READ_WRITE_TOKEN is set -> uploads to Vercel Blob (`storage_url`).
 * 2. Otherwise (for small files <= 2 MB) -> stores base64 `data_url` in Neon Postgres so
 *    evidence previews & Omni 30B Vision verification work seamlessly on any PC.
 */
export async function storeEvidenceFile(file) {
  const ext = sanitizeExt(file.filename, file.mimeType);
  const safeName = `evidence/${newUuid()}${ext}`;
  const mimeType = file.mimeType || 'application/octet-stream';
  const mediaType = mimeType.startsWith('video/')
    ? 'video'
    : mimeType.startsWith('image/')
      ? 'image'
      : 'document';

  if (isBlobConfigured()) {
    const blob = await put(safeName, file.buffer, {
      access: 'public',
      contentType: mimeType,
      token: process.env.BLOB_READ_WRITE_TOKEN.trim(),
    });
    return {
      filePath: blob.url,
      storageUrl: blob.url,
      mimeType,
      mediaType,
      dataUrl: null,
      storageBackend: 'vercel_blob',
    };
  }

  if (file.buffer.length <= MAX_INLINE_DATA_URL_BYTES) {
    const b64 = file.buffer.toString('base64');
    return {
      filePath: `db-inline:${safeName}`,
      storageUrl: null,
      mimeType,
      mediaType,
      dataUrl: `data:${mimeType};base64,${b64}`,
      storageBackend: 'postgres_inline',
    };
  }

  return {
    filePath: `pending-blob:${safeName}`,
    storageUrl: null,
    mimeType,
    mediaType,
    dataUrl: null,
    storageBackend: 'metadata_only',
  };
}
