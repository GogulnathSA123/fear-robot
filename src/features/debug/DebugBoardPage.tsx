import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bug,
  CheckCircle2,
  ExternalLink,
  Plus,
  Search,
  Send,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { DISCIPLINES, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type {
  DebugIssue,
  DebugReply,
  DebugSeverity,
  DebugStatus,
  Profile,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { MessageContent } from '../chat/MessageContent';

interface DebugBoardPageProps {
  currentUser: Profile;
  members: Profile[];
  initialIssues?: DebugIssue[];
  initialReplies?: DebugReply[];
}

const SEVERITY_BADGE: Record<DebugSeverity, string> = {
  low: 'border-slate-700 bg-slate-800/80 text-slate-300',
  medium: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
  high: 'border-orange-500/40 bg-orange-500/15 text-orange-200',
  critical: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
};

const STATUS_BADGE: Record<DebugStatus, string> = {
  open: 'border-rose-500/35 bg-rose-500/10 text-rose-200',
  investigating: 'border-amber-500/35 bg-amber-500/10 text-amber-200',
  solved: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
};

export function DebugBoardPage({
  currentUser,
  members,
  initialIssues,
  initialReplies,
}: DebugBoardPageProps) {
  const [issues, setIssues] = useState<DebugIssue[]>(initialIssues ?? []);
  const [replies, setReplies] = useState<DebugReply[]>(initialReplies ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(initialIssues?.[0]?.id ?? null);
  const [loading, setLoading] = useState(!initialIssues);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('all');

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [discipline, setDiscipline] = useState<DisciplineId>(currentUser.discipline);
  const [severity, setSeverity] = useState<DebugSeverity>('medium');
  const [environment, setEnvironment] = useState('');
  const [errorLog, setErrorLog] = useState('');
  const [stepsTried, setStepsTried] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reply composer
  const [replyBody, setReplyBody] = useState('');
  const [replying, setReplying] = useState(false);

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    map.set(currentUser.id, currentUser);
    for (const m of members) map.set(m.id, m);
    return map;
  }, [currentUser, members]);

  const loadIssues = useCallback(async () => {
    if (initialIssues) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('debug_issues')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (err) {
      if (err.code === '42P01' || err.message.includes('debug_issues')) {
        setMigrationMissing(true);
      } else {
        setError(err.message);
      }
      setLoading(false);
      return;
    }
    const list = (data ?? []) as DebugIssue[];
    setIssues(list);
    setSelectedId((prev) => (prev && list.some((i) => i.id === prev) ? prev : (list[0]?.id ?? null)));
    setLoading(false);
  }, [initialIssues]);

  useEffect(() => {
    void loadIssues();
  }, [loadIssues]);

  useEffect(() => {
    if (!selectedId || initialReplies) return;
    void supabase
      .from('debug_replies')
      .select('*')
      .eq('issue_id', selectedId)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (data) setReplies(data as DebugReply[]);
      });
  }, [selectedId, initialReplies]);

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (disciplineFilter !== 'all' && i.discipline !== disciplineFilter) return false;
      if (!q) return true;
      return (
        i.title.toLowerCase().includes(q) ||
        i.error_log.toLowerCase().includes(q) ||
        i.environment.toLowerCase().includes(q) ||
        i.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [issues, query, statusFilter, disciplineFilter]);

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedId) ?? null,
    [issues, selectedId]
  );

  const issueReplies = useMemo(
    () => replies.filter((r) => r.issue_id === selectedId),
    [replies, selectedId]
  );

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    const { data, error: insErr } = await supabase
      .from('debug_issues')
      .insert({
        title: title.trim(),
        discipline,
        severity,
        environment: environment.trim(),
        error_log: errorLog.trim(),
        steps_tried: stepsTried.trim(),
        assignee_id: assigneeId || null,
        github_issue_url: githubUrl.trim(),
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        author_id: currentUser.id,
      })
      .select('*')
      .single();

    setSubmitting(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      const created = data as DebugIssue;
      setIssues((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setTitle('');
      setEnvironment('');
      setErrorLog('');
      setStepsTried('');
      setGithubUrl('');
      setTagsInput('');
      setShowCreate(false);
    }
  };

  const handlePostReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedIssue || !replyBody.trim()) return;
    setReplying(true);
    const { data, error: insErr } = await supabase
      .from('debug_replies')
      .insert({
        issue_id: selectedIssue.id,
        author_id: currentUser.id,
        body: replyBody.trim(),
      })
      .select('*')
      .single();
    setReplying(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setReplies((prev) => [...prev, data as DebugReply]);
      setReplyBody('');
    }
  };

  const handleMarkAcceptedFix = async (reply: DebugReply) => {
    if (!selectedIssue) return;
    if (initialIssues) {
      setReplies((prev) =>
        prev.map((r) =>
          r.issue_id === selectedIssue.id ? { ...r, is_accepted_fix: r.id === reply.id } : r
        )
      );
      setIssues((prev) =>
        prev.map((i) => (i.id === selectedIssue.id ? { ...i, status: 'solved' } : i))
      );
      return;
    }

    await supabase
      .from('debug_replies')
      .update({ is_accepted_fix: false })
      .eq('issue_id', selectedIssue.id);
    await supabase
      .from('debug_replies')
      .update({ is_accepted_fix: true })
      .eq('id', reply.id);
    await supabase
      .from('debug_issues')
      .update({ status: 'solved' })
      .eq('id', selectedIssue.id);

    setReplies((prev) =>
      prev.map((r) =>
        r.issue_id === selectedIssue.id ? { ...r, is_accepted_fix: r.id === reply.id } : r
      )
    );
    setIssues((prev) =>
      prev.map((i) => (i.id === selectedIssue.id ? { ...i, status: 'solved' } : i))
    );
  };

  const handleStatusChange = async (issue: DebugIssue, next: DebugStatus) => {
    await supabase.from('debug_issues').update({ status: next }).eq('id', issue.id);
    setIssues((prev) => prev.map((i) => (i.id === issue.id ? { ...i, status: next } : i)));
  };

  const handleDeleteIssue = async (issue: DebugIssue) => {
    const { error: delErr } = await supabase.from('debug_issues').delete().eq('id', issue.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    setIssues((prev) => prev.filter((i) => i.id !== issue.id));
    if (selectedId === issue.id) setSelectedId(null);
  };

  if (migrationMissing) {
    return (
      <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
        <div className="mb-3 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
          MIGRATION 005 REQUIRED
        </div>
        <h1 className="text-xl font-semibold text-slate-100">
          Run 005_debug_research_dashboard.sql in Supabase
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Paste <code className="text-cyan-300">supabase/migrations/005_debug_research_dashboard.sql</code>{' '}
          into Supabase SQL Editor and click <strong>Run</strong> to activate the Debug Board,
          Research Library, and Mission Dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-semibold text-slate-100">
            <Bug className="h-5 w-5 text-rose-400" />
            Debug Board
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Log stack traces, hardware faults, environments, steps tried, and mark verified fixes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
        >
          <Plus className="h-4 w-4" />
          Log Bug / Error
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="mc-panel-elevated space-y-3 rounded-2xl p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-rose-300">
              Log Engineering Issue
            </h2>
            <button type="button" onClick={() => setShowCreate(false)}>
              <X className="h-4 w-4 text-slate-400" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Issue title (e.g. CAN bus timeout on joint 3)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 sm:col-span-2"
            />
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as DisciplineId)}
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
            >
              {DISCIPLINES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as DebugSeverity)}
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <input
              type="text"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
              placeholder="Environment (Ubuntu 24.04, ROS 2 Jazzy, CUDA 12.4)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 sm:col-span-2"
            />
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            >
              <option value="">Unassigned</option>
              {members
                .filter((m) => m.status === 'active')
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    Assign: {m.display_name}
                  </option>
                ))}
            </select>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="GitHub Issue URL (optional)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <textarea
            rows={3}
            value={errorLog}
            onChange={(e) => setErrorLog(e.target.value)}
            placeholder="Paste stack trace, compiler error, or terminal log..."
            className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-3 font-mono text-xs text-rose-200 placeholder-slate-500"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea
              rows={2}
              value={stepsTried}
              onChange={(e) => setStepsTried(e.target.value)}
              placeholder="Steps already tried..."
              className="rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100"
            />
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Tags (comma-separated, e.g. can-bus, ros2, firmware)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
            >
              {submitting ? 'Saving...' : 'Post Issue'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search errors, logs, environments, past fixes..."
            className="w-full rounded-lg border border-slate-800 bg-[#0D131F] py-2 pr-3 pl-9 text-xs text-slate-200"
          />
        </div>
        <select
          aria-label="Filter debug status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-2 text-xs text-slate-200"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="solved">Solved</option>
        </select>
        <select
          aria-label="Filter debug discipline"
          value={disciplineFilter}
          onChange={(e) => setDisciplineFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-2 text-xs text-slate-200"
        >
          <option value="all">All Disciplines</option>
          {DISCIPLINES.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Issue List */}
        <div className="space-y-2.5 lg:col-span-5">
          {loading ? (
            <div className="mc-panel rounded-2xl py-10 text-center font-mono text-xs text-slate-500">
              LOADING DEBUG BOARD...
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="mc-panel rounded-2xl p-8 text-center text-xs text-slate-400">
              No debug issues found. Click <strong>Log Bug / Error</strong> to track one.
            </div>
          ) : (
            filteredIssues.map((issue) => {
              const disc = getDisciplineMeta(issue.discipline);
              const active = issue.id === selectedId;
              return (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => setSelectedId(issue.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-cyan-500/50 bg-[#121A2B]'
                      : 'border-slate-800/90 bg-[#0D131F]/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-100">{issue.title}</span>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${STATUS_BADGE[issue.status]}`}
                    >
                      {issue.status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}>
                      {disc.shortLabel}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${SEVERITY_BADGE[issue.severity]}`}
                    >
                      {issue.severity}
                    </span>
                    {issue.environment && (
                      <span className="truncate font-mono text-[10px] text-slate-400">
                        {issue.environment}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Issue Inspector */}
        <div className="lg:col-span-7">
          {selectedIssue ? (
            <div className="mc-panel space-y-4 rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">{selectedIssue.title}</h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${SEVERITY_BADGE[selectedIssue.severity]}`}
                    >
                      {selectedIssue.severity}
                    </span>
                    <select
                      aria-label="Issue status"
                      value={selectedIssue.status}
                      onChange={(e) =>
                        void handleStatusChange(selectedIssue, e.target.value as DebugStatus)
                      }
                      className="rounded border border-slate-700 bg-[#070B12] px-2 py-0.5 font-mono text-[11px] uppercase text-slate-200"
                    >
                      <option value="open">open</option>
                      <option value="investigating">investigating</option>
                      <option value="solved">solved</option>
                    </select>
                    {selectedIssue.environment && (
                      <span className="font-mono text-xs text-slate-400">
                        {selectedIssue.environment}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {selectedIssue.github_issue_url && (
                    <a
                      href={selectedIssue.github_issue_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-cyan-300 hover:border-cyan-500/40"
                    >
                      GitHub Issue
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {(selectedIssue.author_id === currentUser.id || currentUser.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteIssue(selectedIssue)}
                      aria-label="Delete debug issue"
                      className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {selectedIssue.error_log && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-rose-300">
                    <Terminal className="h-3.5 w-3.5" />
                    Error Log / Stack Trace
                  </div>
                  <pre className="max-h-56 overflow-auto rounded-xl border border-rose-500/20 bg-[#060911] p-3 font-mono text-xs text-rose-200">
                    {selectedIssue.error_log}
                  </pre>
                </div>
              )}

              {selectedIssue.steps_tried && (
                <div className="rounded-xl border border-slate-800 bg-[#080D16] p-3.5">
                  <div className="mb-1 font-mono text-[10px] uppercase tracking-widest text-slate-400">
                    Steps Tried
                  </div>
                  <p className="whitespace-pre-wrap text-xs text-slate-300">
                    {selectedIssue.steps_tried}
                  </p>
                </div>
              )}

              {/* Replies / Proposed Fixes */}
              <div className="space-y-3 border-t border-slate-800 pt-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
                  Solutions & Replies ({issueReplies.length})
                </div>
                {issueReplies.map((r) => {
                  const author = memberMap.get(r.author_id);
                  return (
                    <div
                      key={r.id}
                      className={`rounded-xl border p-3.5 ${
                        r.is_accepted_fix
                          ? 'border-emerald-500/50 bg-emerald-500/10'
                          : 'border-slate-800 bg-[#080D16]'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-200">
                          {author?.display_name ?? 'Teammate'}
                        </span>
                        {r.is_accepted_fix ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            ACCEPTED FIX
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleMarkAcceptedFix(r)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Mark Accepted Fix
                          </button>
                        )}
                      </div>
                      <MessageContent body={r.body} members={members} />
                    </div>
                  );
                })}

                <form onSubmit={handlePostReply} className="flex gap-2">
                  <input
                    type="text"
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Post a diagnosis, code fix, or workaround..."
                    className="flex-1 rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={replying || !replyBody.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Reply
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="mc-panel flex min-h-[260px] items-center justify-center rounded-2xl p-8 text-xs text-slate-500">
              Select an issue on the left to inspect logs and solutions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
