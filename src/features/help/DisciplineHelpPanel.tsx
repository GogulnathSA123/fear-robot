import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FolderDown,
  HandHelping,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type { HelpRequestType, HelpRequestUrgency, Profile } from '../../lib/database.types';
import { useHelpRequests } from './HelpRequestsContext';

interface DisciplineHelpPanelProps {
  discipline: DisciplineId;
  currentUser: Profile;
  members: Profile[];
}

const HELP_TYPE_META: Record<
  HelpRequestType,
  { label: string; placeholder: string }
> = {
  paper: {
    label: 'Paper Download',
    placeholder: 'e.g. Need IEEE PDF for "Whole-Body MPC for Quadrupeds" (2025)',
  },
  resource: {
    label: 'Resource / File',
    placeholder: 'e.g. Need SolidWorks STEP file or OpenFOAM mesh template',
  },
  review: {
    label: 'Quick Review',
    placeholder: 'e.g. Sanity check PID gains / schematic before lab test',
  },
  hardware: {
    label: 'Hardware / Lab',
    placeholder: 'e.g. Need 24V power supply or crimping tool access',
  },
  other: {
    label: 'Other Help',
    placeholder: 'What do you need help with from the team?',
  },
};

export function DisciplineHelpPanel({
  discipline,
  currentUser,
  members,
}: DisciplineHelpPanelProps) {
  const help = useHelpRequests();
  const [showForm, setShowForm] = useState(false);
  const [helpType, setHelpType] = useState<HelpRequestType>('paper');
  const [title, setTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [details, setDetails] = useState('');
  const [urgency, setUrgency] = useState<HelpRequestUrgency>('normal');
  const [submitting, setSubmitting] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState('');

  const meta = getDisciplineMeta(discipline);

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const m of members) map.set(m.id, m);
    map.set(currentUser.id, currentUser);
    return map;
  }, [members, currentUser]);

  if (!help) return null;

  const disciplineRequests = help.requests.filter((r) => r.discipline === discipline);
  const activeCount = disciplineRequests.filter((r) => r.status !== 'resolved').length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    const ok = await help.createHelpRequest({
      title,
      details,
      help_type: helpType,
      resource_url: resourceUrl,
      discipline,
      urgency,
    });
    setSubmitting(false);
    if (ok) {
      setTitle('');
      setDetails('');
      setResourceUrl('');
      setUrgency('normal');
      setShowForm(false);
    }
  };

  const handleResolveSubmit = async (id: string) => {
    await help.resolveHelpRequest(id, resolveNote);
    setResolvingId(null);
    setResolveNote('');
  };

  return (
    <section
      id="discipline-help"
      className="mc-panel rounded-2xl border border-rose-500/25 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
            <BellRing className="h-4.5 w-4.5 text-rose-400" />
            {meta.label} Team Help &amp; Resource Requests
            {activeCount > 0 && (
              <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] text-rose-200">
                {activeCount} PENDING
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Need a paywalled paper downloaded, dataset, CAD file, or quick unblock? Posting here
            instantly pops up as <strong>Pending Team Member Help</strong> for all teammates.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Close' : 'Ask Team Help'}
        </button>
      </div>

      {help.migrationMissing && (
        <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          Run <code className="text-cyan-300">supabase/migrations/008_help_requests.sql</code> in
          Supabase SQL Editor to enable instant team help alerts.
        </div>
      )}

      {help.error && (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          <span>{help.error}</span>
          <button type="button" onClick={help.clearError} aria-label="Dismiss help error">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 space-y-3 rounded-xl border border-rose-500/30 bg-[#070B12]/90 p-4"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(HELP_TYPE_META) as HelpRequestType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setHelpType(t)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  helpType === t
                    ? 'border-rose-400/60 bg-rose-500/20 text-rose-100'
                    : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:text-slate-200'
                }`}
              >
                {HELP_TYPE_META[t].label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-12">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={HELP_TYPE_META[helpType].placeholder}
              className="rounded-lg border border-slate-700 bg-[#0D131F] px-3 py-2 text-xs text-slate-100 focus:border-rose-400 focus:outline-none sm:col-span-8"
            />
            <select
              aria-label="Help urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as HelpRequestUrgency)}
              className="rounded-lg border border-slate-700 bg-[#0D131F] px-3 py-2 text-xs text-slate-100 sm:col-span-4"
            >
              <option value="normal">Normal Priority</option>
              <option value="urgent">Urgent (Blocking Work)</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={resourceUrl}
              onChange={(e) => setResourceUrl(e.target.value)}
              placeholder="Paper DOI / IEEE / Springer / Resource URL (optional)"
              className="rounded-lg border border-slate-700 bg-[#0D131F] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Extra context (e.g. need PDF uploaded to Research Library)"
              className="rounded-lg border border-slate-700 bg-[#0D131F] px-3 py-2 text-xs text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
            >
              <BellRing className="h-3.5 w-3.5" />
              {submitting ? 'Alerting Team...' : 'Broadcast Help Alert to All'}
            </button>
          </div>
        </form>
      )}

      {/* Discipline Requests List */}
      {disciplineRequests.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">
          No active {meta.label} help requests right now.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {disciplineRequests.map((req) => {
            const requester = memberMap.get(req.requester_id);
            const helper = req.helper_id ? memberMap.get(req.helper_id) : null;
            const isResolved = req.status === 'resolved';

            return (
              <div
                key={req.id}
                className={`rounded-xl border p-3.5 ${
                  isResolved
                    ? 'border-slate-800 bg-[#070B12]/50 opacity-75'
                    : req.urgency === 'urgent'
                      ? 'border-rose-500/45 bg-rose-500/5'
                      : 'border-amber-500/35 bg-amber-500/5'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#070B12] px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                      {req.help_type === 'paper' ? (
                        <FileDown className="h-3 w-3 text-sky-400" />
                      ) : (
                        <FolderDown className="h-3 w-3 text-amber-400" />
                      )}
                      {HELP_TYPE_META[req.help_type].label}
                    </span>
                    {req.urgency === 'urgent' && !isResolved && (
                      <span className="inline-flex items-center gap-0.5 rounded border border-rose-500/40 bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] text-rose-200">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        URGENT
                      </span>
                    )}
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                        req.status === 'resolved'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : req.status === 'claimed'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  {(req.requester_id === currentUser.id || currentUser.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => void help.deleteHelpRequest(req.id)}
                      aria-label={`Delete help request ${req.title}`}
                      className="rounded p-1 text-slate-500 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-2 text-xs font-semibold text-slate-100">{req.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Asked by <strong className="text-slate-200">{requester?.display_name ?? 'Member'}</strong>
                  {helper && (
                    <>
                      {' '}
                      · Helper: <strong className="text-cyan-300">{helper.display_name}</strong>
                    </>
                  )}
                </div>

                {req.details && <p className="mt-1.5 text-xs text-slate-300">{req.details}</p>}

                {req.resource_url && (
                  <a
                    href={req.resource_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
                  >
                    Open requested link <ExternalLink className="h-3 w-3" />
                  </a>
                )}

                {req.resolution_note && (
                  <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                    <strong>Shared / Resolved:</strong> {req.resolution_note}
                  </div>
                )}

                {!isResolved && (
                  <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-2.5">
                    {resolvingId === req.id ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={resolveNote}
                          onChange={(e) => setResolveNote(e.target.value)}
                          placeholder="Paste Drive/PDF link or note (optional)..."
                          className="flex-1 rounded-md border border-slate-700 bg-[#070B12] px-2 py-1 text-[11px] text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => void handleResolveSubmit(req.id)}
                          className="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {req.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => void help.claimHelpRequest(req.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25"
                          >
                            <HandHelping className="h-3.5 w-3.5" />
                            I&apos;ll Help
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setResolvingId(req.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Resolved
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
