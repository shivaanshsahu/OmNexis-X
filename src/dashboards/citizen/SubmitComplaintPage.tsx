import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileUp,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { submitGrievance } from '../../services/civicService';
import { compressImageFile, formatByteSize } from '../../utils/imageCompression';
import { validateMediaFile } from '../../utils/mediaValidation';
import type { GrievanceDetailResponse, SideOfRoad } from '../../types/contract';
import type { PriorityLevel } from '../../types/ui';
import { CATEGORY_OPTIONS, DEPARTMENT_MAP, formatCategory } from '../../utils/status';
import { formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { PriorityBadge } from '../../components/PriorityBadge';
import { ImageVerificationBadge } from '../../components/ImageVerificationBadge';
import { LiveCameraCapture } from '../../components/LiveCameraCapture';
import { VoiceToTextButton } from '../../components/VoiceToTextButton';
import { GoogleMapLocationCard } from '../../components/GoogleMapLocationCard';

const STEPS = ['Voice & Details', 'Live GPS & Google Map', 'Photo / Video & Contact', 'Review & Submit'];

export function SubmitComplaintPage() {
  const { session } = useAuth();
  const { backendOnline, bumpDataVersion } = useDataSource();
  const { notify } = useToast();

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('school_zone_waterlogging');
  const [priority, setPriority] = useState<PriorityLevel>('HIGH');
  const [locationLabel, setLocationLabel] = useState('');
  const [latitude, setLatitude] = useState(18.52043);
  const [longitude, setLongitude] = useState(73.856744);
  const [accuracyM, setAccuracyM] = useState(10);
  const [sideOfRoad, setSideOfRoad] = useState<SideOfRoad>('UNCERTAIN');
  const [gateLabel, setGateLabel] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaKind, setMediaKind] = useState<'image' | 'video' | null>(null);
  const [capturedAt, setCapturedAt] = useState<string | undefined>(undefined);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [contactEmail, setContactEmail] = useState(session?.email ?? '');
  const [contactPhone, setContactPhone] = useState(session?.phone ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pipelineStage, setPipelineStage] = useState(0);
  const [inlinePreviewUrl, setInlinePreviewUrl] = useState<string | null>(null);
  const [inlineCompressionNote, setInlineCompressionNote] = useState<string | null>(null);
  const [result, setResult] = useState<GrievanceDetailResponse | null>(null);

  const hasImageAttachment = Boolean(mediaFile && mediaKind !== 'video');
  const liveAgentStages = hasImageAttachment
    ? [
        'Vision Agent analyzing image...',
        'Intake Agent categorizing issue...',
        'Priority Agent ranking severity...',
        'Routing Agent creating plan...',
      ]
    : [
        'Intake Agent categorizing issue...',
        'Priority Agent ranking severity...',
        'Routing Agent creating plan...',
      ];

  useEffect(() => {
    if (!mediaFile || mediaKind === 'video') {
      setInlinePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(mediaFile);
    setInlinePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [mediaFile, mediaKind]);

  useEffect(() => {
    if (!submitting) {
      setPipelineStage(0);
      return;
    }
    const maxIdx = liveAgentStages.length - 1;
    setPipelineStage(0);
    const id = window.setInterval(() => {
      setPipelineStage((prev) => (prev < maxIdx ? prev + 1 : prev));
    }, 1800);
    return () => window.clearInterval(id);
  }, [submitting, liveAgentStages.length]);

  const handleQuickPhotoPick = async (picked: File | null) => {
    if (!picked) return;
    setError(null);
    setInlineCompressionNote(null);
    const check = validateMediaFile(picked);
    if (check.kind === 'video') {
      setError('Use Step 3 below for video uploads. This quick box accepts photos (JPG/PNG/WebP).');
      return;
    }
    const comp = await compressImageFile(picked, 1024, 0.78);
    const postCheck = validateMediaFile(comp.file);
    if (postCheck.error) {
      setError(postCheck.error);
      return;
    }
    setMediaFile(comp.file);
    setMediaKind('image');
    setCapturedAt(new Date().toISOString());
    setInlineCompressionNote(
      comp.wasCompressed
        ? `Optimized ${formatByteSize(comp.originalBytes)} → ${formatByteSize(comp.compressedBytes)}`
        : formatByteSize(comp.compressedBytes),
    );
  };

  const validateStep = (s: number): boolean => {
    setError(null);
    if (s === 0) {
      if (title.trim().length < 6) {
        setError('Please enter or dictate a descriptive title (at least 6 characters).');
        return false;
      }
      if (description.trim().length < 15) {
        setError('Please describe or dictate the civic issue in at least 15 characters.');
        return false;
      }
    }
    return true;
  };

  const next = () => {
    if (validateStep(step)) setStep((v) => Math.min(3, v + 1));
  };

  const handleSubmit = async () => {
    if (!backendOnline) {
      setError('API endpoint is offline. Reconnect before submitting — no offline or fallback submission is performed.');
      return;
    }
    if (!validateStep(0)) return setStep(0);
    if (mediaFile) {
      const check = validateMediaFile(mediaFile);
      if (check.error) {
        setError(check.error);
        return setStep(2);
      }
    }

    setSubmitting(true);
    setUploadProgress(null);
    setError(null);
    try {
      const detail = await submitGrievance({
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        latitude,
        longitude,
        gps_accuracy_m: accuracyM,
        location_label: locationLabel.trim(),
        side_of_road: sideOfRoad,
        gate_label: gateLabel.trim() || undefined,
        caption: caption.trim() || undefined,
        captured_at: capturedAt,
        contact_email: contactEmail.trim() || undefined,
        contact_phone: contactPhone.trim() || undefined,
        photo: mediaFile && mediaKind !== 'video' ? mediaFile : null,
        video: mediaFile && mediaKind === 'video' ? mediaFile : null,
        supporting_document: docFile,
      });

      setResult(detail);
      setUploadProgress(null);
      bumpDataVersion();
      notify({
        type: 'success',
        title: 'Complaint Submitted',
        message: `Reference #${detail.grievance.id.slice(0, 8).toUpperCase()} has been routed for review.`,
      });
    } catch (err) {
      setUploadProgress(null);
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    const g = result.grievance;
    const dept = DEPARTMENT_MAP[g.department];
    const ai = g.ai_analysis ?? {};
    const imgStatus =
      ai.image_verification_status ?? ai.image_verification?.status ?? null;
    const imgLabel =
      ai.image_verification_label ?? ai.image_verification?.label ?? null;
    const friendlyNote =
      ai.citizen_update ||
      ai.summary ||
      g.current_conclusion ||
      'Your complaint has been received and assigned to the right department.';
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-auto max-w-2xl"
      >
        <div className="m3-glass-elevated gradient-border rounded-[30px] p-6 sm:p-8" style={{ borderRadius: '30px' }}>
          <div className="flex flex-wrap items-center gap-2.5 text-[#22C98B]">
            <CheckCircle2 className="h-7 w-7" />
            <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Complaint Submitted</h1>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {g.priority && <PriorityBadge priority={g.priority} />}
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-[#C6D3EA]">
              {formatCategory(g.category)}
            </span>
            {imgStatus && (
              <ImageVerificationBadge
                status={imgStatus}
                label={imgLabel}
                audience="citizen"
              />
            )}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#080F1F]/70 p-4">
              <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Reference ID</p>
              <p className="mt-1 font-mono text-sm font-bold text-[#00D5FF]">
                #{g.id.slice(0, 8).toUpperCase()}
              </p>
            </div>
            <div className="rounded-2xl bg-[#080F1F]/70 p-4">
              <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Current Status</p>
              <div className="mt-1.5"><StatusBadge status={g.status} pulse /></div>
            </div>
            <div className="rounded-2xl bg-[#080F1F]/70 p-4">
              <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Assigned Department</p>
              <p className="mt-1 text-sm font-semibold text-[#F4F7FC]">{dept?.name ?? g.department}</p>
            </div>
            <div className="rounded-2xl bg-[#080F1F]/70 p-4">
              <p className="flex items-center gap-1 font-mono text-[10px] text-[#94A6C8] uppercase">
                <Clock className="h-3 w-3 text-[#FFB547]" /> Estimated Response Window
              </p>
              <p className="mt-1 text-sm font-semibold text-[#FFC973]">
                {ai.sla_label || (g.estimated_next_update ? formatDateTime(g.estimated_next_update) : 'Within 48 hours (estimate)')}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[#00D5FF]/30 bg-[#00D5FF]/8 p-4">
            <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#00D5FF] uppercase">
              <Sparkles className="h-3.5 w-3.5" /> What Happens Next
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#C6D3EA]">
              {friendlyNote}
            </p>
            {ai.image_match_note && imgStatus !== 'NO_PHOTO' && (
              <p className="mt-1.5 text-[11px] text-[#9BE6CA]">
                Photo check: {ai.image_match_note}
              </p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#080F1F]/60 px-4 py-2.5 font-mono text-[11px] text-[#4CE1FF]">
            <span>GPS: {g.latitude.toFixed(6)}, {g.longitude.toFixed(6)}</span>
            <a
              href={`https://www.google.com/maps?q=${g.latitude.toFixed(6)},${g.longitude.toFixed(6)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-white"
            >
              Open in Google Maps
            </a>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={`/citizen/track/${g.id}`} className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white">
              Track Lifecycle <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to={`/citizen/complaints/${g.id}`} className="m3-glass-pill px-5 py-2.5 text-xs font-medium text-[#F4F7FC]">
              Open Case Details
            </Link>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setStep(0);
                setTitle('');
                setDescription('');
                setMediaFile(null);
                setMediaKind(null);
                setUploadProgress(null);
                setDocFile(null);
                setInlineCompressionNote(null);
              }}
              className="px-4 py-2.5 text-xs font-medium text-[#94A6C8] hover:text-white"
            >
              Submit Another
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)]">Submit New Complaint</h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Describe the issue (or use voice-to-text), add a location pin, and attach optional photos or video.
          </p>
        </div>
      </div>

      {!backendOnline && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-800 dark:text-rose-200"
        >
          We are temporarily unable to reach the server. Please try submitting again in a moment.
        </div>
      )}

      {/* Step Indicator */}
      <div className="m3-glass flex items-center justify-between gap-2 overflow-x-auto rounded-[26px] p-4">
        {STEPS.map((label, idx) => {
          const done = idx < step;
          const active = idx === step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => idx <= step && setStep(idx)}
              className="flex min-w-[140px] flex-1 items-center gap-2.5 text-left"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold transition ${
                  done
                    ? 'border-[#22C98B] bg-[#22C98B]/20 text-[#22C98B]'
                    : active
                      ? 'border-[#00D5FF] bg-[#00D5FF]/20 text-[#00D5FF] shadow-[0_0_16px_rgba(0,213,255,0.4)]'
                      : 'border-white/15 bg-[#080F1F] text-[#94A6C8]'
                }`}
              >
                {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
              </span>
              <div>
                <p className="font-mono text-[9px] text-[#94A6C8] uppercase">Step {idx + 1}</p>
                <p className={`text-xs font-semibold ${active || done ? 'text-[#F4F7FC]' : 'text-[#94A6C8]'}`}>
                  {label}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="m3-glass rounded-[28px] p-6">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div key="s0" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="space-y-4">
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[#C6D3EA]">Complaint Title *</label>
                  <VoiceToTextButton
                    label="Dictate Title"
                    onTranscript={(t) => setTitle((prev) => (prev ? `${prev} ${t}` : t))}
                  />
                </div>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Type or dictate: e.g., Standing water blocking St. Xavier school gate"
                  className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/80 px-4 py-2.5 text-sm text-[#F4F7FC] outline-none focus:border-[#00D5FF]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/80 px-4 py-2.5 text-sm text-[#F4F7FC]"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">Reported Urgency</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                    className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/80 px-4 py-2.5 text-sm text-[#F4F7FC]"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical Safety Hazard</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-[#C6D3EA]">Complaint Description *</label>
                  <VoiceToTextButton
                    label="Voice to Text"
                    onTranscript={(t) => setDescription((prev) => (prev ? `${prev} ${t}` : t))}
                  />
                </div>
                <textarea
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Type or click Voice to Text and describe what you see, when it started, and any impact..."
                  className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/80 p-4 text-sm text-[#F4F7FC] outline-none focus:border-[#00D5FF]"
                />
              </div>

              {/* Quick Photo Upload (synced with Step 3 media state; auto-compressed ≤ 1 MB) */}
              <div className="rounded-2xl border border-dashed border-white/18 bg-[#080F1F]/55 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {inlinePreviewUrl ? (
                      <img
                        src={inlinePreviewUrl}
                        alt="Attached complaint preview"
                        className="h-12 w-12 shrink-0 rounded-xl border border-white/15 object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#00D5FF]/25 bg-[#00D5FF]/10 text-[#00D5FF]">
                        <ImagePlus className="h-4.5 w-4.5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#F4F7FC]">
                        {mediaFile && mediaKind !== 'video'
                          ? mediaFile.name
                          : 'Add Photo (Optional)'}
                      </p>
                      <p className="text-[11px] text-[#94A6C8]">
                        {inlineCompressionNote
                          ? inlineCompressionNote
                          : 'Auto-resized to max 1024px (under 1 MB) for fast upload.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <label className="m3-glass-pill cursor-pointer px-3.5 py-1.5 text-[11px] font-medium text-[#7BE9FF] hover:text-white">
                      {mediaFile && mediaKind !== 'video' ? 'Change' : 'Choose Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleQuickPhotoPick(e.target.files?.[0] ?? null);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {mediaFile && mediaKind !== 'video' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMediaFile(null);
                          setMediaKind(null);
                          setInlineCompressionNote(null);
                        }}
                        aria-label="Remove attached photo"
                        className="inline-flex items-center gap-1 rounded-full border border-[#FF5B6E]/35 bg-[#FF5B6E]/12 px-2.5 py-1.5 text-[11px] font-medium text-[#FF8C9A]"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div key="s1" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#C6D3EA]">
                  Street / Landmark Description
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-[#16D6B0]" />
                  <input
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="Auto-filled on Live GPS or type landmark"
                    className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/80 py-2.5 pr-4 pl-10 text-sm text-[#F4F7FC]"
                  />
                </div>
              </div>

              <GoogleMapLocationCard
                latitude={latitude}
                longitude={longitude}
                accuracyM={accuracyM}
                locationLabel={locationLabel}
                onChangeCoords={(lat, lng, acc) => {
                  setLatitude(lat);
                  setLongitude(lng);
                  if (acc !== undefined) setAccuracyM(acc);
                }}
                onChangeLabel={setLocationLabel}
              />

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] text-[#94A6C8]">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={latitude}
                    onChange={(e) => setLatitude(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/12 bg-[#080F1F] px-3 py-2 font-mono text-xs text-[#F4F7FC]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#94A6C8]">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={longitude}
                    onChange={(e) => setLongitude(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/12 bg-[#080F1F] px-3 py-2 font-mono text-xs text-[#F4F7FC]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#94A6C8]">Side of Road (Optional)</label>
                  <select
                    value={sideOfRoad}
                    onChange={(e) => setSideOfRoad(e.target.value as SideOfRoad)}
                    className="w-full rounded-xl border border-white/12 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
                  >
                    {['UNCERTAIN', 'NORTH', 'SOUTH', 'EAST', 'WEST', 'SIDE_A', 'SIDE_B'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#94A6C8]">Gate Label (Optional)</label>
                  <input
                    value={gateLabel}
                    onChange={(e) => setGateLabel(e.target.value)}
                    placeholder="Won't block if blank"
                    className="w-full rounded-xl border border-white/12 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="s2" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="space-y-4">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
                    Live Photo / Video Capture or Media Upload
                  </h3>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Optional photo or video (max 4 MB)
                  </span>
                </div>
                <LiveCameraCapture
                  file={mediaFile}
                  uploadProgress={uploadProgress}
                  disabled={submitting}
                  onChange={(f, ts) => {
                    setMediaFile(f);
                    setCapturedAt(ts);
                  }}
                  onMediaChange={({ file, kind, capturedAt: ts }) => {
                    setMediaFile(file);
                    setMediaKind(kind);
                    setCapturedAt(ts);
                  }}
                />
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#080F1F]/65 px-4 py-5 text-center transition hover:bg-white/6">
                <FileUp className="mb-1.5 h-5 w-5 text-[#855BFF]" />
                <span className="text-xs font-semibold text-[#F4F7FC]">
                  {docFile ? docFile.name : 'Optional Supporting Document (PDF / TXT)'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                />
              </label>

              <input
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Photo caption (e.g., Water pooling right beside North Gate wall)"
                className="w-full rounded-2xl border border-white/15 bg-[#080F1F]/80 px-4 py-2.5 text-sm text-[#F4F7FC]"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Contact Email"
                  className="rounded-2xl border border-white/15 bg-[#080F1F]/80 px-4 py-2.5 text-sm text-[#F4F7FC]"
                />
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Contact Phone"
                  className="rounded-2xl border border-white/15 bg-[#080F1F]/80 px-4 py-2.5 text-sm text-[#F4F7FC]"
                />
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="s3" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="space-y-4">
              <h3 className="font-display text-base font-semibold text-[#F4F7FC]">Review Live Submission</h3>
              <div className="grid gap-3 rounded-2xl border border-white/10 bg-[#080F1F]/65 p-4 text-xs sm:grid-cols-2">
                <div><span className="text-[#94A6C8]">Title:</span> <strong className="text-[#F4F7FC]">{title}</strong></div>
                <div><span className="text-[#94A6C8]">Category:</span> <strong className="text-[#F4F7FC]">{category}</strong></div>
                <div><span className="text-[#94A6C8]">Google Map Coords:</span> <span className="font-mono text-[#4CE1FF]">{latitude.toFixed(6)}, {longitude.toFixed(6)} (±{accuracyM}m)</span></div>
                <div><span className="text-[#94A6C8]">Road Side / Gate:</span> <span className="text-[#F4F7FC]">{sideOfRoad} / {gateLabel || 'Omitted (non-blocking)'}</span></div>
                <div>
                  <span className="text-[var(--ink-muted)]">Evidence Media:</span>{' '}
                  <span className="text-[var(--ink-primary)]">
                    {mediaFile
                      ? `${mediaKind === 'video' ? 'Video' : 'Photo'} · ${mediaFile.name} (${
                          mediaFile.size >= 1024 * 1024
                            ? `${(mediaFile.size / (1024 * 1024)).toFixed(2)} MB`
                            : `${(mediaFile.size / 1024).toFixed(1)} KB`
                        })`
                      : 'None attached'}
                  </span>
                </div>
                <div><span className="text-[#94A6C8]">Contact:</span> <span className="text-[#F4F7FC]">{contactEmail || '—'}</span></div>
                <div className="sm:col-span-2 text-[#C6D3EA]">{description}</div>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Your complaint will be routed automatically and reviewed by municipal staff.
              </p>

              {submitting && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl border border-[#00D5FF]/35 bg-[#00D5FF]/8 p-4"
                >
                  <p className="mb-2.5 flex items-center gap-2 font-mono text-[10px] font-semibold text-[#00D5FF] uppercase">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Processing Your Complaint
                  </p>
                  <div className="space-y-2">
                    {liveAgentStages.map((stageLabel, idx) => {
                      const done = idx < pipelineStage;
                      const active = idx === pipelineStage;
                      return (
                        <div
                          key={stageLabel}
                          className="flex items-center gap-2.5 text-xs"
                        >
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C98B]" />
                          ) : active ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#00D5FF]" />
                          ) : (
                            <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25" />
                          )}
                          <span
                            className={
                              done
                                ? 'text-[#52DBA7]'
                                : active
                                  ? 'font-semibold text-[#F4F7FC]'
                                  : 'text-[#94A6C8]'
                            }
                          >
                            {stageLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <p className="mt-4 rounded-2xl border border-[#FF5B6E]/35 bg-[#FF5B6E]/10 px-3.5 py-2.5 text-xs text-[#FF8C9A]">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
          <button
            type="button"
            disabled={step === 0 || submitting}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="m3-glass-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#C6D3EA] disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={next}
              className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
            >
              Continue <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || !backendOnline}
              onClick={() => void handleSubmit()}
              className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {submitting
                ? uploadProgress !== null
                  ? `Uploading (${uploadProgress}%)...`
                  : 'Submitting Complaint...'
                : 'Submit Complaint'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
