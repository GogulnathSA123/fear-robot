import { Wrench } from 'lucide-react';

interface PhasePlaceholderPageProps {
  title: string;
  phase: string;
  description: string;
}

export function PhasePlaceholderPage({
  title,
  phase,
  description,
}: PhasePlaceholderPageProps) {
  return (
    <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
        <Wrench className="h-6 w-6" />
      </div>
      <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
        {phase}
      </span>
      <h1 className="mt-3 text-xl font-bold text-slate-100">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
    </div>
  );
}
