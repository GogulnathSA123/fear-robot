import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BellRing,
  FileText,
  FlaskConical,
  Lightbulb,
  MessageSquare,
  Users,
} from 'lucide-react';
import { DISCIPLINES, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type { Idea, Profile, SimulationRun, VaultNote } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { DisciplineHelpPanel } from '../help/DisciplineHelpPanel';
import { IdeasHubPage } from '../ideas/IdeasHubPage';
import { DisciplineVisualizer } from './DisciplineVisualizers';

interface DisciplineLabPageProps {
  currentUser?: Profile;
  members: Profile[];
  initialSimulations?: SimulationRun[];
  initialNotes?: VaultNote[];
  initialIdeas?: Idea[];
}

const LAB_SUBTITLES: Record<DisciplineId, string> = {
  chemical: 'Reaction kinetics, composite materials, battery chemistry, and thermal safety.',
  mechanical: 'CAD assemblies, actuator drivetrains, FEA structural stress, and fabrication.',
  aerospace: 'CFD meshes, airfoil aerodynamics, propulsion, and thermal-fluid simulations.',
  robotics: 'Kinematics, manipulation, perception, ROS 2 nodes, and hardware integration.',
  ai: 'VLA architectures, RL policies, sim-to-real transfer, and foundation models.',
  control_systems: 'PID/MPC loops, Kalman state estimation, stability margins, and real-time firmware.',
};

const LAB_IMAGES: Record<DisciplineId, string> = {
  chemical: 'bg-chemical.jpg',
  mechanical: 'bg-mechanical.jpg',
  aerospace: 'bg-aerospace.jpg',
  robotics: 'bg-robotics.jpg',
  ai: 'bg-ai.jpg',
  control_systems: 'bg-control-systems.jpg',
};

export function DisciplineLabPage({
  currentUser,
  members,
  initialSimulations,
  initialNotes,
  initialIdeas,
}: DisciplineLabPageProps) {
  const { disciplineId } = useParams<{ disciplineId: string }>();
  const navigate = useNavigate();

  const validId: DisciplineId = DISCIPLINES.some((d) => d.id === disciplineId)
    ? (disciplineId as DisciplineId)
    : 'robotics';

  const meta = getDisciplineMeta(validId);

  const [sims, setSims] = useState<SimulationRun[]>(initialSimulations ?? []);
  const [notes, setNotes] = useState<VaultNote[]>(initialNotes ?? []);

  useEffect(() => {
    if (initialSimulations && initialNotes) return;
    let cancelled = false;

    const load = async () => {
      const [simRes, noteRes] = await Promise.all([
        supabase
          .from('simulations')
          .select('*')
          .eq('discipline', validId)
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('vault_notes')
          .select('*')
          .eq('discipline', validId)
          .order('updated_at', { ascending: false })
          .limit(6),
      ]);

      if (!cancelled) {
        if (simRes.data) setSims(simRes.data as SimulationRun[]);
        if (noteRes.data) setNotes(noteRes.data as VaultNote[]);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [validId, initialSimulations, initialNotes]);

  const disciplineMembers = useMemo(
    () => members.filter((m) => m.status === 'active' && m.discipline === validId),
    [members, validId]
  );

  const filteredSims = useMemo(
    () => sims.filter((s) => s.discipline === validId),
    [sims, validId]
  );

  const filteredNotes = useMemo(
    () => notes.filter((n) => n.discipline === validId),
    [notes, validId]
  );

  return (
    <div className="space-y-6">
      {/* Top Discipline Lab Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        {DISCIPLINES.map((d) => {
          const active = d.id === validId;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => navigate(`/disciplines/${d.id}`)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? `${d.badgeClass} shadow-sm`
                  : 'border-slate-800/90 bg-[#0D131F]/80 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${d.dotClass}`} />
              {d.label}
            </button>
          );
        })}
      </div>

      {/* Hero + Interactive Discipline Visualizer */}
      <section className="mc-panel-elevated relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <img
          src={`${(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')}images/${LAB_IMAGES[validId]}`}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-25"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070B12]/90 via-[#070B12]/70 to-[#070B12]/80" />
        <div className={`absolute inset-x-0 top-0 z-10 h-1 opacity-90 ${meta.dotClass}`} />

        <div className="relative z-10 mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-300">
              <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
              {meta.shortLabel} DISCIPLINE WORKSPACE
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-50">{meta.label} Lab</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">{LAB_SUBTITLES[validId]}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/chat"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              #{validId.replace('_', '-')}
            </Link>
            <Link
              to="/simulations"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
            >
              <FlaskConical className="h-3.5 w-3.5 text-cyan-400" />
              Simulations
            </Link>
            <Link
              to="/vault"
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25"
            >
              <FileText className="h-3.5 w-3.5" />
              Obsidian Vault
            </Link>
            <a
              href="#discipline-ideas"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Ideas Studio
            </a>
            <a
              href="#discipline-help"
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
            >
              <BellRing className="h-3.5 w-3.5" />
              Ask Team Help
            </a>
          </div>
        </div>

        <div className="relative z-10">
          <DisciplineVisualizer discipline={validId} />
        </div>
      </section>

      {/* Live Discipline Data: Crew, Simulations, Vault Notes */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Crew */}
        <div className="mc-panel rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
              <Users className="h-4 w-4 text-cyan-400" />
              {meta.shortLabel} Crew ({disciplineMembers.length})
            </h2>
            <Link to="/team" className="text-[11px] text-cyan-400 hover:text-cyan-300">
              All crew →
            </Link>
          </div>
          {disciplineMembers.length === 0 ? (
            <p className="text-xs text-slate-500">
              No active members assigned to {meta.label} yet.
            </p>
          ) : (
            <div className="space-y-2">
              {disciplineMembers.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-800/90 bg-[#070B12]/70 p-3"
                >
                  <div className="text-sm font-medium text-slate-100">{m.display_name}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(m.skills ?? []).slice(0, 4).map((s) => (
                      <span
                        key={s}
                        className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Simulations */}
        <div className="mc-panel rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
              <FlaskConical className="h-4 w-4 text-cyan-400" />
              Simulations ({filteredSims.length})
            </h2>
            <Link to="/simulations" className="text-[11px] text-cyan-400 hover:text-cyan-300">
              Open hub →
            </Link>
          </div>
          {filteredSims.length === 0 ? (
            <p className="text-xs text-slate-500">
              No {meta.label} simulation runs logged yet.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredSims.map((sim) => (
                <Link
                  key={sim.id}
                  to="/simulations"
                  className="block rounded-xl border border-slate-800/90 bg-[#070B12]/70 p-3 transition hover:border-cyan-500/40"
                >
                  <div className="truncate text-sm font-medium text-slate-100">{sim.title}</div>
                  <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>{sim.solver || 'Solver'}</span>
                    <span className="uppercase text-cyan-300">{sim.status}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Obsidian Vault Notes */}
        <div className="mc-panel rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
              <FileText className="h-4 w-4 text-violet-400" />
              Obsidian Notes ({filteredNotes.length})
            </h2>
            <Link to="/vault" className="text-[11px] text-violet-300 hover:text-violet-200">
              Open vault →
            </Link>
          </div>
          {filteredNotes.length === 0 ? (
            <p className="text-xs text-slate-500">
              No {meta.label} notes in the Obsidian Team Vault yet.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredNotes.map((n) => (
                <Link
                  key={n.id}
                  to="/vault"
                  className="block rounded-xl border border-slate-800/90 bg-[#070B12]/70 p-3 transition hover:border-violet-500/40"
                >
                  <div className="truncate text-sm font-medium text-slate-100">{n.title}</div>
                  <div className="mt-1 font-mono text-[10px] text-violet-300/80">{n.folder}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Instant Team Help & Resource Requests (Paper Downloads, Files, Unblocks) */}
      {currentUser && (
        <DisciplineHelpPanel
          discipline={validId}
          currentUser={currentUser}
          members={members}
        />
      )}

      {/* Discipline-Scoped Idea & Research Blueprint Studio */}
      {currentUser && (
        <section
          id="discipline-ideas"
          className="mc-panel rounded-2xl border border-amber-500/20 p-5"
        >
          <IdeasHubPage
            key={validId}
            currentUser={currentUser}
            members={members}
            fixedDiscipline={validId}
            compactHeader
            initialIdeas={initialIdeas}
          />
        </section>
      )}
    </div>
  );
}
