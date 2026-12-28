interface MissionControlBackgroundProps {
  imageName?: string;
}

export function MissionControlBackground({
  imageName = 'bg-mission-control.jpg',
}: MissionControlBackgroundProps) {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const src = `${normalizedBase}images/${imageName}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Real full-bleed photorealistic lab background */}
      <img
        key={src}
        src={src}
        alt=""
        className="h-full w-full object-cover object-center opacity-50 transition-opacity duration-700"
      />

      {/* Moody obsidian readability gradient over the photo */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#050912]/70 via-[#050912]/55 to-[#050912]/85" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#050912]/80 via-transparent to-[#050912]/55" />

      {/* Subtle blueprint grid overlay */}
      <div className="mc-blueprint-grid absolute inset-0 opacity-60" />

      {/* Animated orbital radar rings in top-right */}
      <svg
        className="absolute -top-24 -right-24 h-[560px] w-[560px] text-cyan-400/[0.14]"
        viewBox="0 0 600 600"
        fill="none"
      >
        <defs>
          <radialGradient id="mc-sweep-grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(34,211,238,0.2)" />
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
        <g className="mc-radar-spin origin-center">
          <path d="M300 300 L300 45 A255 255 0 0 1 480 120 Z" fill="url(#mc-sweep-grad)" />
          <line x1="300" y1="300" x2="300" y2="45" stroke="rgba(34,211,238,0.45)" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
}
