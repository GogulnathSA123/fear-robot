import { useMemo } from 'react';
import { Cpu, Sparkles, Zap } from 'lucide-react';
import { DISCIPLINES, TEAM_CONFIG } from '../../lib/constants';
import type { Profile } from '../../lib/database.types';

interface TeamTelemetryVizProps {
  activeMembers: Profile[];
  selectedDiscipline: string;
  onSelectDiscipline: (disciplineId: string) => void;
}

const DISCIPLINE_COLORS: Record<string, string> = {
  chemical: '#34d399',
  mechanical: '#fbbf24',
  aerospace: '#38bdf8',
  robotics: '#22d3ee',
  ai: '#a78bfa',
  control_systems: '#fb7185',
};

export function TeamTelemetryViz({
  activeMembers,
  selectedDiscipline,
  onSelectDiscipline,
}: TeamTelemetryVizProps) {
  const stats = useMemo(() => {
    const counts = DISCIPLINES.map((d) => ({
      ...d,
      count: activeMembers.filter((m) => m.discipline === d.id).length,
      color: DISCIPLINE_COLORS[d.id] ?? '#22d3ee',
    }));
    const maxCount = Math.max(2, ...counts.map((c) => c.count));
    const uniqueSkills = new Set(activeMembers.flatMap((m) => m.skills ?? [])).size;
    const coveredDisciplines = counts.filter((c) => c.count > 0).length;
    const readinessPct = Math.min(
      100,
      Math.round((activeMembers.length / TEAM_CONFIG.targetSize) * 100)
    );
    return { counts, maxCount, uniqueSkills, coveredDisciplines, readinessPct };
  }, [activeMembers]);

  // Circular gauge math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - stats.readinessPct / 100);

  // 6-axis radar chart math
  const cx = 130;
  const cy = 112;
  const maxR = 72;
  const radarPoints = stats.counts.map((d, idx) => {
    const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
    const ratio = d.count === 0 ? 0.16 : 0.28 + 0.72 * (d.count / stats.maxCount);
    const x = cx + Math.cos(angle) * maxR * ratio;
    const y = cy + Math.sin(angle) * maxR * ratio;
    const lx = cx + Math.cos(angle) * (maxR + 22);
    const ly = cy + Math.sin(angle) * (maxR + 18);
    return { ...d, x, y, lx, ly, angle };
  });

  const polygonStr = radarPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <section
      aria-label="Team Telemetry Visualization"
      className="mc-panel-elevated relative overflow-hidden rounded-2xl p-5"
    >
      {/* Subtle HUD corner brackets */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t-2 border-l-2 border-cyan-400/50" />
      <div className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t-2 border-r-2 border-violet-400/50" />
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b-2 border-l-2 border-cyan-400/35" />
      <div className="pointer-events-none absolute right-2.5 bottom-2.5 h-3 w-3 border-r-2 border-b-2 border-violet-400/35" />

      <div className="grid items-center gap-6 lg:grid-cols-12">
        {/* Left: Crew Readiness Gauge */}
        <div className="flex items-center gap-5 lg:col-span-4">
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
              <defs>
                <linearGradient id="mc-gauge-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#a78bfa" />
                </linearGradient>
              </defs>
              <circle
                cx="55"
                cy="55"
                r={radius}
                stroke="rgba(148,163,184,0.14)"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="55"
                cy="55"
                r={radius}
                stroke="url(#mc-gauge-grad)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                fill="none"
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-xl font-bold text-slate-50">
                {activeMembers.length}/{TEAM_CONFIG.targetSize}
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-cyan-300">
                CREW
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] text-cyan-300">
              <Zap className="h-3 w-3" />
              MISSION READINESS {stats.readinessPct}%
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-lg border border-slate-800/90 bg-[#070B12]/70 px-2.5 py-1.5">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <Cpu className="h-3 w-3 text-cyan-400" />
                  Subsystems
                </div>
                <div className="font-mono text-sm font-semibold text-slate-100">
                  {stats.coveredDisciplines}/{DISCIPLINES.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800/90 bg-[#070B12]/70 px-2.5 py-1.5">
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <Sparkles className="h-3 w-3 text-violet-400" />
                  Skills
                </div>
                <div className="font-mono text-sm font-semibold text-slate-100">
                  {stats.uniqueSkills}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Center: 6-Axis Discipline Radar Chart */}
        <div className="flex flex-col items-center justify-center lg:col-span-4">
          <svg
            viewBox="0 0 260 224"
            className="h-48 w-full max-w-[260px]"
            role="img"
            aria-label="6-discipline radar visualization"
          >
            <defs>
              <linearGradient id="mc-radar-fill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="rgba(34,211,238,0.36)" />
                <stop offset="100%" stopColor="rgba(167,139,250,0.32)" />
              </linearGradient>
            </defs>

            {/* Concentric hexagon rings */}
            {[0.33, 0.66, 1].map((scale) => {
              const pts = DISCIPLINES.map((_, idx) => {
                const a = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
                return `${(cx + Math.cos(a) * maxR * scale).toFixed(1)},${(cy + Math.sin(a) * maxR * scale).toFixed(1)}`;
              }).join(' ');
              return (
                <polygon
                  key={scale}
                  points={pts}
                  fill="none"
                  stroke="rgba(148,163,184,0.16)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Axis spokes */}
            {radarPoints.map((p) => (
              <line
                key={`axis-${p.id}`}
                x1={cx}
                y1={cy}
                x2={cx + Math.cos(p.angle) * maxR}
                y2={cy + Math.sin(p.angle) * maxR}
                stroke="rgba(148,163,184,0.14)"
                strokeWidth="1"
              />
            ))}

            {/* Active team coverage polygon */}
            <polygon
              points={polygonStr}
              fill="url(#mc-radar-fill)"
              stroke="#22d3ee"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* Clickable vertex nodes & labels */}
            {radarPoints.map((p) => {
              const isSelected = selectedDiscipline === p.id;
              return (
                <g
                  key={p.id}
                  onClick={() => onSelectDiscipline(isSelected ? 'all' : p.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isSelected ? 5.5 : 4}
                    fill={p.color}
                    stroke="#070B12"
                    strokeWidth="1.5"
                  />
                  <text
                    x={p.lx}
                    y={p.ly + 3}
                    textAnchor="middle"
                    fill={isSelected ? '#67e8f9' : '#94a3b8'}
                    fontSize="9.5"
                    fontFamily="monospace"
                    fontWeight={isSelected ? '700' : '500'}
                  >
                    {p.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Subsystem Distribution Bars */}
        <div className="space-y-2 lg:col-span-4">
          <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
            Discipline Telemetry
          </div>
          {stats.counts.map((d) => {
            const pct = Math.round((d.count / stats.maxCount) * 100);
            const active = selectedDiscipline === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDiscipline(active ? 'all' : d.id)}
                className={`block w-full rounded-lg px-2 py-1 text-left transition ${
                  active ? 'bg-cyan-500/10 ring-1 ring-cyan-500/35' : 'hover:bg-slate-800/50'
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 text-slate-200">
                    <span className={`h-1.5 w-1.5 rounded-full ${d.dotClass}`} />
                    {d.label}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{d.count}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${d.count > 0 ? Math.max(12, pct) : 0}%`,
                      background: `linear-gradient(90deg, ${d.color}, #22d3ee)`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
