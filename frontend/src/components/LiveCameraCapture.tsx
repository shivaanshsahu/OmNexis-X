import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, FlipHorizontal2, RefreshCw, Trash2, Upload, Video, VideoOff } from 'lucide-react';

interface LiveCameraCaptureProps {
  file: File | null;
  onChange: (file: File | null, capturedAt?: string) => void;
}

export function LiveCameraCapture({ file, onChange }: LiveCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [camError, setCamError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [capturedAt, setCapturedAt] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => stopStream();
  }, [stopStream]);

  useEffect(() => {
    if (!file) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const startCamera = async (nextFacing: 'environment' | 'user' = facing) => {
    setCamError(null);
    stopStream();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Live camera API is not supported in this browser. Please use photo upload below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setFacing(nextFacing);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch (err) {
      setCamError(
        err instanceof Error
          ? `Camera access denied or unavailable: ${err.message}. You can still upload a photo below.`
          : 'Unable to open live camera. Please upload a photo below.',
      );
    }
  };

  const captureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const ts = new Date().toISOString();
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const snapped = new File([blob], `civix-live-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setCapturedAt(ts);
        onChange(snapped, ts);
        stopStream();
      },
      'image/jpeg',
      0.88,
    );
  };

  const flipCamera = () => {
    const next = facing === 'environment' ? 'user' : 'environment';
    void startCamera(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {!cameraOpen ? (
          <button
            type="button"
            onClick={() => void startCamera(facing)}
            className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white"
          >
            <Camera className="h-4 w-4" />
            Open Live Camera
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={captureSnapshot}
              className="inline-flex items-center gap-2 rounded-full bg-[#22C98B] px-5 py-2 text-xs font-bold text-[#080F1F] transition hover:bg-[#3adba0]"
            >
              <Video className="h-4 w-4" />
              Capture Photo
            </button>
            <button
              type="button"
              onClick={flipCamera}
              className="m3-glass-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F4F7FC]"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5 text-[#00D5FF]" />
              Flip ({facing === 'environment' ? 'Rear' : 'Front'})
            </button>
            <button
              type="button"
              onClick={stopStream}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FF5B6E]/40 bg-[#FF5B6E]/15 px-3.5 py-2 text-xs font-medium text-[#FF8C9A]"
            >
              <VideoOff className="h-3.5 w-3.5" />
              Close
            </button>
          </>
        )}

        <label className="m3-glass-pill inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs font-medium text-[#C6D3EA] hover:text-white">
          <Upload className="h-3.5 w-3.5 text-[#855BFF]" />
          Upload / Phone Camera
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null;
              if (picked) {
                const ts = new Date().toISOString();
                setCapturedAt(ts);
                onChange(picked, ts);
              }
            }}
          />
        </label>
      </div>

      {camError && (
        <p className="rounded-2xl border border-[#FFB547]/40 bg-[#FFB547]/10 px-3.5 py-2.5 text-xs text-[#FFE0A6]">
          {camError}
        </p>
      )}

      {cameraOpen && (
        <div className="m3-glass-elevated relative overflow-hidden rounded-[24px] p-2">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="aspect-video w-full rounded-[18px] bg-[#040914] object-cover"
          />
          <div className="pointer-events-none absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full border border-[#FF5B6E]/55 bg-[#080F1F]/80 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#FF8C9A]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF5B6E]" />
            LIVE VIEWFINDER
          </div>
        </div>
      )}

      {previewUrl && file && !cameraOpen && (
        <div className="m3-glass overflow-hidden rounded-[22px] p-3">
          <div className="relative overflow-hidden rounded-[16px]">
            <img
              src={previewUrl}
              alt="Captured complaint evidence"
              className="max-h-72 w-full bg-[#040914] object-cover"
            />
            <span className="absolute top-2.5 left-2.5 rounded-full border border-[#22C98B]/50 bg-[#080F1F]/80 px-2.5 py-0.5 font-mono text-[10px] text-[#52DBA7]">
              READY TO UPLOAD
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="truncate font-medium text-[#F4F7FC]">{file.name}</p>
              <p className="font-mono text-[10px] text-[#94A6C8]">
                {(file.size / 1024).toFixed(1)} KB · {file.type || 'image/jpeg'}
                {capturedAt ? ` · ${new Date(capturedAt).toLocaleTimeString('en-IN')}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void startCamera(facing)}
                className="m3-glass-pill inline-flex items-center gap-1 px-3 py-1.5 text-[11px] text-[#00D5FF]"
              >
                <RefreshCw className="h-3 w-3" /> Retake
              </button>
              <button
                type="button"
                onClick={() => {
                  setCapturedAt(null);
                  onChange(null);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#FF5B6E]/35 bg-[#FF5B6E]/12 px-3 py-1.5 text-[11px] text-[#FF8C9A]"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
