export function MissionControlBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Ambient drifting telemetry glows */}
      <div className="mc-orb-cyan absolute -top-32 -left-24 h-[460px] w-[460px] rounded-full bg-cyan-500/15 blur-[120px]" />
      <div className="mc-orb-violet absolute top-[18%] -right-28 h-[520px] w-[520px] rounded-full bg-violet-500/14 blur-[130px]" />
      <div className="mc-orb-emerald absolute -bottom-36 left-[35%] h-[420px] w-[420px] rounded-full bg-emerald-500/10 blur-[125px]" />

      {/* Dual-scale engineering blueprint grid */}
      <div className="mc-blueprint-grid absolute inset-0 opacity-90" />

      {/* Subtle orbital radar rings in top-right */}
      <svg
        className="absolute -top-28 -right-28 h-[560px] w-[560px] text-cyan-400/[0.08]"
        viewBox="0 0 600 600"
        fill="none"
      >
        <circle cx="300" cy="300" r="120" stroke="currentColor" strokeWidth="1" />
        <circle
          cx="300"
          cy="300"
          r="195"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="6 8"
        />
        <circle cx="300" cy="300" r="270" stroke="currentColor" strokeWidth="1" />
        <line x1="300" y1="20" x2="300" y2="580" stroke="currentColor" strokeWidth="1" />
        <line x1="20" y1="300" x2="580" y2="300" stroke="currentColor" strokeWidth="1" />
        <circle cx="300" cy="105" r="3" fill="currentColor" className="text-cyan-300/40" />
        <circle cx="495" cy="300" r="3" fill="currentColor" className="text-violet-300/40" />
      </svg>

      {/* Subtle horizon scan vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(4,7,14,0.72)_100%)]" />
    </div>
  );
}
