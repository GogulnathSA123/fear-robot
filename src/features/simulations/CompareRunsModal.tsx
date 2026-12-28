import { GitCommit, X } from 'lucide-react';
import { getDisciplineMeta } from '../../lib/constants';
import type { SimulationRun } from '../../lib/database.types';

interface CompareRunsModalProps {
  runs: SimulationRun[];
  onClose: () => void;
}

function formatDelta(base: string | number | undefined, current: string | number | undefined): string | null {
  const b = Number(base);
  const c = Number(current);
  if (!Number.isFinite(b) || !Number.isFinite(c) || base === undefined || current === undefined) {
    return null;
  }
  const diff = c - b;
  if (diff === 0) return '0';
  const sign = diff > 0 ? '+' : '';
  return `${sign}${Number(diff.toPrecision(4))}`;
}

export function CompareRunsModal({ runs, onClose }: CompareRunsModalProps) {
  if (runs.length < 2) return null;

  const paramKeys = Array.from(
    new Set(runs.flatMap((r) => Object.keys(r.parameters ?? {})))
  ).sort();
  const metricKeys = Array.from(
    new Set(runs.flatMap((r) => Object.keys(r.metrics ?? {})))
  ).sort();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Compare Simulation Runs"
      onClick={onClose}
    >
      <div
        className="mc-panel-elevated flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-mono text-sm font-semibold uppercase tracking-wider text-cyan-300">
              Side-by-Side Run Comparison ({runs.length} runs)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Highlighted rows indicate parameters or metrics that differ across selected runs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-auto p-5">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800">
                <th className="w-44 py-2.5 pr-4 font-mono text-[11px] uppercase tracking-wider text-slate-500">
                  Field
                </th>
                {runs.map((run, idx) => {
                  const disc = getDisciplineMeta(run.discipline);
                  return (
                    <th key={run.id} className="min-w-[180px] px-3 py-2.5 align-top">
                      <div className="text-sm font-semibold text-slate-100">{run.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                        >
                          {disc.shortLabel}
                        </span>
                        {idx === 0 && (
                          <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                            BASELINE
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              <tr>
                <td className="py-2.5 pr-4 font-mono text-slate-400">Solver</td>
                {runs.map((r) => (
                  <td key={r.id} className="px-3 py-2.5 text-slate-200">
                    {r.solver || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-mono text-slate-400">Status</td>
                {runs.map((r) => (
                  <td key={r.id} className="px-3 py-2.5 font-mono uppercase text-slate-200">
                    {r.status}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-mono text-slate-400">Git Commit</td>
                {runs.map((r) => (
                  <td key={r.id} className="px-3 py-2.5 font-mono text-cyan-300">
                    {r.git_commit ? (
                      <span className="inline-flex items-center gap-1">
                        <GitCommit className="h-3 w-3" />
                        {r.git_commit.slice(0, 10)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                ))}
              </tr>

              {paramKeys.length > 0 && (
                <tr className="bg-slate-900/50">
                  <td
                    colSpan={runs.length + 1}
                    className="py-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-slate-400"
                  >
                    Parameters
                  </td>
                </tr>
              )}
              {paramKeys.map((key) => {
                const values = runs.map((r) => r.parameters?.[key]);
                const differs = new Set(values.map((v) => String(v ?? ''))).size > 1;
                return (
                  <tr key={`param-${key}`} className={differs ? 'bg-amber-500/5' : ''}>
                    <td className="py-2 pr-4 font-mono text-slate-300">
                      {key}
                      {differs && (
                        <span className="ml-1.5 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] text-amber-300">
                          DIFF
                        </span>
                      )}
                    </td>
                    {runs.map((r) => (
                      <td key={r.id} className="px-3 py-2 font-mono text-slate-200">
                        {r.parameters?.[key] !== undefined ? String(r.parameters[key]) : '—'}
                      </td>
                    ))}
                  </tr>
                );
              })}

              {metricKeys.length > 0 && (
                <tr className="bg-slate-900/50">
                  <td
                    colSpan={runs.length + 1}
                    className="py-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-cyan-400"
                  >
                    Metrics (Δ vs Baseline)
                  </td>
                </tr>
              )}
              {metricKeys.map((key) => {
                const baseVal = runs[0].metrics?.[key];
                const differs =
                  new Set(runs.map((r) => String(r.metrics?.[key] ?? ''))).size > 1;
                return (
                  <tr key={`metric-${key}`} className={differs ? 'bg-cyan-500/5' : ''}>
                    <td className="py-2 pr-4 font-mono text-slate-200">{key}</td>
                    {runs.map((r, idx) => {
                      const val = r.metrics?.[key];
                      const delta = idx > 0 ? formatDelta(baseVal, val) : null;
                      return (
                        <td key={r.id} className="px-3 py-2 font-mono text-slate-100">
                          <span>{val !== undefined ? String(val) : '—'}</span>
                          {delta !== null && (
                            <span
                              className={`ml-2 rounded px-1.5 py-0.5 text-[10px] ${
                                delta.startsWith('+')
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : delta.startsWith('-')
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {delta}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
