export function MissionControlBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Vivid ambient drifting telemetry glows */}
      <div className="mc-orb-cyan absolute -top-28 -left-20 h-[520px] w-[520px] rounded-full bg-cyan-500/25 blur-[110px]" />
      <div className="mc-orb-violet absolute top-[14%] -right-24 h-[560px] w-[560px] rounded-full bg-violet-500/22 blur-[120px]" />
      <div className="mc-orb-emerald absolute -bottom-32 left-[32%] h-[460px] w-[460px] rounded-full bg-emerald-500/16 blur-[115px]" />

      {/* Dual-scale engineering blueprint grid */}
      <div className="mc-blueprint-grid absolute inset-0" />

      {/* Animated orbital radar rings & sweep in top-right */}
      <svg
        className="absolute -top-24 -right-24 h-[620px] w-[620px] text-cyan-400/[0.16]"
        viewBox="0 0 600 600"
        fill="none"
      >
        <defs>
          <radialGradient id="mc-sweep-grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(34,211,238,0.22)" />
            <stop offset="100%" stopColor="rgba(34,211,238,0)" />
          </radialGradient>
        </defs>
        <circle cx="300" cy="300" r="95" stroke="currentColor" strokeWidth="1" />
        <circle
          cx="300"
          cy="300"
          r="175"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="6 8"
        />
        <circle cx="300" cy="300" r="255" stroke="currentColor" strokeWidth="1" />
        <line x1="300" y1="20" x2="300" y2="580" stroke="currentColor" strokeWidth="1" />
        <line x1="20" y1="300" x2="580" y2="300" stroke="currentColor" strokeWidth="1" />
        <g className="mc-radar-spin origin-center">
          <path d="M300 300 L300 45 A255 255 0 0 1 480 120 Z" fill="url(#mc-sweep-grad)" />
          <line x1="300" y1="300" x2="300" y2="45" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
        </g>
        <circle cx="300" cy="125" r="3.5" fill="rgba(34,211,238,0.65)" />
        <circle cx="475" cy="300" r="3.5" fill="rgba(167,139,250,0.65)" />
        <circle cx="215" cy="385" r="3" fill="rgba(52,211,153,0.6)" />
      </svg>

      {/* Bottom-left subtle circuit/telemetry reticle */}
      <svg
        className="absolute -bottom-20 -left-16 h-[380px] w-[380px] text-violet-400/[0.13]"
        viewBox="0 0 400 400"
        fill="none"
      >
        <circle cx="200" cy="200" r="140" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
        <circle cx="200" cy="200" r="80" stroke="currentColor" strokeWidth="1" />
        <path d="M60 200 H140 M260 200 H340 M200 60 V140 M200 260 V340" stroke="currentColor" strokeWidth="1" />
      </svg>

      {/* Subtle vignette so center stays crisp */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(4,7,14,0.65)_100%)]" />
    </div>
  );
}
