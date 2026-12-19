import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Video,
  VideoOff,
} from 'lucide-react';
import {
  MAX_IMAGE_UPLOAD_MB,
  MAX_VIDEO_UPLOAD_MB,
  validateMediaFile,
} from '../utils/mediaValidation';
import { compressImageFile, formatByteSize } from '../utils/imageCompression';

export interface CapturedMediaPayload {
  file: File | null;
  kind: 'image' | 'video' | null;
  capturedAt?: string;
}

interface LiveCameraCaptureProps {
  file: File | null;
  onChange: (file: File | null, capturedAt?: string) => void;
  onMediaChange?: (payload: CapturedMediaPayload) => void;
  uploadProgress?: number | null;
  disabled?: boolean;
}

const MAX_VIDEO_SECONDS = 60;

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isVideoFile(file: File | null): boolean {
  if (!file) return false;
  if (file.type?.toLowerCase().startsWith('video/')) return true;
  return /\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name);
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return undefined;
}

export function LiveCameraCapture({
  file,
  onChange,
  onMediaChange,
  uploadProgress = null,
  disabled = false,
}: LiveCameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const [mode, setMode] = useState<'photo' | 'video'>(isVideoFile(file) ? 'video' : 'photo');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [camError, setCamError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [capturedAt, setCapturedAt] = useState<string | null>(null);
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const emitChange = useCallback(
    (nextFile: File | null, ts?: string) => {
      onChange(nextFile, ts);
      if (onMediaChange) {
        onMediaChange({
          file: nextFile,
          kind: nextFile ? (isVideoFile(nextFile) ? 'video' : 'image') : null,
          capturedAt: ts,
        });
      }
    },
    [onChange, onMediaChange],
  );

  const clearRecordTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    clearRecordTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore stop errors on unmount
      }
    }
    recorderRef.current = null;
    setRecording(false);
    setRecordSeconds(0);
    setHasAudioTrack(false);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, [clearRecordTimer]);

  useEffect(() => {
    return () => stopStream();
  }, [stopStream]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const startCamera = async (
    nextFacing: 'environment' | 'user' = facing,
    targetMode: 'photo' | 'video' = mode,
  ) => {
    setCamError(null);
    stopStream();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Live camera API is unavailable in this browser. Use the file picker below.');
      return;
    }

    try {
      let stream: MediaStream;
      let audioActive = false;

      if (targetMode === 'video') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: true,
          });
          audioActive = stream.getAudioTracks().length > 0;
        } catch {
          // Graceful fallback to video-only when microphone permission is denied or missing
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
          setCamError('Microphone unavailable — recording video without audio.');
        }
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      }

      streamRef.current = stream;
      setHasAudioTrack(audioActive);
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
          ? `Camera access denied or unavailable: ${err.message}. You can upload an image or video file below.`
          : 'Unable to open camera. Please upload an image or video file below.',
      );
    }
  };

  const captureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const maxWidth = 1024;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const ts = new Date().toISOString();
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const snapped = new File([blob], `civix-live-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const check = validateMediaFile(snapped);
        if (check.error) {
          setCamError(check.error);
          return;
        }
        setCompressionInfo(`Resized ${canvas.width}×${canvas.height} · ${formatByteSize(snapped.size)}`);
        setCapturedAt(ts);
        emitChange(snapped, ts);
        stopStream();
      },
      'image/jpeg',
      0.78,
    );
  };

  const stopRecording = useCallback(() => {
    clearRecordTimer();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    setRecording(false);
  }, [clearRecordTimer]);

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream) return;
    if (typeof MediaRecorder === 'undefined') {
      setCamError('Video recording (MediaRecorder) is not supported in this browser. Upload a video file instead.');
      return;
    }

    setCamError((prev) => (prev?.includes('without audio') ? prev : null));
    chunksRef.current = [];

    const mimeType = pickSupportedRecorderMime();
    const options: MediaRecorderOptions = mimeType ? { mimeType } : {};
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, options);
    } catch {
      recorder = new MediaRecorder(stream);
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };

    recorder.onstop = () => {
      const actualMime = recorder.mimeType || mimeType || 'video/webm';
      const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunksRef.current, { type: actualMime });
      chunksRef.current = [];

      if (blob.size === 0) {
        setCamError('Recording ended with empty data. Please try again.');
        stopStream();
        return;
      }

      const recorded = new File([blob], `civix-video-${Date.now()}.${ext}`, {
        type: actualMime.split(';')[0] || `video/${ext}`,
      });
      const check = validateMediaFile(recorded);
      if (check.error) {
        setCamError(check.error);
        stopStream();
        return;
      }

      const ts = new Date().toISOString();
      setCapturedAt(ts);
      emitChange(recorded, ts);
      stopStream();
    };

    recorderRef.current = recorder;
    setRecordSeconds(0);
    setRecording(true);
    recorder.start(250);

    timerRef.current = window.setInterval(() => {
      setRecordSeconds((prev) => {
        const next = prev + 1;
        if (next >= MAX_VIDEO_SECONDS) {
          stopRecording();
          return MAX_VIDEO_SECONDS;
        }
        return next;
      });
    }, 1000);
  };

  const handleFileInput = async (picked: File | null) => {
    if (!picked) return;
    setCamError(null);
    setCompressionInfo(null);
    const check = validateMediaFile(picked);
    // Allow large raw images (> 4 MB) to be auto-compressed via Canvas first
    if (check.error && check.kind === 'video') {
      setCamError(check.error);
      return;
    }
    const ts = new Date().toISOString();
    if (check.kind === 'video') {
      setMode('video');
      setCapturedAt(ts);
      emitChange(picked, ts);
      return;
    }

    setCompressing(true);
    try {
      const comp = await compressImageFile(picked, 1024, 0.78);
      const finalCheck = validateMediaFile(comp.file);
      if (finalCheck.error) {
        setCamError(finalCheck.error);
        return;
      }
      setMode('photo');
      setCompressionInfo(
        comp.wasCompressed
          ? `Compressed ${formatByteSize(comp.originalBytes)} → ${formatByteSize(comp.compressedBytes)}${comp.width ? ` (${comp.width}×${comp.height})` : ''}`
          : null,
      );
      setCapturedAt(ts);
      emitChange(comp.file, ts);
    } finally {
      setCompressing(false);
    }
  };

  const switchMode = (nextMode: 'photo' | 'video') => {
    if (nextMode === mode) return;
    setCamError(null);
    if (cameraOpen) stopStream();
    setMode(nextMode);
  };

  const flipCamera = () => {
    const next = facing === 'environment' ? 'user' : 'environment';
    void startCamera(next, mode);
  };

  const fileIsVideo = isVideoFile(file);

  return (
    <div className="space-y-3.5">
      {/* Mode Switcher Tabs: Photo | Video */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Capture mode"
          className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'photo'}
            disabled={disabled || recording}
            onClick={() => switchMode('photo')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              mode === 'photo'
                ? 'bg-[#1D4ED8] text-white shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Photo
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'video'}
            disabled={disabled || recording}
            onClick={() => switchMode('video')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              mode === 'video'
                ? 'bg-[#1D4ED8] text-white shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            Video
          </button>
        </div>
        <span className="font-mono text-[10px] text-[var(--ink-muted)]">
          Images &le; {MAX_IMAGE_UPLOAD_MB} MB · Video &le; {MAX_VIDEO_UPLOAD_MB} MB (max {MAX_VIDEO_SECONDS}s clip)
        </span>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        {!cameraOpen ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => void startCamera(facing, mode)}
            className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {mode === 'photo' ? <Camera className="h-4 w-4" /> : <Video className="h-4 w-4" />}
            {mode === 'photo' ? 'Open Live Camera' : 'Open Video Recorder'}
          </button>
        ) : (
          <>
            {mode === 'photo' ? (
              <button
                type="button"
                onClick={captureSnapshot}
                className="inline-flex items-center gap-2 rounded-full bg-[#059669] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#047857]"
              >
                <Camera className="h-4 w-4" />
                Capture Photo
              </button>
            ) : !recording ? (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center gap-2 rounded-full bg-[#DC2626] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#B91C1C]"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-white" />
                Start Recording
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-full bg-[#DC2626] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#B91C1C]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop ({formatTimer(recordSeconds)} / {formatTimer(MAX_VIDEO_SECONDS)})
              </button>
            )}

            {!recording && (
              <button
                type="button"
                onClick={flipCamera}
                className="m3-glass-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)]"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
                Flip ({facing === 'environment' ? 'Rear' : 'Front'})
              </button>
            )}

            <button
              type="button"
              onClick={stopStream}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              <VideoOff className="h-3.5 w-3.5" />
              Close
            </button>
          </>
        )}

        <label
          className={`m3-glass-pill inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] ${
            disabled || recording ? 'pointer-events-none opacity-50' : 'cursor-pointer'
          }`}
        >
          <Upload className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#38BDF8]" />
          {compressing ? 'Compressing...' : 'Upload Image or Video'}
          <input
            type="file"
            accept="image/*,video/*"
            disabled={disabled || recording || compressing}
            className="hidden"
            onChange={(e) => {
              void handleFileInput(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {camError && (
        <p
          role="alert"
          className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
        >
          {camError}
        </p>
      )}

      {/* Live Viewfinder */}
      {cameraOpen && (
        <div className="m3-glass-elevated relative overflow-hidden rounded-[22px] p-2">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="aspect-video w-full rounded-[16px] bg-slate-950 object-cover"
          />
          <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-slate-950/80 px-2.5 py-1 font-mono text-[10px] font-semibold text-rose-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
              {recording ? `REC ${formatTimer(recordSeconds)}` : mode === 'video' ? 'VIDEO READY' : 'LIVE VIEWFINDER'}
            </span>
            {mode === 'video' && (
              <span className="rounded-full bg-slate-950/75 px-2.5 py-1 font-mono text-[10px] text-slate-200">
                {hasAudioTrack ? 'Audio ON' : 'Video Only'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Media Preview */}
      {previewUrl && file && !cameraOpen && (
        <div className="m3-glass overflow-hidden rounded-[22px] p-3">
          <div className="relative overflow-hidden rounded-[16px] bg-slate-950">
            {fileIsVideo ? (
              <video
                src={previewUrl}
                controls
                preload="metadata"
                className="max-h-80 w-full bg-black object-contain"
              />
            ) : (
              <img
                src={previewUrl}
                alt="Captured complaint evidence"
                className="max-h-72 w-full object-cover"
              />
            )}
            <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-full border border-emerald-400/50 bg-slate-950/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
              {fileIsVideo ? 'VIDEO READY' : 'PHOTO READY'}
            </span>
          </div>

          {typeof uploadProgress === 'number' && uploadProgress >= 0 && uploadProgress < 100 && (
            <div className="mt-3 space-y-1">
              <div className="flex items-center justify-between font-mono text-[10px] text-[var(--ink-secondary)]">
                <span>Uploading to cloud storage...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                <div
                  className="h-full rounded-full bg-[#1D4ED8] transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(0, uploadProgress))}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="truncate font-medium text-[var(--ink-primary)]">{file.name}</p>
              <p className="font-mono text-[10px] text-[var(--ink-muted)]">
                {file.size >= 1024 * 1024
                  ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                  : `${(file.size / 1024).toFixed(1)} KB`}{' '}
                · {file.type || (fileIsVideo ? 'video/mp4' : 'image/jpeg')}
                {capturedAt ? ` · ${new Date(capturedAt).toLocaleTimeString('en-IN')}` : ''}
              </p>
              {compressionInfo && (
                <p className="mt-0.5 font-mono text-[10px] text-[#52DBA7]">{compressionInfo}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => void startCamera(facing, fileIsVideo ? 'video' : 'photo')}
                className="m3-glass-pill inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium text-[#1D4ED8] dark:text-[#38BDF8]"
              >
                <RefreshCw className="h-3 w-3" /> Retake
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setCapturedAt(null);
                  setCompressionInfo(null);
                  emitChange(null);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-300"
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
