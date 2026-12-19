export interface CompressedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  wasCompressed: boolean;
}

const DEFAULT_MAX_WIDTH = 1024;
const DEFAULT_QUALITY = 0.78;
const TARGET_MAX_BYTES = 920 * 1024; // Comfortably under 1 MB & Vercel's 4.5 MB body cap

function isCompressibleImage(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v', 'mkv'].includes(ext)) {
    return false;
  }
  if (mime === 'image/gif' || ext === 'gif') {
    return false; // Preserve animated GIFs as-is
  }
  return mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'avif'].includes(ext);
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image.'));
    img.src = src;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

/**
 * Client-side HTML5 Canvas image compressor:
 * Resizes images wider than 1024px down proportionally and encodes as JPEG (~0.78 quality),
 * stepping quality down if needed so uploads stay well under 1 MB.
 */
export async function compressImageFile(
  file: File,
  maxWidth = DEFAULT_MAX_WIDTH,
  initialQuality = DEFAULT_QUALITY,
): Promise<CompressedImageResult> {
  const originalBytes = file.size;
  if (!isCompressibleImage(file) || typeof document === 'undefined') {
    return {
      file,
      originalBytes,
      compressedBytes: originalBytes,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (!naturalW || !naturalH) {
      return {
        file,
        originalBytes,
        compressedBytes: originalBytes,
        width: 0,
        height: 0,
        wasCompressed: false,
      };
    }

    const scale = naturalW > maxWidth ? maxWidth / naturalW : 1;
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        file,
        originalBytes,
        compressedBytes: originalBytes,
        width: naturalW,
        height: naturalH,
        wasCompressed: false,
      };
    }

    // Fill crisp white background for transparent PNGs converted to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let quality = initialQuality;
    let blob = await canvasToJpegBlob(canvas, quality);

    // Step quality down gently if image is still above target max (~920 KB)
    const fallbackQualities = [0.68, 0.58, 0.48];
    for (const q of fallbackQualities) {
      if (!blob || blob.size <= TARGET_MAX_BYTES) break;
      quality = q;
      blob = await canvasToJpegBlob(canvas, quality);
    }

    if (!blob) {
      return {
        file,
        originalBytes,
        compressedBytes: originalBytes,
        width: targetW,
        height: targetH,
        wasCompressed: false,
      };
    }

    // If original JPEG was already smaller and within width bounds, keep original
    if (blob.size >= originalBytes && scale === 1 && file.type === 'image/jpeg') {
      return {
        file,
        originalBytes,
        compressedBytes: originalBytes,
        width: naturalW,
        height: naturalH,
        wasCompressed: false,
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || `photo-${Date.now()}`;
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: compressedFile.size,
      width: targetW,
      height: targetH,
      wasCompressed: true,
    };
  } catch {
    return {
      file,
      originalBytes,
      compressedBytes: originalBytes,
      width: 0,
      height: 0,
      wasCompressed: false,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatByteSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
