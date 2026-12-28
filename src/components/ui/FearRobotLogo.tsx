interface FearRobotLogoProps {
  className?: string;
}

export function FearRobotLogo({ className = 'h-6 w-6' }: FearRobotLogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fr-hex-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id="fr-visor-grad" x1="10" y1="16" x2="30" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
      </defs>
      {/* Outer armored hexagon */}
      <path
        d="M20 3L34.5 11.2V28.8L20 37L5.5 28.8V11.2L20 3Z"
        stroke="url(#fr-hex-grad)"
        strokeWidth="2"
        fill="rgba(14, 24, 42, 0.75)"
      />
      {/* Inner robotic visor */}
      <path
        d="M10.5 17.5L14.5 14.5H25.5L29.5 17.5L27 22H13L10.5 17.5Z"
        fill="url(#fr-visor-grad)"
        fillOpacity="0.28"
        stroke="url(#fr-visor-grad)"
        strokeWidth="1.5"
      />
      {/* Glowing optical sensors */}
      <circle cx="16.2" cy="18.3" r="1.7" fill="#67e8f9" />
      <circle cx="23.8" cy="18.3" r="1.7" fill="#c4b5fd" />
      {/* Jaw telemetry lines */}
      <path d="M15 26.5H25" stroke="#22d3ee" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
      <path d="M17.5 30H22.5" stroke="#a78bfa" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}
