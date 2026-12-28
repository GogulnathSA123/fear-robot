import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Bug,
  Calendar,
  ExternalLink,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Plus,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { DISCIPLINES, TEAM_CONFIG, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type {
  MeetingLink,
  MissionTask,
  Profile,
  TaskPriority,
  TaskStatus,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

interface DashboardPageProps {
  currentUser: Profile;
  members: Profile[];
  initialTasks?: MissionTask[];
  initialMeetings?: MeetingLink[];
}

const COLUMNS: { id: TaskStatus; label: string; accent: string }[] = [
  { id: 'todo', label: 'To Do', accent: 'text-slate-300' },
  { id: 'in_progress', label: 'In Progress', accent: 'text-cyan-300' },
  { id: 'review', label: 'Review', accent: 'text-amber-300' },
  { id: 'done', label: 'Done', accent: 'text-emerald-300' },
];

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  low: 'border-slate-700 bg-slate-800/80 text-slate-300',
  medium: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
  high: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
};

export function DashboardPage({
  currentUser,
  members,
  initialTasks,
  initialMeetings,
}: DashboardPageProps) {
  const [tasks, setTasks] = useState<MissionTask[]>(initialTasks ?? []);
  const [meetings, setMeetings] = useState<MeetingLink[]>(initialMeetings ?? []);
  const [counts, setCounts] = useState({ sims: 0, bugs: 0, notes: 0 });
  const [loading, setLoading] = useState(!initialTasks);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Task form
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [tTitle, setTTitle] = useState('');
  const [tDiscipline, setTDiscipline] = useState<DisciplineId>(currentUser.discipline);
  const [tPriority, setTPriority] = useState<TaskPriority>('medium');
  const [tAssignee, setTAssignee] = useState('');
  const [tMilestone, setTMilestone] = useState('');

  // Meeting form
  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [mTitle, setMTitle] = useState('');
  const [mUrl, setMUrl] = useState('');
  const [mSchedule, setMSchedule] = useState('');

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    map.set(currentUser.id, currentUser);
    for (const m of members) map.set(m.id, m);
    return map;
  }, [currentUser, members]);

  const loadAll = useCallback(async () => {
    if (initialTasks) return;
    setLoading(true);
    const [taskRes, meetRes, simRes, bugRes, noteRes] = await Promise.all([
      supabase.from('mission_tasks').select('*').order('created_at', { ascending: false }),
      supabase.from('meeting_links').select('*').order('created_at', { ascending: false }),
      supabase.from('simulations').select('id', { count: 'exact', head: true }),
      supabase
        .from('debug_issues')
        .select('id', { count: 'exact', head: true })
        .neq('status', 'solved'),
      supabase.from('vault_notes').select('id', { count: 'exact', head: true }),
    ]);

    if (taskRes.error) {
      if (taskRes.error.code === '42P01' || taskRes.error.message.includes('mission_tasks')) {
        setMigrationMissing(true);
      } else {
        setError(taskRes.error.message);
      }
      setLoading(false);
      return;
    }

    setTasks((taskRes.data ?? []) as MissionTask[]);
    setMeetings((meetRes.data ?? []) as MeetingLink[]);
    setCounts({
      sims: simRes.count ?? 0,
      bugs: bugRes.count ?? 0,
      notes: noteRes.count ?? 0,
    });
    setLoading(false);
  }, [initialTasks]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) return;
    const { data, error: insErr } = await supabase
      .from('mission_tasks')
      .insert({
        title: tTitle.trim(),
        discipline: tDiscipline,
        priority: tPriority,
        assignee_id: tAssignee || null,
        milestone: tMilestone.trim(),
        author_id: currentUser.id,
      })
      .select('*')
      .single();
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setTasks((prev) => [data as MissionTask, ...prev]);
      setTTitle('');
      setTMilestone('');
      setShowTaskForm(false);
    }
  };

  const handleMoveTask = async (task: MissionTask, status: TaskStatus) => {
    if (!initialTasks) {
      await supabase.from('mission_tasks').update({ status }).eq('id', task.id);
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
  };

  const handleDeleteTask = async (task: MissionTask) => {
    await supabase.from('mission_tasks').delete().eq('id', task.id);
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
  };

  const handleCreateMeeting = async (e: FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim() || !mUrl.trim()) return;
    const { data, error: insErr } = await supabase
      .from('meeting_links')
      .insert({
        title: mTitle.trim(),
        url: mUrl.trim(),
        schedule: mSchedule.trim(),
        created_by: currentUser.id,
      })
      .select('*')
      .single();
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setMeetings((prev) => [data as MeetingLink, ...prev]);
      setMTitle('');
      setMUrl('');
      setMSchedule('');
      setShowMeetingForm(false);
    }
  };

  const handleDeleteMeeting = async (m: MeetingLink) => {
    await supabase.from('meeting_links').delete().eq('id', m.id);
    setMeetings((prev) => prev.filter((x) => x.id !== m.id));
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
          into Supabase SQL Editor and click <strong>Run</strong>.
        </p>
      </div>
    );
  }

  const activeCrew = members.filter((m) => m.status === 'active').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-semibold text-slate-100">
            <LayoutDashboard className="h-5 w-5 text-cyan-400" />
            {TEAM_CONFIG.name} Mission Dashboard
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Team tasks, milestones, live telemetry counts, and quick-launch meeting rooms.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowMeetingForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D131F] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
          >
            <Video className="h-4 w-4 text-emerald-400" />
            Add Meeting Room
          </button>
          <button
            type="button"
            onClick={() => setShowTaskForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/team" className="mc-panel mc-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Crew</span>
            <Users className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-50">
            {activeCrew}/{TEAM_CONFIG.targetSize}
          </div>
        </Link>
        <Link to="/simulations" className="mc-panel mc-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Simulations Logged</span>
            <FlaskConical className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-sky-300">{counts.sims}</div>
        </Link>
        <Link to="/debug" className="mc-panel mc-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Open Debug Issues</span>
            <Bug className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-300">{counts.bugs}</div>
        </Link>
        <Link to="/vault" className="mc-panel mc-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Obsidian Vault Notes</span>
            <FileText className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-violet-300">{counts.notes}</div>
        </Link>
      </div>

      {/* Create Task Form */}
      {showTaskForm && (
        <form onSubmit={handleCreateTask} className="mc-panel-elevated grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            required
            value={tTitle}
            onChange={(e) => setTTitle(e.target.value)}
            placeholder="Task title *"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 lg:col-span-2"
          />
          <select
            value={tDiscipline}
            onChange={(e) => setTDiscipline(e.target.value as DisciplineId)}
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
          >
            {DISCIPLINES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
          <select
            value={tPriority}
            onChange={(e) => setTPriority(e.target.value as TaskPriority)}
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
          >
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
          </select>
          <select
            value={tAssignee}
            onChange={(e) => setTAssignee(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
          >
            <option value="">Unassigned</option>
            {members
              .filter((m) => m.status === 'active')
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.display_name}
                </option>
              ))}
          </select>
          <input
            type="text"
            value={tMilestone}
            onChange={(e) => setTMilestone(e.target.value)}
            placeholder="Milestone (e.g. Prototype V1)"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 lg:col-span-3"
          />
          <div className="flex justify-end gap-2 lg:col-span-2">
            <button
              type="button"
              onClick={() => setShowTaskForm(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950"
            >
              Add Task
            </button>
          </div>
        </form>
      )}

      {/* Add Meeting Room Form */}
      {showMeetingForm && (
        <form onSubmit={handleCreateMeeting} className="mc-panel-elevated grid gap-3 rounded-2xl p-4 sm:grid-cols-4">
          <input
            type="text"
            required
            value={mTitle}
            onChange={(e) => setMTitle(e.target.value)}
            placeholder="Room name (e.g. Weekly All-Hands)"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="url"
            required
            value={mUrl}
            onChange={(e) => setMUrl(e.target.value)}
            placeholder="https://meet.google.com/..."
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
          />
          <input
            type="text"
            value={mSchedule}
            onChange={(e) => setMSchedule(e.target.value)}
            placeholder="Schedule (e.g. Wed 18:00 UTC)"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Save Room
          </button>
        </form>
      )}

      {/* Quick-Launch Meeting Links */}
      {meetings.length > 0 && (
        <section className="mc-panel rounded-2xl p-4">
          <div className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-emerald-300">
            <Video className="h-4 w-4" />
            Quick-Launch Meeting Rooms
          </div>
          <div className="flex flex-wrap gap-2.5">
            {meetings.map((m) => (
              <div
                key={m.id}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
              >
                <a
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium hover:underline"
                >
                  <span>{m.title}</span>
                  {m.schedule && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300/80">
                      <Calendar className="h-3 w-3" />
                      {m.schedule}
                    </span>
                  )}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {(m.created_by === currentUser.id || currentUser.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteMeeting(m)}
                    aria-label={`Remove ${m.title}`}
                    className="ml-1 text-emerald-300/60 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Kanban Board */}
      {loading ? (
        <div className="mc-panel rounded-2xl py-10 text-center font-mono text-xs text-slate-500">
          LOADING MISSION TASKS...
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <div key={col.id} className="mc-panel flex flex-col rounded-2xl p-3.5">
                <div className="mb-3 flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span className={`font-mono text-xs font-semibold uppercase tracking-wider ${col.accent}`}>
                    {col.label}
                  </span>
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="py-6 text-center text-[11px] text-slate-600">Empty</p>
                  ) : (
                    colTasks.map((task) => {
                      const disc = getDisciplineMeta(task.discipline);
                      const assignee = task.assignee_id ? memberMap.get(task.assignee_id) : null;
                      return (
                        <div
                          key={task.id}
                          className="rounded-xl border border-slate-800/90 bg-[#070B12]/85 p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-100">{task.title}</div>
                            {(task.author_id === currentUser.id || currentUser.role === 'admin') && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteTask(task)}
                                aria-label={`Delete ${task.title}`}
                                className="text-slate-600 hover:text-rose-300"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1">
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] ${disc.badgeClass}`}
                            >
                              {disc.shortLabel}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${PRIORITY_STYLE[task.priority]}`}
                            >
                              {task.priority}
                            </span>
                            {task.milestone && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                                {task.milestone}
                              </span>
                            )}
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="truncate text-[10px] text-slate-400">
                              {assignee?.display_name ?? 'Unassigned'}
                            </span>
                            <select
                              aria-label={`Status for ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                void handleMoveTask(task, e.target.value as TaskStatus)
                              }
                              className="rounded border border-slate-800 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                            >
                              <option value="todo">To Do</option>
                              <option value="in_progress">In Progress</option>
                              <option value="review">Review</option>
                              <option value="done">Done</option>
                            </select>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
