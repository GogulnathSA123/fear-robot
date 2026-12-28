import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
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
import { FearRobotLogo } from '../../components/ui/FearRobotLogo';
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

interface ActivityItem {
  id: string;
  kind: 'sim' | 'bug' | 'note';
  title: string;
  to: string;
  created_at: string;
}

const COLUMNS: { id: TaskStatus; label: string; accent: string; ring: string }[] = [
  { id: 'todo', label: 'To Do', accent: 'text-slate-200', ring: 'border-t-slate-500/70' },
  { id: 'in_progress', label: 'In Progress', accent: 'text-cyan-300', ring: 'border-t-cyan-400/80' },
  { id: 'review', label: 'Review', accent: 'text-amber-300', ring: 'border-t-amber-400/80' },
  { id: 'done', label: 'Done', accent: 'text-emerald-300', ring: 'border-t-emerald-400/80' },
];

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  low: 'border-slate-700 bg-slate-800/80 text-slate-300',
  medium: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
  high: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
};

const LAB_IMAGES: Record<DisciplineId, string> = {
  chemical: 'bg-chemical.jpg',
  mechanical: 'bg-mechanical.jpg',
  aerospace: 'bg-aerospace.jpg',
  robotics: 'bg-robotics.jpg',
  ai: 'bg-ai.jpg',
  control_systems: 'bg-control-systems.jpg',
};

export function DashboardPage({
  currentUser,
  members,
  initialTasks,
  initialMeetings,
}: DashboardPageProps) {
  const [tasks, setTasks] = useState<MissionTask[]>(initialTasks ?? []);
  const [meetings, setMeetings] = useState<MeetingLink[]>(initialMeetings ?? []);
  const [counts, setCounts] = useState({ sims: 0, bugs: 0, notes: 0, papers: 0 });
  const [activity, setActivity] = useState<ActivityItem[]>([]);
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
    const [taskRes, meetRes, simRes, bugRes, noteRes, paperRes] = await Promise.all([
      supabase.from('mission_tasks').select('*').order('created_at', { ascending: false }),
      supabase.from('meeting_links').select('*').order('created_at', { ascending: false }),
      supabase
        .from('simulations')
        .select('id,title,created_at', { count: 'exact' })
        .order('created_at', { ascending: false })
        .limit(4),
      supabase
        .from('debug_issues')
        .select('id,title,created_at,status', { count: 'exact' })
        .order('created_at', { ascending: false })
        .limit(4),
      supabase
        .from('vault_notes')
        .select('id,title,updated_at', { count: 'exact' })
        .order('updated_at', { ascending: false })
        .limit(4),
      supabase.from('research_papers').select('id', { count: 'exact', head: true }),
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

    const openBugs = ((bugRes.data ?? []) as Array<{ status?: string }>).filter(
      (b) => b.status !== 'solved'
    ).length;

    setCounts({
      sims: simRes.count ?? 0,
      bugs: openBugs,
      notes: noteRes.count ?? 0,
      papers: paperRes.count ?? 0,
    });

    const feed: ActivityItem[] = [
      ...((simRes.data ?? []) as Array<{ id: string; title: string; created_at: string }>).map(
        (s) => ({
          id: `sim-${s.id}`,
          kind: 'sim' as const,
          title: s.title,
          to: '/simulations',
          created_at: s.created_at,
        })
      ),
      ...((bugRes.data ?? []) as Array<{ id: string; title: string; created_at: string }>).map(
        (b) => ({
          id: `bug-${b.id}`,
          kind: 'bug' as const,
          title: b.title,
          to: '/debug',
          created_at: b.created_at,
        })
      ),
      ...((noteRes.data ?? []) as Array<{ id: string; title: string; updated_at: string }>).map(
        (n) => ({
          id: `note-${n.id}`,
          kind: 'note' as const,
          title: n.title,
          to: '/vault',
          created_at: n.updated_at,
        })
      ),
    ]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 8);

    setActivity(feed);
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
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const taskProgress = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;
  const imgBase = `${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}images/`;

  return (
    <div className="space-y-6">
      {/* Large Mission Command Hero */}
      <section className="mc-panel-elevated relative overflow-hidden rounded-2xl p-6 sm:p-7">
        <div className="pointer-events-none absolute top-3 left-3 h-3.5 w-3.5 border-t-2 border-l-2 border-cyan-400/60" />
        <div className="pointer-events-none absolute top-3 right-3 h-3.5 w-3.5 border-t-2 border-r-2 border-violet-400/60" />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="mc-glow-cyan flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-cyan-500/40 bg-cyan-500/10">
              <FearRobotLogo className="h-10 w-10" />
            </div>
            <div>
              <div className="font-mono text-[11px] uppercase tracking-widest text-cyan-300">
                Command Center · Live Telemetry
              </div>
              <h1 className="mt-0.5 flex items-center gap-2.5 text-2xl font-bold text-slate-50 sm:text-3xl">
                <LayoutDashboard className="h-6 w-6 text-cyan-400" />
                {TEAM_CONFIG.name} Mission Dashboard
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Real-time crew progress, Kanban milestones, discipline labs, and quick-launch
                meeting rooms.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setShowMeetingForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Video className="h-4 w-4" />
              Add Meeting Room
            </button>
            <button
              type="button"
              onClick={() => setShowTaskForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          </div>
        </div>

        {/* Mission Task Progress Bar */}
        <div className="mt-5 rounded-xl border border-slate-800/90 bg-[#070B12]/70 p-3.5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-wider text-slate-400">
              Mission Completion ({doneTasks} / {tasks.length} tasks done)
            </span>
            <span className="font-mono font-bold text-cyan-300">{taskProgress}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 transition-all duration-500"
              style={{ width: `${taskProgress}%` }}
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Large 5-Tile KPI Telemetry Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Link to="/team" className="mc-panel mc-card-hover relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-cyan-400/80" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Active Crew</span>
            <Users className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-slate-50">
            {activeCrew}
            <span className="text-base text-slate-500">/{TEAM_CONFIG.targetSize}</span>
          </div>
        </Link>
        <Link to="/simulations" className="mc-panel mc-card-hover relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-sky-400/80" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Simulations</span>
            <FlaskConical className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-sky-300">{counts.sims}</div>
        </Link>
        <Link to="/debug" className="mc-panel mc-card-hover relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-rose-400/80" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Open Bugs</span>
            <Bug className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-rose-300">{counts.bugs}</div>
        </Link>
        <Link to="/vault" className="mc-panel mc-card-hover relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-violet-400/80" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Obsidian Notes</span>
            <FileText className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-violet-300">{counts.notes}</div>
        </Link>
        <Link to="/research" className="mc-panel mc-card-hover relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-400/80" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Saved Papers</span>
            <BookOpen className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-emerald-300">{counts.papers}</div>
        </Link>
      </div>

      {/* Create Task Form */}
      {showTaskForm && (
        <form
          onSubmit={handleCreateTask}
          className="mc-panel-elevated grid gap-3 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="text"
            required
            value={tTitle}
            onChange={(e) => setTTitle(e.target.value)}
            placeholder="Task title *"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 lg:col-span-2"
          />
          <select
            value={tDiscipline}
            onChange={(e) => setTDiscipline(e.target.value as DisciplineId)}
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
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
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
          >
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
          </select>
          <select
            value={tAssignee}
            onChange={(e) => setTAssignee(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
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
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 lg:col-span-3"
          />
          <div className="flex justify-end gap-2 lg:col-span-2">
            <button
              type="button"
              onClick={() => setShowTaskForm(false)}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950"
            >
              Add Task
            </button>
          </div>
        </form>
      )}

      {/* Add Meeting Room Form */}
      {showMeetingForm && (
        <form
          onSubmit={handleCreateMeeting}
          className="mc-panel-elevated grid gap-3 rounded-2xl p-5 sm:grid-cols-4"
        >
          <input
            type="text"
            required
            value={mTitle}
            onChange={(e) => setMTitle(e.target.value)}
            placeholder="Room name (e.g. Weekly All-Hands)"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
          />
          <input
            type="url"
            required
            value={mUrl}
            onChange={(e) => setMUrl(e.target.value)}
            placeholder="https://meet.google.com/..."
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
          />
          <input
            type="text"
            value={mSchedule}
            onChange={(e) => setMSchedule(e.target.value)}
            placeholder="Schedule (e.g. Wed 18:00 UTC)"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100"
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
        <section className="mc-panel rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-emerald-300">
            <Video className="h-4 w-4" />
            Quick-Launch Meeting Rooms
          </div>
          <div className="flex flex-wrap gap-3">
            {meetings.map((m) => (
              <div
                key={m.id}
                className="inline-flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200"
              >
                <a
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-medium hover:underline"
                >
                  <span>{m.title}</span>
                  {m.schedule && (
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-emerald-300/80">
                      <Calendar className="h-3.5 w-3.5" />
                      {m.schedule}
                    </span>
                  )}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                {(m.created_by === currentUser.id || currentUser.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteMeeting(m)}
                    aria-label={`Remove ${m.title}`}
                    className="ml-1 text-emerald-300/60 hover:text-rose-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Spacious Full-Width Kanban Board */}
      {loading ? (
        <div className="mc-panel rounded-2xl py-16 text-center font-mono text-sm text-slate-500">
          LOADING MISSION TASKS...
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className={`mc-panel flex min-h-[360px] flex-col rounded-2xl border-t-2 p-4 ${col.ring}`}
              >
                <div className="mb-4 flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                  <span
                    className={`font-mono text-xs font-bold uppercase tracking-wider ${col.accent}`}
                  >
                    {col.label}
                  </span>
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs text-slate-300">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {colTasks.length === 0 ? (
                    <p className="py-12 text-center text-xs text-slate-600">No tasks in {col.label}</p>
                  ) : (
                    colTasks.map((task) => {
                      const disc = getDisciplineMeta(task.discipline);
                      const assignee = task.assignee_id ? memberMap.get(task.assignee_id) : null;
                      return (
                        <div
                          key={task.id}
                          className="mc-card-hover rounded-xl border border-slate-800/90 bg-[#070B12]/90 p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-sm font-semibold leading-snug text-slate-100">
                              {task.title}
                            </div>
                            {(task.author_id === currentUser.id || currentUser.role === 'admin') && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteTask(task)}
                                aria-label={`Delete ${task.title}`}
                                className="text-slate-600 hover:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                            >
                              {disc.shortLabel}
                            </span>
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${PRIORITY_STYLE[task.priority]}`}
                            >
                              {task.priority}
                            </span>
                            {task.milestone && (
                              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                                {task.milestone}
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5">
                            <span className="truncate text-xs text-slate-400">
                              {assignee?.display_name ?? 'Unassigned'}
                            </span>
                            <select
                              aria-label={`Status for ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                void handleMoveTask(task, e.target.value as TaskStatus)
                              }
                              className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-200"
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

      {/* Bottom Row: Visual Discipline Labs Launcher + Unified Recent Activity */}
      <div className="grid gap-6 xl:grid-cols-12">
        <section className="mc-panel rounded-2xl p-5 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
              Discipline Labs — Direct Access
            </h2>
            <span className="text-xs text-slate-500">6 specialized engineering workspaces</span>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {DISCIPLINES.map((d) => {
              const count = members.filter(
                (m) => m.status === 'active' && m.discipline === d.id
              ).length;
              return (
                <Link
                  key={d.id}
                  to={`/disciplines/${d.id}`}
                  className="group relative flex h-28 flex-col justify-between overflow-hidden rounded-xl border border-slate-800 p-4 transition hover:border-cyan-400/50"
                >
                  <img
                    src={`${imgBase}${LAB_IMAGES[d.id]}`}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40 transition duration-500 group-hover:scale-105 group-hover:opacity-55"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050912]/95 via-[#050912]/55 to-[#050912]/40" />
                  <div className="relative z-10 flex items-center justify-between">
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] ${d.badgeClass}`}
                    >
                      {d.shortLabel}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cyan-300" />
                  </div>
                  <div className="relative z-10">
                    <div className="text-sm font-bold text-slate-50">{d.label} Lab</div>
                    <div className="font-mono text-[10px] text-slate-300">
                      {count} {count === 1 ? 'member' : 'members'}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mc-panel rounded-2xl p-5 xl:col-span-4">
          <div className="mb-4 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
            <Activity className="h-4 w-4" />
            Recent Mission Activity
          </div>
          {activity.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Recent simulations, debug issues, and Obsidian notes will stream here automatically.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activity.map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#070B12]/75 px-3.5 py-2.5 text-xs transition hover:border-cyan-500/40"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {item.kind === 'sim' && <FlaskConical className="h-3.5 w-3.5 shrink-0 text-sky-400" />}
                    {item.kind === 'bug' && <Bug className="h-3.5 w-3.5 shrink-0 text-rose-400" />}
                    {item.kind === 'note' && <FileText className="h-3.5 w-3.5 shrink-0 text-violet-400" />}
                    <span className="truncate font-medium text-slate-200">{item.title}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] uppercase text-slate-500">
                    {item.kind}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
