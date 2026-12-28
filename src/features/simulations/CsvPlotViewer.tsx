import { useMemo, useState } from 'react';

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, number>[];
}

export function parseCsvNumeric(csvText: string): ParsedCsv {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return { headers: [], rows: [] };

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows: Record<string, number>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const row: Record<string, number> = {};
    let hasNum = false;
    headers.forEach((h, idx) => {
      const n = Number(parts[idx]);
      if (Number.isFinite(n)) {
        row[h] = n;
        hasNum = true;
      }
    });
    if (hasNum) rows.push(row);
  }

  const numericHeaders = headers.filter((h) => rows.some((r) => typeof r[h] === 'number'));
  return { headers: numericHeaders, rows };
}

interface CsvPlotViewerProps {
  title: string;
  csvText: string;
}

export function CsvPlotViewer({ title, csvText }: CsvPlotViewerProps) {
  const parsed = useMemo(() => parseCsvNumeric(csvText), [csvText]);
  const [xCol, setXCol] = useState<string>(() => parsed.headers[0] ?? '');
  const [yCol, setYCol] = useState<string>(() => parsed.headers[1] ?? parsed.headers[0] ?? '');

  const activeX = parsed.headers.includes(xCol) ? xCol : (parsed.headers[0] ?? '');
  const activeY = parsed.headers.includes(yCol)
    ? yCol
    : (parsed.headers[1] ?? parsed.headers[0] ?? '');

  const points = useMemo(() => {
    if (!activeX || !activeY) return [];
    return parsed.rows
      .filter((r) => typeof r[activeX] === 'number' && typeof r[activeY] === 'number')
      .map((r) => ({ x: r[activeX], y: r[activeY] }));
  }, [parsed.rows, activeX, activeY]);

  if (parsed.headers.length === 0 || points.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#080D16] p-4 text-xs text-slate-400">
        No numeric columns found in <span className="font-mono text-slate-200">{title}</span>.
      </div>
    );
  }

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;

  const width = 560;
  const height = 210;
  const pad = { top: 16, right: 20, bottom: 28, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const scaleX = (x: number) =>
    maxX === minX ? pad.left + plotW / 2 : pad.left + ((x - minX) / (maxX - minX)) * plotW;
  const scaleY = (y: number) =>
    maxY === minY ? pad.top + plotH / 2 : pad.top + plotH - ((y - minY) / (maxY - minY)) * plotH;

  const polyline = points.map((p) => `${scaleX(p.x).toFixed(1)},${scaleY(p.y).toFixed(1)}`).join(' ');

  return (
    <div className="rounded-xl border border-slate-800 bg-[#080D16] p-3.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-xs font-medium text-cyan-300">{title}</div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1 text-slate-400">
            X:
            <select
              aria-label="X axis column"
              value={activeX}
              onChange={(e) => setXCol(e.target.value)}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[11px] text-slate-200"
            >
              {parsed.headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1 text-slate-400">
            Y:
            <select
              aria-label="Y axis column"
              value={activeY}
              onChange={(e) => setYCol(e.target.value)}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[11px] text-slate-200"
            >
              {parsed.headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Line chart of ${activeY} vs ${activeX}`}
      >
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = pad.top + t * plotH;
          const val = maxY - t * (maxY - minY);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 6}
                y={y + 3}
                textAnchor="end"
                fill="#64748b"
                fontSize="9"
                fontFamily="monospace"
              >
                {val.toPrecision(3)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={height - pad.bottom}
          y2={height - pad.bottom}
          stroke="rgba(148,163,184,0.3)"
        />
        <line
          x1={pad.left}
          x2={pad.left}
          y1={pad.top}
          y2={height - pad.bottom}
          stroke="rgba(148,163,184,0.3)"
        />

        {/* Line */}
        <polyline
          fill="none"
          stroke="#22d3ee"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />

        {/* X axis range labels */}
        <text
          x={pad.left}
          y={height - 8}
          textAnchor="start"
          fill="#64748b"
          fontSize="9"
          fontFamily="monospace"
        >
          {minX.toPrecision(3)}
        </text>
        <text
          x={pad.left + plotW / 2}
          y={height - 8}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="10"
          fontFamily="monospace"
        >
          {activeX}
        </text>
        <text
          x={width - pad.right}
          y={height - 8}
          textAnchor="end"
          fill="#64748b"
          fontSize="9"
          fontFamily="monospace"
        >
          {maxX.toPrecision(3)}
        </text>
      </svg>

      <div className="mt-2 flex flex-wrap gap-4 border-t border-slate-800/80 pt-2 font-mono text-[11px] text-slate-400">
        <span>n = {points.length}</span>
        <span>min = {minY.toPrecision(4)}</span>
        <span>max = {maxY.toPrecision(4)}</span>
        <span>mean = {meanY.toPrecision(4)}</span>
      </div>
    </div>
  );
}
