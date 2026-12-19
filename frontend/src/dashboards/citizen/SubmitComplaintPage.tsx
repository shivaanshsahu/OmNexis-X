import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileUp,
  Loader2,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDataSource } from '../../context/DataSourceContext';
import { useToast } from '../../context/ToastContext';
import { submitGrievance, type FirebaseMediaItem } from '../../services/civicService';
import { isFirebaseConfigured } from '../../services/firebase';
import {
  saveComplaintRecordToFirestore,
  uploadComplaintMediaToFirebase,
  validateMediaFile,
} from '../../services/firebaseStorage';
import type { GrievanceDetailResponse, SideOfRoad } from '../../types/contract';
import type { PriorityLevel } from '../../types/ui';
import { CATEGORY_OPTIONS, DEPARTMENT_MAP } from '../../utils/status';
import { formatDateTime } from '../../utils/format';
import { StatusBadge } from '../../components/StatusBadge';
import { LiveCameraCapture } from '../../components/LiveCameraCapture';
import { VoiceToTextButton } from '../../components/VoiceToTextButton';
import { GoogleMapLocationCard } from '../../components/GoogleMapLocationCard';
import {
  ConnectionStatusBadge,
  FirebaseStatusBadge,
} from '../../components/ConnectionStatusBadge';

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
  const [result, setResult] = useState<GrievanceDetailResponse | null>(null);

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
      setError('Backend API is offline. Reconnect the FastAPI server before submitting — no offline or fallback submission is performed.');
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
      const firebaseMediaUrls: FirebaseMediaItem[] = [];
      let uploadedViaFirebase = false;

      if (mediaFile && isFirebaseConfigured) {
        const draftId = `draft-${Date.now().toString(36)}`;
        setUploadProgress(0);
        const uploaded = await uploadComplaintMediaToFirebase(mediaFile, draftId, (pct) => {
          setUploadProgress(pct);
        });
        firebaseMediaUrls.push({
          url: uploaded.url,
          media_type: uploaded.mediaType,
          filename: uploaded.filename,
          size_bytes: uploaded.sizeBytes,
        });
        uploadedViaFirebase = true;
      }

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
        photo: !uploadedViaFirebase && mediaFile && mediaKind !== 'video' ? mediaFile : null,
        video: !uploadedViaFirebase && mediaFile && mediaKind === 'video' ? mediaFile : null,
        supporting_document: docFile,
        firebase_media_urls: firebaseMediaUrls.length > 0 ? firebaseMediaUrls : undefined,
      });

      if (isFirebaseConfigured) {
        await saveComplaintRecordToFirestore({
          id: detail.grievance.id,
          title: detail.grievance.title,
          description: detail.grievance.description,
          category: detail.grievance.category,
          department: detail.grievance.department,
          status: detail.grievance.status,
          priority: detail.grievance.priority ?? priority,
          latitude: detail.grievance.latitude,
          longitude: detail.grievance.longitude,
          gps_accuracy_m: detail.grievance.gps_accuracy_m,
          location_label: detail.grievance.location_label,
          side_of_road: detail.grievance.side_of_road,
          gate_label: detail.grievance.gate_label,
          official_lock: detail.grievance.official_lock,
          media_urls: firebaseMediaUrls.length > 0 ? firebaseMediaUrls : undefined,
          created_at: detail.grievance.created_at,
        });
      }

      setResult(detail);
      setUploadProgress(null);
      bumpDataVersion();
      notify({
        type: 'success',
        title: 'Grievance Submitted',
        message: `Processed by CIVIX AI pipeline · ID ${detail.grievance.id.slice(0, 8)}`,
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
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-auto max-w-2xl"
      >
        <div className="m3-glass-elevated gradient-border rounded-[30px] p-6 sm:p-8" style={{ borderRadius: '30px' }}>
          <div className="flex flex-wrap items-center gap-2.5 text-[#22C98B]">
            <CheckCircle2 className="h-7 w-7" />
            <h1 className="font-display text-2xl font-bold text-[#F4F7FC]">Complaint Processed Live</h1>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#080F1F]/70 p-4">
              <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Unique Complaint ID</p>
              <p className="mt-1 break-all font-mono text-xs font-bold text-[#00D5FF]">{g.id}</p>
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
                <Clock className="h-3 w-3 text-[#FFB547]" /> Estimated Next Update (Estimate)
              </p>
              <p className="mt-1 text-sm font-semibold text-[#FFC973]">
                {g.estimated_next_update ? formatDateTime(g.estimated_next_update) : 'Within 6 hours (estimate)'}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[#00D5FF]/30 bg-[#00D5FF]/8 p-4">
            <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#00D5FF] uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Real AI Intake Summary
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#C6D3EA]">{g.current_conclusion}</p>
            {g.uncertainty_note && (
              <p className="mt-1.5 text-[11px] text-[#FFE0A6]">Uncertainty note: {g.uncertainty_note}</p>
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
            Dictate via Voice-to-Text, lock your live GPS coordinates, and attach live photo or video evidence.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ConnectionStatusBadge online={backendOnline} />
          <FirebaseStatusBadge configured={isFirebaseConfigured} />
        </div>
      </div>

      {!backendOnline && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-800 dark:text-rose-200"
        >
          Submission is disabled while the FastAPI backend is unreachable. Start the server and retry — no cached or fallback submissions are accepted.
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
                    {isFirebaseConfigured
                      ? 'Uploads via Firebase Cloud Storage + Firestore'
                      : 'Uploads directly to active FastAPI server (local storage)'}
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
                {isFirebaseConfigured
                  ? 'Submitting uploads attached media to Firebase Storage, mirrors the record to Firestore, and triggers the live FastAPI multi-agent pipeline.'
                  : 'Firebase client env vars are not configured; attached media will upload directly to the active FastAPI server and trigger the live multi-agent pipeline.'}
              </p>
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
                  : 'Running AI Pipeline...'
                : 'Submit Grievance'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
