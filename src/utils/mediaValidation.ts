export const MAX_IMAGE_UPLOAD_MB = 4;
export const MAX_VIDEO_UPLOAD_MB = 4;

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.mkv']);

function fileExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function validateMediaFile(file: File): { kind: 'image' | 'video'; error?: string } {
  const ext = fileExt(file.name);
  const mime = (file.type || '').toLowerCase();

  const isVideo = mime.startsWith('video/') || ALLOWED_VIDEO_EXTS.has(ext);
  const isImage = mime.startsWith('image/') || ALLOWED_IMAGE_EXTS.has(ext);

  if (isVideo) {
    if (ext && !ALLOWED_VIDEO_EXTS.has(ext)) {
      return {
        kind: 'video',
        error: `Unsupported video format (${ext}). Allowed: .mp4, .webm, .mov, .m4v, .mkv.`,
      };
    }
    const maxBytes = MAX_VIDEO_UPLOAD_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        kind: 'video',
        error: `Video exceeds ${MAX_VIDEO_UPLOAD_MB} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      };
    }
    return { kind: 'video' };
  }

  if (isImage) {
    if (ext && !ALLOWED_IMAGE_EXTS.has(ext)) {
      return {
        kind: 'image',
        error: `Unsupported image format (${ext}). Allowed: .jpg, .jpeg, .png, .webp, .gif.`,
      };
    }
    const maxBytes = MAX_IMAGE_UPLOAD_MB * 1024 * 1024;
    if (file.size > maxBytes) {
      return {
        kind: 'image',
        error: `Image exceeds ${MAX_IMAGE_UPLOAD_MB} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      };
    }
    return { kind: 'image' };
  }

  return {
    kind: 'image',
    error: `Unsupported file type (${file.type || ext || 'unknown'}). Upload an image or video.`,
  };
}
