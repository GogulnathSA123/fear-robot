import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ExternalLink,
  HandHelping,
  X,
} from 'lucide-react';
import { getDisciplineMeta } from '../../lib/constants';
import type { Profile } from '../../lib/database.types';
import { useHelpRequests } from './HelpRequestsContext';

interface PendingHelpPopupProps {
  currentUser: Profile;
  members: Profile[];
}

export function PendingHelpHeaderButton() {
  const help = useHelpRequests();
  if (!help || help.migrationMissing) return null;

  const count = help.pendingRequests.length;
  return (
    <button
      type="button"
      onClick={() => help.setDrawerOpen(!help.drawerOpen)}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition ${
        count > 0
          ? 'border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
          : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600 hover:text-slate-200'
      }`}
    >
      <BellRing className={`h-3 w-3 ${count > 0 ? 'animate-pulse text-rose-400' : ''}`} />
      <span>HELP {count > 0 ? `(${count})` : ''}</span>
    </button>
  );
}

export function PendingHelpPopup({ currentUser, members }: PendingHelpPopupProps) {
  const help = useHelpRequests();
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState('');

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const m of members) map.set(m.id, m);
    map.set(currentUser.id, currentUser);
    return map;
  }, [members, currentUser]);

  if (!help) return null;

  const handleResolve = async (id: string) => {
    await help.resolveHelpRequest(id, resolveNote);
    setResolvingId(null);
    setResolveNote('');
  };

  return (
    <>
      {/* Instant Live Pop-Up Stack (bottom-right, visible to ALL members on any page) */}
      {help.popupRequests.length > 0 && !help.drawerOpen && (
        <div
          aria-live="assertive"
          className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5"
        >
          {help.popupRequests.map((req) => {
            const disc = getDisciplineMeta(req.discipline);
            const requester = memberMap.get(req.requester_id);

            return (
              <div
                key={req.id}
                role="alert"
                className={`mc-panel-elevated rounded-2xl border p-3.5 shadow-2xl ${
                  req.urgency === 'urgent'
                    ? 'border-rose-500/60 bg-[#140B14]/95'
                    : 'border-amber-500/50 bg-[#12121A]/95'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300">
                      <BellRing className="h-3 w-3 animate-pulse" />
                      Pending Team Member Help
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[9px] ${disc.badgeClass}`}
                    >
                      {disc.shortLabel}
                    </span>
                    {req.urgency === 'urgent' && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/25 px-1.5 py-0.5 font-mono text-[9px] text-rose-200">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        URGENT
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => help.dismissPopup(req.id)}
                    aria-label={`Dismiss help popup for ${req.title}`}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2 text-xs font-semibold text-slate-100">{req.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  <strong className="text-slate-200">{requester?.display_name ?? 'Teammate'}</strong>{' '}
                  needs <span className="uppercase text-amber-300">{req.help_type}</span> help in{' '}
                  {disc.label}
                </div>

                {req.details && (
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">{req.details}</p>
                )}

                {req.resource_url && (
                  <a
                    href={req.resource_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
                  >
                    Open paper / resource link <ExternalLink className="h-3 w-3" />
                  </a>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void help.claimHelpRequest(req.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    <HandHelping className="h-3.5 w-3.5" />
                    I&apos;ll Help
                  </button>
                  <button
                    type="button"
                    onClick={() => void help.resolveHelpRequest(req.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Resolved
                  </button>
                  <Link
                    to={`/disciplines/${req.discipline}`}
                    onClick={() => help.dismissPopup(req.id)}
                    className="ml-auto text-[11px] text-slate-400 hover:text-cyan-300"
                  >
                    Open {disc.shortLabel} →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Pending Team Help Drawer (opened from Header HELP button) */}
      {help.drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
          onClick={() => help.setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#080E1B] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-rose-300">
                  <BellRing className="h-4 w-4" />
                  Pending Team Member Help ({help.pendingRequests.length})
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Live paper downloads, resource requests &amp; unblocks across all disciplines.
                </p>
              </div>
              <button
                type="button"
                onClick={() => help.setDrawerOpen(false)}
                aria-label="Close pending help drawer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {help.pendingRequests.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#0D131F] p-6 text-center text-xs text-slate-400">
                  All caught up! No pending team member help requests right now.
                </div>
              ) : (
                help.pendingRequests.map((req) => {
                  const disc = getDisciplineMeta(req.discipline);
                  const requester = memberMap.get(req.requester_id);
                  const helper = req.helper_id ? memberMap.get(req.helper_id) : null;

                  return (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-800 bg-[#0D131F] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                          >
                            {disc.shortLabel}
                          </span>
                          <span className="font-mono text-[10px] uppercase text-amber-300">
                            {req.help_type}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] uppercase text-cyan-300">
                          {req.status}
                        </span>
                      </div>

                      <div className="mt-2 text-xs font-semibold text-slate-100">{req.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        By {requester?.display_name ?? 'Member'}
                        {helper ? ` · Claimed by ${helper.display_name}` : ''}
                      </div>

                      {req.details && (
                        <p className="mt-1.5 text-xs text-slate-300">{req.details}</p>
                      )}
                      {req.resource_url && (
                        <a
                          href={req.resource_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
                        >
                          Open link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {req.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => void help.claimHelpRequest(req.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
                          >
                            <HandHelping className="h-3.5 w-3.5" />
                            I&apos;ll Help
                          </button>
                        )}
                        {resolvingId === req.id ? (
                          <div className="flex w-full gap-1.5">
                            <input
                              type="text"
                              value={resolveNote}
                              onChange={(e) => setResolveNote(e.target.value)}
                              placeholder="Share PDF / Drive link or note..."
                              className="flex-1 rounded-md border border-slate-700 bg-[#070B12] px-2 py-1 text-[11px] text-slate-100"
                            />
                            <button
                              type="button"
                              onClick={() => void handleResolve(req.id)}
                              className="rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950"
                            >
                              Done
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setResolvingId(req.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
