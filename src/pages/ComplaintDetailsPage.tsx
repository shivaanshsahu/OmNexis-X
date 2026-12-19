import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Compass,
  Copy,
  Cpu,
  MapPin,
  MessageSquareText,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UploadCloud,
  User,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDataSource } from '../context/DataSourceContext';
import { useToast } from '../context/ToastContext';
import { useGrievanceDetail } from '../hooks/useGrievanceDetail';
import { apiClient } from '../services/api';
import {
  acceptGrievance,
  confirmResolution,
  rejectGrievance,
  rerunMultiAgents,
  submitAdminDecision,
  submitCompletionEvidence,
  submitDispute,
  submitProgress,
} from '../services/civicService';
import type {
  AdminAction,
  Department,
  DraftCitizenUpdateResponse,
  SideOfRoad,
} from '../types/contract';
import { DEPARTMENTS, DEPARTMENT_MAP, formatCategory } from '../utils/status';
import { formatConfidence, formatCoords, formatDateTime } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';
import { PriorityBadge } from '../components/PriorityBadge';
import { ImageVerificationBadge } from '../components/ImageVerificationBadge';
import { AgentTraceDrawer } from '../components/AgentTraceDrawer';
import { VerifyResolutionModal } from '../components/VerifyResolutionModal';
import { OfficialLockBanner } from '../components/OfficialLockBanner';
import { MapView } from '../components/MapView';
import { EvidenceCompare } from '../components/EvidenceCompare';
import { ActivityTimeline, type TimelineEntry } from '../components/ActivityTimeline';
import { TrackingPipeline } from '../components/TrackingPipeline';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { Modal } from '../components/Modal';
import { ConnectionStatusBadge } from '../components/ConnectionStatusBadge';
import { RefreshButton } from '../components/RefreshButton';

type BottomTab = 'all' | 'department' | 'evidence' | 'ai' | 'disputes' | 'audit';

export function ComplaintDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const { backendOnline, bumpDataVersion } = useDataSource();
  const { notify } = useToast();
  const { detail, setDetail, loading, error, reload } = useGrievanceDetail(id);

  const [tab, setTab] = useState<BottomTab>('all');
  const [busy, setBusy] = useState(false);

  // Action modals
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [progressOpen, setProgressOpen] = useState(false);
  const [progressNote, setProgressNote] = useState('');
  const [progressFile, setProgressFile] = useState<File | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [evidenceNote, setEvidenceNote] = useState('');
  const [evidenceSide, setEvidenceSide] = useState<SideOfRoad>('NORTH');
  const [evidenceGate, setEvidenceGate] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeText, setDisputeText] = useState('');
  const [disputeSide, setDisputeSide] = useState<SideOfRoad>('SOUTH');
  const [disputeGate, setDisputeGate] = useState('');
  const [disputeFile, setDisputeFile] = useState<File | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminAction, setAdminAction] = useState<AdminAction>('SPLIT_NEW_CASE');
  const [adminRationale, setAdminRationale] = useState('');
  const [targetDept, setTargetDept] = useState<Department>('stormwater_drainage');
  const [splitEvidenceId, setSplitEvidenceId] = useState('');
  const [overrideDispute, setOverrideDispute] = useState(false);
  const [verifyAiOpen, setVerifyAiOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftResult, setDraftResult] = useState<DraftCitizenUpdateResponse | null>(null);
  const [draftText, setDraftText] = useState('');
  const [checklistBusy, setChecklistBusy] = useState(false);

  if (loading) return <LoadingState variant="detail" />;
  if (error || !detail) {
    return (
      <ErrorState
        title="Case Not Found"
        message={error ?? 'Unable to load this grievance record.'}
        onRetry={() => void reload()}
      />
    );
  }

  const g = detail.grievance;
  const ai = g.ai_analysis ?? {};
  const imgVer = ai.image_verification ?? null;
  const imgStatus = ai.image_verification_status ?? imgVer?.status ?? null;
  const imgLabel = ai.image_verification_label ?? imgVer?.label ?? null;
  const initialImageEv = detail.evidence_uploads.find(
    (ev) => ev.mime_type?.startsWith('image/'),
  );
  const initialImageUrl = initialImageEv
    ? initialImageEv.storage_url && /^https?:\/\//i.test(initialImageEv.storage_url)
      ? initialImageEv.storage_url
      : apiClient.getEvidenceFileUrl(initialImageEv.id)
    : null;
  const dept = DEPARTMENT_MAP[g.department];
  const openDisputes = detail.disputes.filter(
    (d) => d.status === 'OPEN' || d.status === 'UNDER_ADMIN_REVIEW',
  );
  const role = session?.role ?? 'CITIZEN';
  const isCitizen = role === 'CITIZEN';
  const backPath =
    role === 'CITIZEN'
      ? '/citizen/complaints'
      : role === 'DEPARTMENT_OFFICIAL'
        ? '/department/complaints'
        : '/admin/complaints';
  const displayCaseId = isCitizen ? `#${g.id.slice(0, 8).toUpperCase()}` : g.id;

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      bumpDataVersion();
    } catch (err) {
      notify({
        type: 'error',
        title: 'Action Blocked',
        message: err instanceof Error ? err.message : 'Unable to execute action.',
      });
    } finally {
      setBusy(false);
    }
  };

  // Build unified activity timeline
  const timelineItems: TimelineEntry[] = [
    ...detail.audit_logs.map((l) => ({
      id: `aud-${l.id}`,
      title: l.action.replace(/_/g, ' '),
      description: l.rationale || `${l.from_status ?? '—'} → ${l.to_status ?? '—'}`,
      timestamp: l.created_at,
      actor: `${l.actor_id} (${l.actor_role})`,
      role: l.actor_role,
      badge: l.to_status ?? undefined,
      tone:
        l.actor_role === 'ADMINISTRATOR'
          ? ('amber' as const)
          : l.action.includes('DISPUTE') || l.action.includes('REJECT')
            ? ('red' as const)
            : l.action.includes('COMPLETION')
              ? ('green' as const)
              : ('blue' as const),
    })),
    ...(isCitizen
      ? []
      : detail.agent_traces.map((t) => ({
          id: `trc-${t.id}`,
          title: `${t.agent_name} · ${t.phase}`,
          description: t.summary,
          timestamp: t.created_at,
          actor: `${t.agent_name} (${t.endpoint_type})`,
          role: 'SYSTEM_GUARD',
          badge: t.fallback_used ? 'FALLBACK' : t.confidence_score ? `${Math.round(t.confidence_score * 100)}%` : undefined,
          tone: t.fallback_used ? ('amber' as const) : ('cyan' as const),
          meta: `key: ${t.key_alias}${t.latency_ms ? ` · ${t.latency_ms}ms` : ''}`,
        }))),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const citizenUpdates: TimelineEntry[] = [
    {
      id: 'cit-submitted',
      title: 'Complaint Submitted',
      description: g.title,
      timestamp: g.created_at,
      tone: 'blue' as const,
      badge: 'RECEIVED',
    },
    ...(g.dept_ack_status === 'ACCEPTED'
      ? [
          {
            id: 'cit-accepted',
            title: 'Accepted by Municipal Team',
            description: `Assigned to ${dept?.name ?? g.department}.`,
            timestamp: g.updated_at,
            tone: 'cyan' as const,
            badge: 'IN PROGRESS',
          },
        ]
      : []),
    ...(g.official_decision_at
      ? [
          {
            id: 'cit-decision',
            title: g.status === 'CLOSED' ? 'Verified & Resolved' : 'Official Update',
            description: g.official_decision_note ?? `Status updated to ${g.status.replace(/_/g, ' ')}.`,
            timestamp: g.official_decision_at,
            tone: g.status === 'CLOSED' ? ('green' as const) : ('amber' as const),
            badge: g.status.replace(/_/g, ' '),
          },
        ]
      : []),
    ...detail.disputes.map((d) => ({
      id: `cit-disp-${d.id}`,
      title: 'Review / Dispute Submitted',
      description: d.summary,
      timestamp: d.created_at,
      tone: 'red' as const,
      badge: d.status.replace(/_/g, ' '),
    })),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const deptTimeline = timelineItems.filter(
    (x) => x.actor?.includes('DEPARTMENT_OFFICIAL') || x.title.includes('DEPT'),
  );
  const availableTabs: Array<[BottomTab, string]> = isCitizen
    ? [
        ['all', `Updates (${citizenUpdates.length})`],
        ['evidence', `Photos & Media (${detail.evidence_uploads.length})`],
        ['disputes', `Review Requests (${detail.disputes.length})`],
      ]
    : [
        ['all', `All Activity (${timelineItems.length})`],
        ['department', `Dept Updates (${deptTimeline.length})`],
        ['evidence', `Evidence (${detail.evidence_uploads.length})`],
        ['ai', `AI Traces (${detail.agent_traces.length})`],
        ['disputes', `Disputes (${detail.disputes.length})`],
        ['audit', `Official Audit (${detail.audit_logs.length})`],
      ];
  const activeTab: BottomTab = availableTabs.some(([k]) => k === tab) ? tab : 'all';

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A6C8] hover:text-[#00D5FF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Cases
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-sm font-bold text-[#00D5FF]">{displayCaseId}</span>
            <StatusBadge status={g.status} pulse />
            {g.priority && <PriorityBadge priority={g.priority} />}
            {!isCitizen && <ConnectionStatusBadge online={backendOnline} />}
            {!isCitizen && g.parent_grievance_id && (
              <Link
                to={`${backPath}/${g.parent_grievance_id}`}
                className="rounded-full border border-[#855BFF]/35 bg-[#855BFF]/15 px-2.5 py-0.5 font-mono text-[10px] text-[#AE91FF]"
              >
                Split from {g.parent_grievance_id}
              </Link>
            )}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#F4F7FC] sm:text-3xl">
            {g.title}
          </h1>
        </div>

        <RefreshButton onRefresh={() => reload()} label="Refresh Case" />
      </div>

      {/* Main 2-column split: LEFT (Complaint & Evidence & Map) | RIGHT (Status, AI Summary & Actions) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT */}
        <div className="space-y-5 lg:col-span-8">
          <div className="glass-panel rounded-2xl p-5">
            <h2 className="font-display text-sm font-semibold text-[#F4F7FC]">Complaint Information</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#C6D3EA]">{g.description}</p>

            <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-[#080F1F]/55 p-3">
                <p className="text-[10px] font-mono text-[#94A6C8] uppercase">Citizen Reporter</p>
                <p className="mt-1 flex items-center gap-1.5 font-semibold text-[#F4F7FC]">
                  <User className="h-3.5 w-3.5 text-[#855BFF]" />
                  {g.citizen_name ?? g.citizen_id ?? 'Resident'}
                </p>
                {g.contact_email && <p className="mt-0.5 text-[11px] text-[#94A6C8]">{g.contact_email}</p>}
              </div>
              <div className="rounded-xl bg-[#080F1F]/55 p-3">
                <p className="text-[10px] font-mono text-[#94A6C8] uppercase">Category</p>
                <p className="mt-1 font-semibold text-[#F4F7FC]">{formatCategory(g.category)}</p>
                <p className="mt-0.5 font-mono text-[10px] text-[#94A6C8]">
                  Created {formatDateTime(g.created_at)}
                </p>
              </div>
              <div className="rounded-xl bg-[#080F1F]/55 p-3">
                <p className="text-[10px] font-mono text-[#94A6C8] uppercase">Road Side & Gate</p>
                <p className="mt-1 flex items-center gap-1.5 font-semibold text-[#F4F7FC]">
                  <Compass className="h-3.5 w-3.5 text-[#16D6B0]" />
                  {g.side_of_road}
                </p>
                <p className="mt-0.5 text-[11px] text-[#94A6C8]">
                  {g.gate_label ?? 'Landmark not provided (optional)'}
                </p>
              </div>
            </div>

            {/* Staff Priority Reasoning & Image Authenticity Preview */}
            {!isCitizen && (ai.priority_reasoning || initialImageUrl || imgStatus) && (
              <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#080F1F]/60 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#94A6C8] uppercase">
                      AI Priority Assessment
                    </span>
                    <PriorityBadge priority={g.priority ?? 'MEDIUM'} />
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#C6D3EA]">
                    {ai.priority_reasoning ||
                      `Classified as ${g.priority ?? 'MEDIUM'} priority based on category and impact.`}
                  </p>
                  {ai.sla_hours && (
                    <p className="mt-1.5 font-mono text-[10px] text-[#FFC973]">
                      SLA Target: {ai.sla_hours}h
                      {g.due_at ? ` · Due ${formatDateTime(g.due_at)}` : ''}
                    </p>
                  )}
                </div>

                <div className="flex gap-3 rounded-xl border border-white/10 bg-[#080F1F]/60 p-3.5 text-xs">
                  {initialImageUrl && (
                    <img
                      src={initialImageUrl}
                      alt="Reported issue preview"
                      className="h-16 w-16 shrink-0 rounded-lg border border-white/15 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-mono text-[10px] text-[#94A6C8] uppercase">
                      Image Authenticity
                    </p>
                    <ImageVerificationBadge
                      status={imgStatus || (initialImageUrl ? 'UNCERTAIN' : 'NO_PHOTO')}
                      label={imgLabel}
                      confidenceScore={
                        typeof imgVer?.confidence_score === 'number'
                          ? imgVer.confidence_score
                          : null
                      }
                      audience="staff"
                    />
                    <p className="line-clamp-2 text-[11px] leading-snug text-[#C6D3EA]">
                      {imgVer?.match_note ||
                        ai.image_match_note ||
                        (initialImageUrl
                          ? 'Run Re-Run AI Agents to evaluate photo authenticity and match-vs-description.'
                          : 'No photo attached by citizen.')}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Citizen Friendly Feedback Strip */}
            {isCitizen && (imgStatus || ai.sla_label || ai.citizen_update) && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                <PriorityBadge priority={g.priority ?? 'MEDIUM'} />
                {imgStatus && (
                  <ImageVerificationBadge
                    status={imgStatus}
                    label={imgLabel}
                    audience="citizen"
                  />
                )}
                {ai.sla_label && (
                  <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[10px] text-[#C6D3EA]">
                    {ai.sla_label}
                  </span>
                )}
              </div>
            )}
          </div>

          {!isCitizen && (
            <AgentTraceDrawer
              grievance={g}
              traces={detail.agent_traces}
              checklistBusy={checklistBusy}
              onToggleChecklist={async (itemId, done) => {
                setChecklistBusy(true);
                try {
                  const updated = await apiClient.updateChecklist(g.id, { item_id: itemId, done });
                  setDetail(updated);
                  bumpDataVersion();
                } catch (err) {
                  notify({
                    type: 'error',
                    title: 'Checklist Update Failed',
                    message: err instanceof Error ? err.message : 'Unable to save checklist.',
                  });
                } finally {
                  setChecklistBusy(false);
                }
              }}
            />
          )}

          <div className="glass-panel rounded-2xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#F4F7FC]">
                <MapPin className="h-4 w-4 text-[#00D5FF]" />
                Location Map {detail.road_reference ? `— ${detail.road_reference.name}` : ''}
              </h2>
              <span className="font-mono text-[11px] text-[#94A6C8]">
                {formatCoords(g.latitude, g.longitude)} (±{g.gps_accuracy_m ?? 6}m)
              </span>
            </div>
            <MapView
              grievances={[g]}
              selectedId={g.id}
              roadReference={detail.road_reference}
              heightClass="h-[290px]"
            />
          </div>

          <div className="glass-panel rounded-2xl p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[#F4F7FC]">
                {isCitizen
                  ? `Photos & Attachments (${detail.evidence_uploads.length})`
                  : `Images, Videos & Verification Evidence (${detail.evidence_uploads.length})`}
              </h2>
              {!isCitizen && <ConnectionStatusBadge online={backendOnline} />}
            </div>
            <EvidenceCompare evidence={detail.evidence_uploads} showAnalysisDetails={!isCitizen} />
          </div>
        </div>

        {/* RIGHT */}
        <div className="space-y-5 lg:col-span-4">
          <div className="glass-panel gradient-border space-y-4 rounded-2xl p-5">
            {isCitizen ? (
              <div className="rounded-xl border border-white/10 bg-[#080F1F]/60 px-3.5 py-2.5 text-[11px] text-[#C6D3EA]">
                {g.status === 'CLOSED'
                  ? 'Verified and closed by an authorised municipal official.'
                  : 'Reviewed by municipal staff before this complaint can be closed.'}
              </div>
            ) : (
              <OfficialLockBanner
                locked={g.official_lock}
                approvedBy={g.official_decision_by}
                approvedAt={g.official_decision_at}
              />
            )}

            <div className={isCitizen ? 'grid grid-cols-1 gap-3 text-xs' : 'grid grid-cols-2 gap-3 text-xs'}>
              <div className="rounded-xl bg-[#080F1F]/65 p-3">
                <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Department</p>
                <p className="mt-1 flex items-center gap-1 font-semibold text-[#F4F7FC]">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-[#00D5FF]" />
                  <span className="truncate">{dept?.shortName ?? g.department}</span>
                </p>
                {!isCitizen && (
                  <p className="mt-0.5 font-mono text-[10px] text-[#94A6C8]">{g.dept_ack_status}</p>
                )}
              </div>
              {!isCitizen && (
                <div className="rounded-xl bg-[#080F1F]/65 p-3">
                  <p className="font-mono text-[10px] text-[#94A6C8] uppercase">Confidence</p>
                  <p className="mt-1 font-display text-lg font-bold text-[#00D5FF]">
                    {formatConfidence(g.confidence_score)}
                  </p>
                  <p className="font-mono text-[10px] text-[#94A6C8]">Rev #{g.revision_count}</p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-3.5">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#00D5FF] uppercase">
                <Cpu className="h-3.5 w-3.5" />
                {isCitizen ? 'AI Summary' : `Current Summary · ${g.last_agent_name ?? 'intake'}`}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#C6D3EA]">
                {isCitizen
                  ? ai.citizen_update ??
                    ai.summary ??
                    g.current_conclusion ??
                    'Your complaint is currently being reviewed by the assigned department.'
                  : g.current_conclusion ?? 'Your complaint is currently being reviewed by the assigned department.'}
              </p>
              {!isCitizen && g.uncertainty_note && (
                <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-[#FFB547]/30 bg-[#FFB547]/10 p-2 text-[11px] text-[#FFE0A6]">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFB547]" />
                  <span>{g.uncertainty_note}</span>
                </div>
              )}
            </div>

            {/* ROLE-SPECIFIC ACTIONS */}
            <div className="space-y-2 border-t border-white/10 pt-4">
              <p className="font-mono text-[10px] font-semibold tracking-wider text-[#94A6C8] uppercase">
                {isCitizen ? 'Your Actions' : `Role Actions (${role.replace('_', ' ')})`}
              </p>

              {role === 'CITIZEN' && (
                <>
                  <button
                    type="button"
                    disabled={busy || g.status === 'CLOSED'}
                    onClick={() =>
                      void runAction(async () => {
                        const res = await confirmResolution(g.id, {
                          ...(session?.userId ? { citizen_id: session.userId } : {}),
                          note: 'Resident confirmed resolution. Official review lock remains active.',
                        });
                        setDetail(res);
                        notify({
                          type: 'success',
                          title: 'Confirmation Recorded',
                          message: 'Thank you. Case remains locked until explicit Official Approval.',
                        });
                      })
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#22C98B]/40 bg-[#22C98B]/15 px-4 py-2.5 text-xs font-semibold text-[#52DBA7] transition hover:bg-[#22C98B]/25 disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Resolution
                  </button>
                  <button
                    type="button"
                    disabled={busy || g.status === 'CLOSED'}
                    onClick={() => setDisputeOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FF5B6E]/45 bg-[#FF5B6E]/15 px-4 py-2.5 text-xs font-semibold text-[#FF8C9A] transition hover:bg-[#FF5B6E]/25 disabled:opacity-45"
                  >
                    <MessageSquareWarning className="h-4 w-4" />
                    Dispute Proposed Resolution
                  </button>
                </>
              )}

              {role === 'DEPARTMENT_OFFICIAL' && (
                <>
                  {g.status === 'ASSIGNED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const res = await acceptGrievance(g.id, {
                            official_id: session?.userId ?? 'dept-official',
                            note: 'Accepted assignment and dispatched field team.',
                          });
                          setDetail(res);
                          notify({ type: 'success', title: 'Complaint Accepted', message: 'Status moved to In Progress.' });
                        })
                      }
                      className="btn-gradient-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Accept Complaint & Start Work
                    </button>
                  )}
                  {(g.status === 'ASSIGNED' || g.status === 'IN_PROGRESS') && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setProgressOpen(true)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00D5FF]/40 bg-[#00D5FF]/12 px-4 py-2.5 text-xs font-semibold text-[#4CE1FF] hover:bg-[#00D5FF]/20"
                      >
                        Update Progress
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEvidenceSide(g.side_of_road === 'UNCERTAIN' ? 'NORTH' : g.side_of_road);
                          setEvidenceGate(g.gate_label ?? '');
                          setEvidenceOpen(true);
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#22C98B]/40 bg-[#22C98B]/15 px-4 py-2.5 text-xs font-semibold text-[#52DBA7] hover:bg-[#22C98B]/25"
                      >
                        <UploadCloud className="h-4 w-4" />
                        Upload Completion Evidence
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejectOpen(true)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FF5B6E]/45 bg-[#FF5B6E]/12 px-4 py-2.5 text-xs font-semibold text-[#FF8C9A] hover:bg-[#FF5B6E]/22"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject with Reason
                      </button>
                    </>
                  )}
                  {g.status !== 'ASSIGNED' && g.status !== 'IN_PROGRESS' && (
                    <p className="rounded-xl bg-[#080F1F]/55 p-3 text-[11px] text-[#94A6C8]">
                      No department transition actions available in status <strong>{g.status}</strong>. Awaiting verification or Administrator action.
                    </p>
                  )}
                </>
              )}

              {role === 'ADMINISTRATOR' && (
                <>
                  {g.status !== 'CLOSED' && (g.dept_ack_status !== 'ACCEPTED' || g.status === 'OPEN' || g.status === 'ASSIGNED') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const res = await submitAdminDecision(g.id, {
                            actor_id: session?.userId ?? 'administrator',
                            actor_role: 'ADMINISTRATOR',
                            action: 'ACCEPT_REQUEST',
                            rationale: 'Complaint request accepted by Authorised Administrator and moved to active resolution.',
                            override_dispute_warning: false,
                          });
                          setDetail(res);
                          notify({
                            type: 'success',
                            title: 'Request Accepted',
                            message: 'Complaint is now In Progress and the citizen has been notified.',
                          });
                        })
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-4 py-2.5 text-xs font-semibold text-[#7BE9FF] transition hover:bg-[#38BDF8]/25 disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Accept Request
                    </button>
                  )}

                  {g.status !== 'CLOSED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (openDisputes.length > 0) {
                          setAdminAction('APPROVE_CLOSE');
                          setAdminRationale('Issue verified and resolved by Authorised Administrator.');
                          setOverrideDispute(false);
                          setAdminOpen(true);
                          return;
                        }
                        void runAction(async () => {
                          const res = await submitAdminDecision(g.id, {
                            actor_id: session?.userId ?? 'administrator',
                            actor_role: 'ADMINISTRATOR',
                            action: 'APPROVE_CLOSE',
                            rationale: 'Issue verified as resolved and approved for closure by Authorised Administrator.',
                            override_dispute_warning: false,
                          });
                          setDetail(res);
                          notify({
                            type: 'success',
                            title: 'Issue Resolved',
                            message: 'Case approved and closed. Citizen dashboard updated automatically.',
                          });
                        });
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#22C98B]/50 bg-[#22C98B]/15 px-4 py-2.5 text-xs font-semibold text-[#52DBA7] transition hover:bg-[#22C98B]/25 disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Issue Resolved
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setTargetDept(g.department);
                      setSplitEvidenceId(
                        detail.evidence_uploads.find((e) => e.role === 'RESIDENT_DISPUTE')?.id ?? '',
                      );
                      setOverrideDispute(false);
                      setAdminOpen(true);
                    }}
                    className="btn-gradient-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Authorised Official Decision
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        const res = await rerunMultiAgents(g.id, 'full');
                        notify({
                          type: 'info',
                          title: 'Multi-Agent Re-Analysis Complete',
                          message: `run_id: ${String(res.run_id ?? '')}`,
                        });
                        await reload();
                      })
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-[#C6D3EA] hover:bg-white/10"
                  >
                    <Cpu className="h-4 w-4 text-[#00D5FF]" />
                    Re-Run AI Agents
                  </button>
                </>
              )}

              {!isCitizen && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <p className="font-mono text-[10px] font-semibold tracking-wider text-[#00D5FF] uppercase">
                    AI Workspace Tools
                  </p>
                  {role === 'DEPARTMENT_OFFICIAL' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const res = await rerunMultiAgents(g.id, 'full');
                          notify({
                            type: 'info',
                            title: 'AI Agents Re-Ran Successfully',
                            message: `run_id: ${String(res.run_id ?? '')}`,
                          });
                          await reload();
                        })
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00D5FF]/35 bg-[#00D5FF]/10 px-4 py-2 text-xs font-semibold text-[#7BE9FF] hover:bg-[#00D5FF]/20 disabled:opacity-50"
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      Re-Run AI Agents
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        const res = await apiClient.draftCitizenUpdate(g.id);
                        setDraftResult(res);
                        setDraftText(res.draft_message);
                        setDraftOpen(true);
                        await reload();
                      })
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#855BFF]/38 bg-[#855BFF]/12 px-4 py-2 text-xs font-semibold text-[#B9A2FF] hover:bg-[#855BFF]/22 disabled:opacity-50"
                  >
                    <MessageSquareText className="h-3.5 w-3.5" />
                    AI Draft Citizen Update
                  </button>
                  {g.status !== 'CLOSED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setVerifyAiOpen(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#22C98B]/40 bg-[#22C98B]/12 px-4 py-2 text-xs font-semibold text-[#52DBA7] hover:bg-[#22C98B]/22 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verify Resolution with AI
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5">
            <h3 className="mb-3 font-display text-sm font-semibold text-[#F4F7FC]">Lifecycle Progress</h3>
            <TrackingPipeline status={g.status} officialLock={g.official_lock} />
          </div>
        </div>
      </div>

      {/* BOTTOM: Tabbed History (Role-Scoped) */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-5 flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
          {availableTabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === key
                  ? 'bg-[#00D5FF]/18 text-[#00D5FF] border border-[#00D5FF]/35'
                  : 'text-[#94A6C8] hover:bg-white/6 hover:text-white border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'all' && <ActivityTimeline items={isCitizen ? citizenUpdates : timelineItems} />}
        {!isCitizen && activeTab === 'department' && <ActivityTimeline items={deptTimeline} />}
        {activeTab === 'evidence' && (
          <EvidenceCompare evidence={detail.evidence_uploads} showAnalysisDetails={!isCitizen} />
        )}
        {!isCitizen && activeTab === 'ai' && (
          <div className="space-y-3">
            {detail.agent_traces.map((tr) => (
              <div key={tr.id} className="rounded-xl border border-white/10 bg-[#080F1F]/65 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="rounded bg-[#00D5FF]/15 px-2 py-0.5 text-[#00D5FF]">
                      {tr.phase}
                    </span>
                    <span className="font-semibold text-[#F4F7FC]">{tr.agent_name}</span>
                    <span className="text-[#94A6C8]">{tr.endpoint_type}</span>
                    <span className="text-[#94A6C8]">key: {tr.key_alias}</span>
                    {tr.fallback_used && (
                      <span className="rounded bg-[#FFB547]/20 px-1.5 py-0.5 text-[#FFC973]">
                        fallback_used=true
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[10px] text-[#94A6C8]">
                    {tr.latency_ms ? `${tr.latency_ms}ms · ` : ''}
                    {formatDateTime(tr.created_at)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#C6D3EA]">{tr.summary}</p>
                {tr.uncertainty_note && (
                  <p className="mt-1.5 text-[11px] text-[#FFE0A6]">
                    Uncertainty: {tr.uncertainty_note}
                  </p>
                )}
                {tr.tool_calls.length > 0 && (
                  <pre className="mt-2 overflow-auto rounded-lg bg-[#040914] p-2.5 font-mono text-[10px] text-[#94A6C8]">
                    {JSON.stringify(tr.tool_calls, null, 2)}
                  </pre>
                )}
              </div>
            ))}
            {detail.agent_traces.length === 0 && (
              <p className="py-6 text-center text-xs text-[#94A6C8]">No trace events logged.</p>
            )}
          </div>
        )}
        {activeTab === 'disputes' && (
          <div className="space-y-3">
            {detail.disputes.map((d) => (
              <div key={d.id} className="rounded-xl border border-[#FF5B6E]/30 bg-[#FF5B6E]/8 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="font-bold text-[#FF8C9A]">
                      {isCitizen ? `#${d.id.slice(0, 8).toUpperCase()}` : d.id}
                    </span>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[#F4F7FC]">
                      {d.dispute_type.replace(/_/g, ' ')}
                    </span>
                    <span className="rounded bg-[#FFB547]/15 px-2 py-0.5 text-[#FFC973]">
                      {d.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#94A6C8]">{formatDateTime(d.created_at)}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#F4F7FC]">{d.summary}</p>
                {!isCitizen && d.previous_conclusion && (
                  <p className="mt-2 text-[11px] text-[#94A6C8]">
                    <strong>Prior Conclusion (Preserved):</strong> {d.previous_conclusion}
                  </p>
                )}
                {!isCitizen && d.revised_conclusion && (
                  <p className="mt-1 text-[11px] text-[#FFE0A6]">
                    <strong>Revised Conclusion:</strong> {d.revised_conclusion}
                  </p>
                )}
                {d.official_rationale && (
                  <p className="mt-2 rounded-lg bg-[#080F1F]/65 p-2 text-[11px] text-[#52DBA7]">
                    Official Response: {d.official_rationale}
                  </p>
                )}
              </div>
            ))}
            {detail.disputes.length === 0 && (
              <p className="py-6 text-center text-xs text-[#94A6C8]">No review requests filed on this case.</p>
            )}
          </div>
        )}
        {!isCitizen && activeTab === 'audit' && (
          <ActivityTimeline
            items={detail.audit_logs.map((l) => ({
              id: l.id,
              title: l.action.replace(/_/g, ' '),
              description: l.rationale ?? `${l.from_status ?? '—'} → ${l.to_status ?? '—'}`,
              timestamp: l.created_at,
              actor: `${l.actor_id} (${l.actor_role})`,
              role: l.actor_role,
              badge: l.from_status && l.to_status ? `${l.from_status} → ${l.to_status}` : l.to_status ?? undefined,
              tone: l.actor_role === 'ADMINISTRATOR' ? 'amber' : 'teal',
            }))}
          />
        )}
      </div>

      {/* Reject Modal */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject Assignment with Reason"
        subtitle="Rejecting triggers Escalation Agent and routes directly to Administrator Review."
        footer={
          <>
            <button type="button" onClick={() => setRejectOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs text-[#C6D3EA]">
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || !rejectReason.trim()}
              onClick={() =>
                void runAction(async () => {
                  const res = await rejectGrievance(g.id, {
                    official_id: session?.userId ?? 'dept-official',
                    reason: rejectReason.trim(),
                  });
                  setDetail(res);
                  setRejectOpen(false);
                  setRejectReason('');
                  notify({ type: 'warning', title: 'Case Escalated', message: 'Rejection logged & escalated to Administrator.' });
                })
              }
              className="rounded-xl bg-[#FF5B6E] px-4 py-2 text-xs font-semibold text-[#080F1F] disabled:opacity-50"
            >
              Confirm Rejection
            </button>
          </>
        }
      >
        <textarea
          rows={4}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Specify exact reason (e.g., jurisdiction boundary, incorrect department, asset ownership)..."
          className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC] outline-none focus:border-[#FF5B6E]"
        />
      </Modal>

      {/* Progress Modal */}
      <Modal
        open={progressOpen}
        onClose={() => setProgressOpen(false)}
        title="Log Field Progress Update"
        footer={
          <>
            <button type="button" onClick={() => setProgressOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs text-[#C6D3EA]">Cancel</button>
            <button
              type="button"
              disabled={busy || !progressNote.trim()}
              onClick={() =>
                void runAction(async () => {
                  const fd = new FormData();
                  fd.append('official_id', session?.userId ?? 'dept-official');
                  fd.append('note', progressNote.trim());
                  if (progressFile) {
                    const isVid =
                      progressFile.type?.startsWith('video/') ||
                      /\.(mp4|webm|mov|m4v|mkv)$/i.test(progressFile.name);
                    fd.append(isVid ? 'video' : 'photo', progressFile);
                  }
                  const res = await submitProgress(g.id, fd);
                  setDetail(res);
                  setProgressOpen(false);
                  setProgressNote('');
                  setProgressFile(null);
                  notify({ type: 'success', title: 'Progress Logged' });
                })
              }
              className="btn-gradient-primary rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Save Update
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <textarea
            rows={3}
            value={progressNote}
            onChange={(e) => setProgressNote(e.target.value)}
            placeholder="Describe crew work completed so far..."
            className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC] outline-none focus:border-[#00D5FF]"
          />
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => setProgressFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-[#94A6C8]"
          />
        </div>
      </Modal>

      {/* Completion Evidence Modal */}
      <Modal
        open={evidenceOpen}
        onClose={() => setEvidenceOpen(false)}
        title="Submit Completion Evidence"
        subtitle="Moves case to Pending Verification. Never closes directly — Official Approval lock stays active."
        footer={
          <>
            <button type="button" onClick={() => setEvidenceOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs text-[#C6D3EA]">Cancel</button>
            <button
              type="button"
              disabled={busy || !evidenceNote.trim()}
              onClick={() =>
                void runAction(async () => {
                  const fd = new FormData();
                  fd.append('official_id', session?.userId ?? 'dept-official');
                  fd.append('note', evidenceNote.trim());
                  fd.append('side_of_road', evidenceSide);
                  fd.append('gate_label', evidenceGate);
                  if (evidenceFile) {
                    const isVid =
                      evidenceFile.type?.startsWith('video/') ||
                      /\.(mp4|webm|mov|m4v|mkv)$/i.test(evidenceFile.name);
                    fd.append(isVid ? 'video' : 'photo', evidenceFile);
                  }
                  const res = await submitCompletionEvidence(g.id, fd);
                  setDetail(res);
                  setEvidenceOpen(false);
                  setEvidenceNote('');
                  setEvidenceFile(null);
                  notify({ type: 'success', title: 'Evidence Submitted for Verification', message: 'Official review lock remains active.' });
                })
              }
              className="btn-gradient-primary rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Submit for Verification
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={evidenceSide}
              onChange={(e) => setEvidenceSide(e.target.value as SideOfRoad)}
              className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            >
              {['NORTH', 'SOUTH', 'EAST', 'WEST', 'SIDE_A', 'SIDE_B', 'UNCERTAIN'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              value={evidenceGate}
              onChange={(e) => setEvidenceGate(e.target.value)}
              placeholder="Gate / landmark (e.g., North Gate Drain A)"
              className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            />
          </div>
          <textarea
            rows={3}
            value={evidenceNote}
            onChange={(e) => setEvidenceNote(e.target.value)}
            placeholder="Describe work verified at this exact side/landmark..."
            className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC]"
          />
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-[#94A6C8]"
          />
        </div>
      </Modal>

      {/* Citizen Dispute Modal */}
      <Modal
        open={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        title="File Resolution Dispute"
        subtitle="Creates an immutable dispute row and preserves all prior evidence and conclusions."
        footer={
          <>
            <button type="button" onClick={() => setDisputeOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs text-[#C6D3EA]">Cancel</button>
            <button
              type="button"
              disabled={busy || !disputeText.trim()}
              onClick={() =>
                void runAction(async () => {
                  const fd = new FormData();
                  if (session?.userId) fd.append('citizen_id', session.userId);
                  fd.append('citizen_name', session?.name ?? 'Citizen');
                  fd.append('description', disputeText.trim());
                  fd.append('side_of_road', disputeSide);
                  fd.append('gate_label', disputeGate);
                  if (disputeFile) {
                    const isVid =
                      disputeFile.type?.startsWith('video/') ||
                      /\.(mp4|webm|mov|m4v|mkv)$/i.test(disputeFile.name);
                    fd.append(isVid ? 'video' : 'photo', disputeFile);
                  }
                  const res = await submitDispute(g.id, fd);
                  setDetail(res);
                  setDisputeOpen(false);
                  setDisputeText('');
                  setDisputeFile(null);
                  notify({ type: 'warning', title: 'Dispute Recorded & Escalated' });
                })
              }
              className="rounded-xl bg-[#FF5B6E] px-4 py-2 text-xs font-semibold text-[#080F1F] disabled:opacity-50"
            >
              Submit Dispute
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={disputeSide}
              onChange={(e) => setDisputeSide(e.target.value as SideOfRoad)}
              className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            >
              {['SOUTH', 'NORTH', 'EAST', 'WEST', 'SIDE_A', 'SIDE_B', 'UNCERTAIN'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              value={disputeGate}
              onChange={(e) => setDisputeGate(e.target.value)}
              placeholder="Landmark (e.g., South Gate Drain B)"
              className="rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
            />
          </div>
          <textarea
            rows={4}
            value={disputeText}
            onChange={(e) => setDisputeText(e.target.value)}
            placeholder="Explain why the issue remains unresolved or what is on the opposite side..."
            className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC]"
          />
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => setDisputeFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-[#94A6C8]"
          />
        </div>
      </Modal>

      {/* Admin Official Decision Modal */}
      <Modal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        title="Authorised Official Decision"
        subtitle="Explicit human governance gate. Recorded immutably in audit_logs and agent_traces."
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setAdminOpen(false)} className="rounded-xl border border-white/15 px-4 py-2 text-xs text-[#C6D3EA]">Cancel</button>
            <button
              type="button"
              disabled={busy || !adminRationale.trim()}
              onClick={() =>
                void runAction(async () => {
                  const res = await submitAdminDecision(g.id, {
                    actor_id: session?.username ?? session?.userId ?? 'OMNEXIS-X',
                    actor_role: 'ADMINISTRATOR',
                    action: adminAction,
                    rationale: adminRationale.trim(),
                    target_department: adminAction === 'REASSIGN_DEPT' ? targetDept : null,
                    split_evidence_id: adminAction === 'SPLIT_NEW_CASE' ? splitEvidenceId || null : null,
                    override_dispute_warning: overrideDispute,
                  });
                  setDetail(res);
                  setAdminOpen(false);
                  setAdminRationale('');
                  notify({ type: 'success', title: `Official Decision Recorded: ${adminAction}` });
                })
              }
              className="btn-gradient-primary rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Sign & Execute Decision
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#C6D3EA]">Decision Action</label>
              <select
                value={adminAction}
                onChange={(e) => setAdminAction(e.target.value as AdminAction)}
                className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
              >
                <option value="ACCEPT_REQUEST">Accept Request (Move to In Progress)</option>
                <option value="APPROVE_CLOSE">Approve &amp; Close (Mark Issue Resolved)</option>
                <option value="SPLIT_NEW_CASE">Split into New Case (Preserve Original)</option>
                <option value="MARK_PARTIAL">Mark Partially Resolved</option>
                <option value="REQUEST_MORE_EVIDENCE">Request More Evidence</option>
                <option value="REOPEN">Reopen Case</option>
                <option value="REASSIGN_DEPT">Reassign Department</option>
                <option value="DISMISS_DISPUTE">Dismiss Dispute</option>
              </select>
            </div>
            {adminAction === 'REASSIGN_DEPT' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#C6D3EA]">Target Department</label>
                <select
                  value={targetDept}
                  onChange={(e) => setTargetDept(e.target.value as Department)}
                  className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
            )}
            {adminAction === 'SPLIT_NEW_CASE' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#C6D3EA]">Split Evidence Ref</label>
                <select
                  value={splitEvidenceId}
                  onChange={(e) => setSplitEvidenceId(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#080F1F] px-3 py-2 text-xs text-[#F4F7FC]"
                >
                  <option value="">None specified</option>
                  {detail.evidence_uploads.map((ev) => (
                    <option key={ev.id} value={ev.id}>{ev.id} — {ev.role} ({ev.gate_label ?? ev.side_of_road})</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#C6D3EA]">
              Mandatory Official Rationale *
            </label>
            <textarea
              rows={3}
              value={adminRationale}
              onChange={(e) => setAdminRationale(e.target.value)}
              placeholder="Document exact basis for official approval, split scope, or dispute override..."
              className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm text-[#F4F7FC]"
            />
          </div>

          {adminAction === 'APPROVE_CLOSE' && openDisputes.length > 0 && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#FF5B6E]/45 bg-[#FF5B6E]/12 p-3 text-xs text-[#FFD0D6]">
              <input
                type="checkbox"
                checked={overrideDispute}
                onChange={(e) => setOverrideDispute(e.target.checked)}
                className="mt-0.5 accent-[#FF5B6E]"
              />
              <span>
                <strong>Dispute Override Required:</strong> {openDisputes.length} open dispute(s) exist on this case. Check to confirm overriding the open dispute warning.
              </span>
            </label>
          )}
        </div>
      </Modal>

      {/* AI Verify Resolution Modal */}
      {!isCitizen && (
        <VerifyResolutionModal
          open={verifyAiOpen}
          onClose={() => setVerifyAiOpen(false)}
          grievance={g}
          officialId={session?.userId ?? 'staff-official'}
          busy={busy}
          onSubmit={async (fd) => {
            await runAction(async () => {
              const res = await submitCompletionEvidence(g.id, fd);
              setDetail(res);
              notify({
                type: 'success',
                title: 'AI Verification Completed',
                message: 'Moved to Pending Verification. Official Approval lock remains active.',
              });
            });
          }}
        />
      )}

      {/* AI Draft Citizen Update Modal */}
      <Modal
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
        title="AI Draft Citizen Update"
        subtitle="Generated by the Coordination Agent from live case details. Review and edit before sending."
        footer={
          <>
            <button
              type="button"
              onClick={() => setDraftOpen(false)}
              className="m3-glass-pill px-4 py-2 text-xs text-[#C6D3EA]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  void navigator.clipboard.writeText(draftText);
                  notify({ type: 'success', title: 'Draft Copied', message: 'Ready to paste into your reply.' });
                }
              }}
              className="btn-gradient-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Update
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {draftResult && (
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#855BFF]/35 bg-[#855BFF]/12 px-2.5 py-0.5 text-[#B9A2FF] uppercase">
                <Sparkles className="h-3 w-3" /> Tone: {draftResult.tone}
              </span>
              {draftResult.fallback_used && (
                <span className="rounded-full bg-[#FFB547]/15 px-2 py-0.5 text-[#FFC973]">
                  Fallback Used
                </span>
              )}
              {draftResult.latency_ms !== null && (
                <span className="text-[#94A6C8]">{draftResult.latency_ms}ms</span>
              )}
            </div>
          )}
          <textarea
            rows={5}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#080F1F] p-3 text-sm leading-relaxed text-[#F4F7FC] outline-none focus:border-[#00D5FF]"
          />
          {draftResult?.next_step && (
            <p className="rounded-xl border border-white/10 bg-[#080F1F]/65 px-3 py-2 text-[11px] text-[#C6D3EA]">
              <strong className="text-[#4CE1FF]">Suggested next step:</strong>{' '}
              {draftResult.next_step}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
