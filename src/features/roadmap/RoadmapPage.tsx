import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Plus,
  Rocket,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getDisciplineMeta } from '../../lib/constants';
import type {
  Database,
  Profile,
  RoadmapDeliverable,
  RoadmapStage,
  RoadmapStageStatus,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

interface RoadmapPageProps {
  currentUser: Profile;
  initialStages?: RoadmapStage[];
}

const DEFAULT_ROADMAP_STAGES: RoadmapStage[] = [
  {
    id: 'seed-1',
    stage_order: 1,
    phase: 'Discovery & Design',
    title: 'Project Thinking & Problem Framing',
    short_label: 'Ideation',
    description:
      'Define mission goals, user pain points, operating environment, and core robot requirements.',
    status: 'completed',
    disciplines: ['robotics', 'ai', 'mechanical', 'aerospace', 'chemical', 'control_systems'],
    deliverables: [
      { id: 'd1', title: 'Problem statement & mission scope locked', done: true },
      { id: 'd2', title: 'Key performance & safety requirements defined', done: true },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-2',
    stage_order: 2,
    phase: 'Discovery & Design',
    title: 'Research & Feasibility Study',
    short_label: 'Research',
    description:
      'Literature survey, prior art benchmarks, physics/material trade-offs, and risk matrix.',
    status: 'in_progress',
    disciplines: ['ai', 'robotics', 'chemical', 'aerospace'],
    deliverables: [
      { id: 'd3', title: 'Core papers & benchmarks compiled', done: true },
      { id: 'd4', title: 'Feasibility & power/mass budget approved', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-3',
    stage_order: 3,
    phase: 'Discovery & Design',
    title: 'System Architecture & CAD Design',
    short_label: 'CAD & Arch',
    description:
      'Subsystem block diagrams, mechanical CAD assemblies, PCB schematics, and software interfaces.',
    status: 'upcoming',
    disciplines: ['mechanical', 'robotics', 'control_systems'],
    deliverables: [
      { id: 'd5', title: 'Full 3D CAD assembly & kinematics frozen', done: false },
      { id: 'd6', title: 'Electrical harness & ROS 2 interface spec', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-4',
    stage_order: 4,
    phase: 'Discovery & Design',
    title: 'Simulation & Multiphysics Analysis',
    short_label: 'Simulation',
    description:
      'FEA structural stress, CFD aerodynamics, thermal/battery kinetics, and control/RL sim-to-real.',
    status: 'upcoming',
    disciplines: ['aerospace', 'mechanical', 'chemical', 'ai', 'control_systems'],
    deliverables: [
      { id: 'd7', title: 'FEA & thermal safety factors verified (>2.0)', done: false },
      { id: 'd8', title: 'Control loops & AI policies validated in sim', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-5',
    stage_order: 5,
    phase: 'Build & Validate',
    title: 'BOM Sourcing & Rapid Prototyping',
    short_label: 'Prototype',
    description:
      'Finalize prototype BOM, order actuators/sensors/materials, 3D print & CNC first alpha parts.',
    status: 'upcoming',
    disciplines: ['mechanical', 'robotics', 'chemical'],
    deliverables: [
      { id: 'd9', title: 'Alpha BOM ordered & received', done: false },
      { id: 'd10', title: 'First alpha mechanical & PCB prototype built', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-6',
    stage_order: 6,
    phase: 'Build & Validate',
    title: 'Subsystem Integration & Bring-Up',
    short_label: 'Integration',
    description:
      'Combine mechanics, electronics, firmware, perception, and control loops into a working unit.',
    status: 'upcoming',
    disciplines: ['robotics', 'control_systems', 'ai', 'mechanical'],
    deliverables: [
      { id: 'd11', title: 'Hardware-in-the-loop bring-up passing', done: false },
      { id: 'd12', title: 'End-to-end autonomy & telemetry live', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-7',
    stage_order: 7,
    phase: 'Build & Validate',
    title: 'Verification, Stress & Field Testing',
    short_label: 'Field Test',
    description:
      'Endurance runs, fault injection, thermal/environmental testing, and iteration on edge cases.',
    status: 'upcoming',
    disciplines: ['robotics', 'control_systems', 'aerospace', 'chemical'],
    deliverables: [
      { id: 'd13', title: '72-hour reliability & safety test passed', done: false },
      { id: 'd14', title: 'Design freeze after field bug fixes', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-8',
    stage_order: 8,
    phase: 'Manufacture & Launch',
    title: 'DFM, Tooling & Supplier Lock',
    short_label: 'DFM & Tooling',
    description:
      'Design for Manufacturing & Assembly (DFMA), tolerance stack-up, molds/jigs, and supplier quotes.',
    status: 'upcoming',
    disciplines: ['mechanical', 'chemical', 'robotics'],
    deliverables: [
      { id: 'd15', title: 'DFM/DFA review & tolerance drawings signed', done: false },
      { id: 'd16', title: 'Production tooling & vendor contracts ready', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-9',
    stage_order: 9,
    phase: 'Manufacture & Launch',
    title: 'Pilot Manufacturing & QA Assembly',
    short_label: 'Manufacturing',
    description:
      'Pilot batch fabrication, assembly SOPs, incoming QC, calibration rigs, and burn-in testing.',
    status: 'upcoming',
    disciplines: ['mechanical', 'robotics', 'control_systems'],
    deliverables: [
      { id: 'd17', title: 'Pilot production batch assembled', done: false },
      { id: 'd18', title: 'Automated QA calibration & pass/fail sign-off', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'seed-10',
    stage_order: 10,
    phase: 'Manufacture & Launch',
    title: 'Certification, Packaging & Deployment',
    short_label: 'Launch',
    description:
      'Compliance/safety sign-off, user documentation, packaging, and final product rollout.',
    status: 'upcoming',
    disciplines: ['robotics', 'ai', 'mechanical', 'aerospace', 'chemical', 'control_systems'],
    deliverables: [
      { id: 'd19', title: 'Safety & compliance documentation complete', done: false },
      { id: 'd20', title: 'Product packaged, shipped & deployed', done: false },
    ],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
];

function normalizeStage(raw: Partial<RoadmapStage> & { id: string; title: string }): RoadmapStage {
  return {
    id: raw.id,
    stage_order: raw.stage_order ?? 1,
    phase: raw.phase ?? 'Discovery & Design',
    title: raw.title,
    short_label: raw.short_label ?? raw.title.slice(0, 14),
    description: raw.description ?? '',
    status: raw.status ?? 'upcoming',
    disciplines: Array.isArray(raw.disciplines) ? raw.disciplines : [],
    deliverables: Array.isArray(raw.deliverables) ? raw.deliverables : [],
    notes: raw.notes ?? '',
    target_date: raw.target_date ?? null,
    updated_by: raw.updated_by ?? null,
    created_at: raw.created_at ?? '',
    updated_at: raw.updated_at ?? '',
  };
}

interface NodePos {
  x: number;
  y: number;
  row: number;
}

/**
 * Computes serpentine "connect-the-dots" coordinates (5 nodes per row,
 * alternating left-to-right and right-to-left for a clean visual flow).
 */
function computeNodePositions(count: number): { positions: NodePos[]; svgHeight: number } {
  const perRow = 5;
  const colXs = [110, 335, 560, 785, 1010];
  const rowStartY = 125;
  const rowGapY = 195;

  const positions: NodePos[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const colInRow = i % perRow;
    const isReversed = row % 2 === 1;
    const x = isReversed ? colXs[perRow - 1 - colInRow] : colXs[colInRow];
    const y = rowStartY + row * rowGapY;
    positions.push({ x, y, row });
  }

  const rows = Math.max(1, Math.ceil(count / perRow));
  return {
    positions,
    svgHeight: rowStartY + (rows - 1) * rowGapY + 115,
  };
}

function buildConnectorPath(a: NodePos, b: NodePos): string {
  if (a.row === b.row) {
    // Gentle wave along the same row
    const midX = (a.x + b.x) / 2;
    const arcOffset = a.row % 2 === 0 ? -18 : 18;
    return `M ${a.x} ${a.y} Q ${midX} ${a.y + arcOffset} ${b.x} ${b.y}`;
  }
  // Smooth U-turn curve between rows
  const turnSide = a.x > 560 ? 85 : -85;
  return `M ${a.x} ${a.y} C ${a.x + turnSide} ${a.y}, ${b.x + turnSide} ${b.y}, ${b.x} ${b.y}`;
}

export function RoadmapPage({ currentUser, initialStages }: RoadmapPageProps) {
  const [stages, setStages] = useState<RoadmapStage[]>(() =>
    (initialStages ?? DEFAULT_ROADMAP_STAGES).map((s) => normalizeStage(s))
  );
  const [selectedId, setSelectedId] = useState<string>(
    (initialStages ?? DEFAULT_ROADMAP_STAGES)[1]?.id ??
      (initialStages ?? DEFAULT_ROADMAP_STAGES)[0]?.id ??
      ''
  );
  const [loading, setLoading] = useState(!initialStages);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Deliverable & notes inputs for selected stage
  const [newDeliverable, setNewDeliverable] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [dateDraft, setDateDraft] = useState('');

  // Add custom stage form
  const [showAddStage, setShowAddStage] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customShort, setCustomShort] = useState('');
  const [customPhase, setCustomPhase] = useState('Manufacture & Launch');
  const [customDesc, setCustomDesc] = useState('');

  const loadStages = useCallback(async () => {
    if (initialStages) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('roadmap_stages')
      .select('*')
      .order('stage_order', { ascending: true });

    if (err) {
      if (err.code === '42P01' || err.message.includes('roadmap_stages')) {
        setMigrationMissing(true);
      } else {
        setError(err.message);
      }
      setLoading(false);
      return;
    }

    if (data && data.length > 0) {
      const normalized = (data as RoadmapStage[]).map((s) => normalizeStage(s));
      setStages(normalized);
      const active =
        normalized.find((s) => s.status === 'in_progress') ??
        normalized.find((s) => s.status === 'upcoming') ??
        normalized[0];
      if (active) setSelectedId(active.id);
    }
    setLoading(false);
  }, [initialStages]);

  useEffect(() => {
    void loadStages();
  }, [loadStages]);

  const selectedStage = useMemo(
    () => stages.find((s) => s.id === selectedId) ?? stages[0] ?? null,
    [stages, selectedId]
  );

  useEffect(() => {
    if (selectedStage) {
      setNotesDraft(selectedStage.notes);
      setDateDraft(selectedStage.target_date ?? '');
    }
  }, [selectedStage]);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const persistStagePatch = async (
    stageId: string,
    patch: Database['public']['Tables']['roadmap_stages']['Update']
  ) => {
    setStages((prev) =>
      prev.map((s) => (s.id === stageId ? { ...s, ...patch } : s))
    );
    if (initialStages || migrationMissing || stageId.startsWith('seed-')) return;

    const { error: updErr } = await supabase
      .from('roadmap_stages')
      .update({
        ...patch,
        updated_by: currentUser.id,
      })
      .eq('id', stageId);

    if (updErr) setError(updErr.message);
  };

  const handleStatusChange = async (stage: RoadmapStage, nextStatus: RoadmapStageStatus) => {
    await persistStagePatch(stage.id, { status: nextStatus });

    // If marking completed, automatically promote the next upcoming dot to in_progress
    if (nextStatus === 'completed') {
      const idx = stages.findIndex((s) => s.id === stage.id);
      const next = stages[idx + 1];
      if (next && next.status === 'upcoming') {
        await persistStagePatch(next.id, { status: 'in_progress' });
        setSelectedId(next.id);
        showTempNotice(`Connected dot "${stage.short_label}" → "${next.short_label}"!`);
        return;
      }
      showTempNotice(`Completed stage "${stage.short_label}"!`);
    }
  };

  const handleToggleDeliverable = async (stage: RoadmapStage, delivId: string) => {
    const nextDeliverables: RoadmapDeliverable[] = stage.deliverables.map((d) =>
      d.id === delivId ? { ...d, done: !d.done } : d
    );
    await persistStagePatch(stage.id, { deliverables: nextDeliverables });
  };

  const handleAddDeliverable = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStage || !newDeliverable.trim()) return;
    const nextDeliverables: RoadmapDeliverable[] = [
      ...selectedStage.deliverables,
      { id: `deliv-${Date.now()}`, title: newDeliverable.trim(), done: false },
    ];
    setNewDeliverable('');
    await persistStagePatch(selectedStage.id, { deliverables: nextDeliverables });
  };

  const handleRemoveDeliverable = async (stage: RoadmapStage, delivId: string) => {
    const nextDeliverables = stage.deliverables.filter((d) => d.id !== delivId);
    await persistStagePatch(stage.id, { deliverables: nextDeliverables });
  };

  const handleSaveNotesAndDate = async () => {
    if (!selectedStage) return;
    await persistStagePatch(selectedStage.id, {
      notes: notesDraft.trim(),
      target_date: dateDraft || null,
    });
    showTempNotice(`Saved notes for "${selectedStage.short_label}".`);
  };

  const handleAddCustomStage = async (e: FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const nextOrder =
      stages.reduce((max, s) => Math.max(max, s.stage_order), 0) + 1;

    if (initialStages || migrationMissing) {
      const created: RoadmapStage = {
        id: `seed-${Date.now()}`,
        stage_order: nextOrder,
        phase: customPhase,
        title: customTitle.trim(),
        short_label: customShort.trim() || customTitle.trim().slice(0, 14),
        description: customDesc.trim(),
        status: 'upcoming',
        disciplines: [currentUser.discipline],
        deliverables: [],
        notes: '',
        target_date: null,
        updated_by: currentUser.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setStages((prev) => [...prev, created]);
      setSelectedId(created.id);
      setCustomTitle('');
      setCustomShort('');
      setCustomDesc('');
      setShowAddStage(false);
      return;
    }

    const { data, error: insErr } = await supabase
      .from('roadmap_stages')
      .insert({
        stage_order: nextOrder,
        phase: customPhase,
        title: customTitle.trim(),
        short_label: customShort.trim() || customTitle.trim().slice(0, 14),
        description: customDesc.trim(),
        status: 'upcoming',
        disciplines: [currentUser.discipline],
        deliverables: [],
        updated_by: currentUser.id,
      })
      .select('*')
      .single();

    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      const created = normalizeStage(data as RoadmapStage);
      setStages((prev) => [...prev, created]);
      setSelectedId(created.id);
      setCustomTitle('');
      setCustomShort('');
      setCustomDesc('');
      setShowAddStage(false);
      showTempNotice(`Added stage "${created.short_label}" to roadmap.`);
    }
  };

  const completedCount = useMemo(
    () => stages.filter((s) => s.status === 'completed').length,
    [stages]
  );
  const progressPct =
    stages.length > 0 ? Math.round((completedCount / stages.length) * 100) : 0;

  const { positions, svgHeight } = useMemo(
    () => computeNodePositions(stages.length),
    [stages.length]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            Concept → Engineering → Manufacturing → Launch
          </div>
          <h1 className="mt-1 flex items-center gap-2.5 text-2xl font-bold text-slate-100">
            <Rocket className="h-6 w-6 text-cyan-400" />
            Product &amp; Manufacturing Roadmap
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Interactive mission trajectory from initial project thinking to full product
            manufacturing. Click any dot to inspect deliverables and connect completed stages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                Dots Connected
              </div>
              <div className="font-mono text-lg font-bold text-slate-100">
                {completedCount}/{stages.length}{' '}
                <span className="text-xs font-normal text-emerald-300">({progressPct}%)</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddStage((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Add Stage
          </button>
        </div>
      </div>

      {migrationMissing && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          Showing interactive default roadmap locally. Run{' '}
          <code className="text-cyan-300">supabase/migrations/009_roadmap_stages.sql</code> in
          Supabase SQL Editor to sync roadmap progress across all teammates.
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss roadmap error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Optional Add Custom Stage Form */}
      {showAddStage && (
        <form
          onSubmit={handleAddCustomStage}
          className="mc-panel-elevated grid gap-3 rounded-2xl border border-cyan-500/30 p-4 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Stage full title (e.g. Regulatory EMC Testing) *"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 sm:col-span-5"
          />
          <input
            type="text"
            value={customShort}
            onChange={(e) => setCustomShort(e.target.value)}
            placeholder="Short dot label (e.g. EMC Test)"
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 sm:col-span-3"
          />
          <select
            value={customPhase}
            onChange={(e) => setCustomPhase(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 sm:col-span-4"
          >
            <option value="Discovery & Design">Discovery &amp; Design</option>
            <option value="Build & Validate">Build &amp; Validate</option>
            <option value="Manufacture & Launch">Manufacture &amp; Launch</option>
          </select>
          <input
            type="text"
            value={customDesc}
            onChange={(e) => setCustomDesc(e.target.value)}
            placeholder="Description of what happens in this stage..."
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 sm:col-span-9"
          />
          <div className="flex justify-end gap-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => setShowAddStage(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Add Dot
            </button>
          </div>
        </form>
      )}

      {/* ====================================================================
          INTERACTIVE CONNECT-THE-DOTS SVG ROADMAP VISUALIZATION
         ==================================================================== */}
      <section className="mc-panel-elevated relative overflow-hidden rounded-2xl border border-cyan-500/25 p-4 sm:p-5">
        {/* Legend */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              Completed (Connected)
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400 shadow-[0_0_8px_#fbbf24]" />
              In Progress
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <span className="h-2.5 w-2.5 rounded-full border border-slate-500 bg-slate-800" />
              Upcoming
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            CLICK ANY NODE TO INSPECT OR COMPLETE
          </span>
        </div>

        {loading ? (
          <div className="py-20 text-center font-mono text-xs text-slate-500">
            RENDERING ROADMAP TRAJECTORY...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 1120 ${svgHeight}`}
              role="img"
              aria-label="Product and manufacturing connect-the-dots roadmap"
              className="w-full min-w-[760px] select-none"
            >
              <defs>
                <linearGradient id="connectedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="50%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
                <linearGradient id="activeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#fbbf24" />
                </linearGradient>
                <filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <pattern id="roadmapGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path
                    d="M 32 0 L 0 0 0 32"
                    fill="none"
                    stroke="rgba(56, 189, 248, 0.06)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              {/* Blueprint Grid Backdrop */}
              <rect
                x="0"
                y="0"
                width="1120"
                height={svgHeight}
                rx="16"
                fill="#070B12"
              />
              <rect
                x="0"
                y="0"
                width="1120"
                height={svgHeight}
                rx="16"
                fill="url(#roadmapGrid)"
              />

              {/* Phase Header Labels */}
              <text
                x="44"
                y="36"
                fill="#38bdf8"
                fontSize="11"
                fontFamily="monospace"
                letterSpacing="2"
                opacity="0.85"
              >
                PHASE I · THINKING, RESEARCH, CAD &amp; SIMULATION
              </text>
              {stages.length > 5 && (
                <text
                  x="44"
                  y="236"
                  fill="#34d399"
                  fontSize="11"
                  fontFamily="monospace"
                  letterSpacing="2"
                  opacity="0.85"
                >
                  PHASE II &amp; III · PROTOTYPE → INTEGRATION → FIELD TEST → DFM → MANUFACTURING → LAUNCH
                </text>
              )}

              {/* Connector Lines Between Consecutive Dots */}
              {stages.map((stage, idx) => {
                if (idx >= stages.length - 1) return null;
                const nextStage = stages[idx + 1];
                const posA = positions[idx];
                const posB = positions[idx + 1];
                const d = buildConnectorPath(posA, posB);

                const isConnected =
                  stage.status === 'completed' && nextStage.status === 'completed';
                const isConnectingActive =
                  stage.status === 'completed' && nextStage.status === 'in_progress';

                return (
                  <g key={`edge-${stage.id}-${nextStage.id}`}>
                    {/* Base subtle track */}
                    <path
                      d={d}
                      fill="none"
                      stroke="rgba(148, 163, 184, 0.22)"
                      strokeWidth="3"
                      strokeDasharray={isConnected || isConnectingActive ? undefined : '7 7'}
                    />
                    {/* Glowing connected line when completed */}
                    {(isConnected || isConnectingActive) && (
                      <>
                        <path
                          d={d}
                          fill="none"
                          stroke={isConnected ? 'url(#connectedGrad)' : 'url(#activeGrad)'}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          filter="url(#neonGlow)"
                        />
                        {/* Traveling energy pulse dot */}
                        <circle
                          r="4"
                          fill={isConnected ? '#a7f3d0' : '#fde68a'}
                          filter="url(#neonGlow)"
                        >
                          <animateMotion dur="2.6s" repeatCount="indefinite" path={d} />
                        </circle>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Interactive Stage Dots */}
              {stages.map((stage, idx) => {
                const pos = positions[idx];
                const isSelected = selectedStage?.id === stage.id;
                const isCompleted = stage.status === 'completed';
                const isInProgress = stage.status === 'in_progress';
                const doneDelivs = stage.deliverables.filter((d) => d.done).length;
                const totalDelivs = stage.deliverables.length;

                const ringColor = isCompleted
                  ? '#34d399'
                  : isInProgress
                    ? '#fbbf24'
                    : '#475569';
                const coreFill = isCompleted
                  ? '#065f46'
                  : isInProgress
                    ? '#451a03'
                    : '#0f172a';

                return (
                  <g
                    key={stage.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelectedId(stage.id)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Stage ${stage.stage_order}: ${stage.title} (${stage.status})`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(stage.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Selection outer halo */}
                    {isSelected && (
                      <circle
                        r="34"
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                        opacity="0.9"
                      />
                    )}

                    {/* Pulsing halo for In Progress stage */}
                    {isInProgress && (
                      <circle r="28" fill="none" stroke="#fbbf24" strokeWidth="2" opacity="0.5">
                        <animate
                          attributeName="r"
                          values="24;34;24"
                          dur="2s"
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="opacity"
                          values="0.6;0.1;0.6"
                          dur="2s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    {/* Main Node Dot */}
                    <circle
                      r="22"
                      fill={coreFill}
                      stroke={ringColor}
                      strokeWidth="3"
                      filter={isCompleted || isInProgress ? 'url(#neonGlow)' : undefined}
                    />

                    {/* Stage number or checkmark inside dot */}
                    {isCompleted ? (
                      <path
                        d="M -7 0 L -2 5 L 8 -6"
                        fill="none"
                        stroke="#6ee7b7"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <text
                        textAnchor="middle"
                        dy="0.35em"
                        fill={isInProgress ? '#fde68a' : '#cbd5e1'}
                        fontSize="13"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {String(stage.stage_order).padStart(2, '0')}
                      </text>
                    )}

                    {/* Short Stage Label below dot */}
                    <text
                      y="42"
                      textAnchor="middle"
                      fill={isSelected ? '#67e8f9' : '#f1f5f9'}
                      fontSize="12"
                      fontWeight="600"
                    >
                      {stage.short_label}
                    </text>

                    {/* Deliverable sub-counter */}
                    <text
                      y="58"
                      textAnchor="middle"
                      fill={isCompleted ? '#34d399' : isInProgress ? '#fbbf24' : '#64748b'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {isCompleted
                        ? 'CONNECTED'
                        : totalDelivs > 0
                          ? `${doneDelivs}/${totalDelivs} DONE`
                          : stage.status.toUpperCase()}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* ====================================================================
          SELECTED STAGE BLUEPRINT INSPECTOR
         ==================================================================== */}
      {selectedStage && (
        <section className="mc-panel rounded-2xl border border-slate-800 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                <span>STAGE {String(selectedStage.stage_order).padStart(2, '0')}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">{selectedStage.phase}</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-slate-100">{selectedStage.title}</h2>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300">
                {selectedStage.description}
              </p>

              {/* Involved Disciplines */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {selectedStage.disciplines.map((dId) => {
                  const dm = getDisciplineMeta(dId);
                  return (
                    <Link
                      key={dId}
                      to={`/disciplines/${dId}`}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] transition hover:opacity-90 ${dm.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${dm.dotClass}`} />
                      {dm.label}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Stage Status Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'upcoming', label: 'Upcoming', icon: Clock },
                  { id: 'in_progress', label: 'In Progress', icon: Sparkles },
                  { id: 'completed', label: 'Completed', icon: CheckCircle2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = selectedStage.status === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void handleStatusChange(selectedStage, id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? id === 'completed'
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                          : id === 'in_progress'
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                            : 'border-slate-500 bg-slate-800 text-slate-100'
                        : 'border-slate-800 bg-[#070B12] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}

              {selectedStage.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => void handleStatusChange(selectedStage, 'completed')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Complete &amp; Connect Next
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-5 lg:grid-cols-12">
            {/* Deliverables Checklist */}
            <div className="space-y-3 lg:col-span-7">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
                Stage Deliverables ({selectedStage.deliverables.filter((d) => d.done).length}/
                {selectedStage.deliverables.length})
              </div>

              {selectedStage.deliverables.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No deliverables yet. Add key engineering or manufacturing sign-off items below.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedStage.deliverables.map((deliv) => (
                    <li
                      key={deliv.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#070B12] px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => void handleToggleDeliverable(selectedStage, deliv.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        {deliv.done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-slate-600" />
                        )}
                        <span
                          className={
                            deliv.done ? 'text-slate-500 line-through' : 'text-slate-100'
                          }
                        >
                          {deliv.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveDeliverable(selectedStage, deliv.id)}
                        aria-label={`Remove deliverable ${deliv.title}`}
                        className="rounded p-1 text-slate-500 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleAddDeliverable} className="flex gap-2">
                <input
                  type="text"
                  value={newDeliverable}
                  onChange={(e) => setNewDeliverable(e.target.value)}
                  placeholder="Add deliverable (e.g. Sign off CNC tolerance drawing)..."
                  className="flex-1 rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>
            </div>

            {/* Stage Target Date & Sign-off Notes */}
            <div className="space-y-3 lg:col-span-5">
              <div>
                <label className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-300">
                  <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                  Target Milestone Date
                </label>
                <input
                  type="date"
                  value={dateDraft}
                  onChange={(e) => setDateDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-slate-300">
                  Stage Notes / Manufacturing Sign-Off
                </label>
                <textarea
                  rows={4}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Log key decisions, vendor quotes, test results, or blockers for this stage..."
                  className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleSaveNotesAndDate()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Save className="h-3.5 w-3.5" />
                Save Stage Details
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
