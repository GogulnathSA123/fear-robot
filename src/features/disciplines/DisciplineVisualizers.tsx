import { useState } from 'react';
import type { DisciplineId } from '../../lib/constants';

function ChemicalVisualizer() {
  const [tempK, setTempK] = useState(340);
  // Simplified Arrhenius rate factor relative to 300 K
  const rate = Math.exp(-3200 * (1 / tempK - 1 / 300));
  const yieldPct = Math.min(99, Math.round(52 + 44 * (1 - Math.exp(-rate * 0.85))));
  const deltaH = (-42.8 - (tempK - 300) * 0.04).toFixed(1);

  return (
    <div className="grid items-center gap-5 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <svg
          viewBox="0 0 560 220"
          className="h-52 w-full rounded-xl border border-emerald-500/20 bg-[#060D14]/90"
          role="img"
          aria-label="Chemical reaction kinetics visualizer"
        >
          <defs>
            <radialGradient id="chem-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(52,211,153,0.35)" />
              <stop offset="100%" stopColor="rgba(52,211,153,0)" />
            </radialGradient>
          </defs>
          <circle cx="120" cy="110" r="78" fill="url(#chem-glow)" />
          <circle cx="430" cy="110" r="82" fill="url(#chem-glow)" />

          {/* Reactant A: Benzene / Hexagonal ring */}
          <g stroke="#34d399" strokeWidth="2.2" fill="rgba(16,185,129,0.08)">
            <polygon points="120,62 162,86 162,134 120,158 78,134 78,86" />
            <polygon points="120,74 151,92 151,128 120,146 89,128 89,92" strokeDasharray="5 4" strokeOpacity="0.65" />
          </g>
          {[
            [120, 62],
            [162, 86],
            [162, 134],
            [120, 158],
            [78, 134],
            [78, 86],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4.5" fill="#6ee7b7" />
          ))}
          <text x="120" y="186" textAnchor="middle" fill="#6ee7b7" fontSize="11" fontFamily="monospace">
            PRECURSOR (C₆H₆R)
          </text>

          {/* Reaction Arrow + Catalyst */}
          <line x1="205" y1="110" x2="335" y2="110" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="6 5" />
          <polygon points="335,103 350,110 335,117" fill="#22d3ee" />
          <text x="274" y="96" textAnchor="middle" fill="#67e8f9" fontSize="11" fontFamily="monospace">
            Cat / {tempK} K
          </text>
          <text x="274" y="130" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
            k = {rate.toFixed(2)}× · ΔH {deltaH} kJ
          </text>

          {/* Product B: Polymerized complex */}
          <g stroke="#22d3ee" strokeWidth="2.2" fill="rgba(34,211,238,0.08)">
            <polygon points="410,66 446,87 446,129 410,150 374,129 374,87" />
            <line x1="446" y1="87" x2="486" y2="68" stroke="#a78bfa" />
            <line x1="446" y1="129" x2="486" y2="148" stroke="#34d399" />
          </g>
          <circle cx="486" cy="68" r="8" fill="#a78bfa" fillOpacity="0.35" stroke="#c4b5fd" strokeWidth="2" />
          <circle cx="486" cy="148" r="8" fill="#34d399" fillOpacity="0.35" stroke="#6ee7b7" strokeWidth="2" />
          <text x="430" y="186" textAnchor="middle" fill="#67e8f9" fontSize="11" fontFamily="monospace">
            COMPOSITE MATRIX · {yieldPct}% YIELD
          </text>
        </svg>
      </div>

      <div className="space-y-3 lg:col-span-4">
        <div className="font-mono text-[10px] uppercase tracking-widest text-emerald-300">
          Reaction Kinetics Telemetry
        </div>
        <label className="block text-xs text-slate-300">
          Reactor Temp: <span className="font-mono text-emerald-300">{tempK} K</span>
          <input
            type="range"
            min={280}
            max={450}
            value={tempK}
            onChange={(e) => setTempK(Number(e.target.value))}
            className="mt-1.5 w-full accent-emerald-400"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="rounded-lg border border-emerald-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">RATE MULT</div>
            <div className="mt-0.5 text-base font-bold text-emerald-300">{rate.toFixed(2)}×</div>
          </div>
          <div className="rounded-lg border border-cyan-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">EST. YIELD</div>
            <div className="mt-0.5 text-base font-bold text-cyan-300">{yieldPct}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AerospaceVisualizer() {
  const [aoa, setAoa] = useState(6);
  const cl = (2 * Math.PI * ((aoa * Math.PI) / 180) * 0.88).toFixed(2);
  const cd = (0.018 + 0.00085 * aoa * aoa).toFixed(3);
  const ld = (Number(cl) / Number(cd)).toFixed(1);

  return (
    <div className="grid items-center gap-5 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <svg
          viewBox="0 0 560 220"
          className="h-52 w-full rounded-xl border border-sky-500/25 bg-[#060C16]/90"
          role="img"
          aria-label="Aerospace CFD airfoil and mesh visualizer"
        >
          {/* CFD Triangular Mesh Backdrop */}
          <g stroke="rgba(56,189,248,0.16)" strokeWidth="0.8" fill="none">
            {[40, 100, 160, 220, 280, 340, 400, 460, 520].map((x) => (
              <g key={x}>
                <line x1={x} y1="15" x2={x - 30} y2="205" />
                <line x1={x} y1="15" x2={x + 30} y2="205" />
              </g>
            ))}
            {[45, 95, 145, 195].map((y) => (
              <line key={y} x1="15" y1={y} x2="545" y2={y} />
            ))}
          </g>

          {/* Animated CFD Streamlines */}
          {[-56, -34, -14, 18, 40, 62].map((offset, idx) => {
            const liftBend = offset < 0 ? -18 - aoa * 1.4 : 10 + aoa * 0.7;
            const y0 = 110 + offset;
            return (
              <path
                key={idx}
                d={`M 20 ${y0} Q 250 ${y0 + liftBend} 540 ${y0 - aoa * 0.8}`}
                fill="none"
                stroke={offset < 0 ? '#38bdf8' : '#22d3ee'}
                strokeOpacity={offset < 0 ? 0.8 : 0.5}
                strokeWidth="1.6"
                strokeDasharray="10 6"
              />
            );
          })}

          {/* Rotated NACA Airfoil with Mesh Ribs */}
          <g transform={`rotate(${-aoa} 265 112)`}>
            <path
              d="M 160 112 C 185 82, 275 84, 385 112 C 280 124, 195 126, 160 112 Z"
              fill="rgba(56,189,248,0.22)"
              stroke="#7dd3fc"
              strokeWidth="2.2"
            />
            <line x1="205" y1="96" x2="205" y2="121" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.6" />
            <line x1="255" y1="93" x2="255" y2="122" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.6" />
            <line x1="305" y1="99" x2="305" y2="119" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.6" />
          </g>

          <text x="24" y="26" fill="#7dd3fc" fontSize="10" fontFamily="monospace">
            CFD MESH · RANS k-ω SST · α = {aoa}°
          </text>
        </svg>
      </div>

      <div className="space-y-3 lg:col-span-4">
        <div className="font-mono text-[10px] uppercase tracking-widest text-sky-300">
          CFD Wind Tunnel Controls
        </div>
        <label className="block text-xs text-slate-300">
          Angle of Attack (α): <span className="font-mono text-sky-300">{aoa}°</span>
          <input
            type="range"
            min={-4}
            max={14}
            value={aoa}
            onChange={(e) => setAoa(Number(e.target.value))}
            className="mt-1.5 w-full accent-sky-400"
          />
        </label>
        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <div className="rounded-lg border border-sky-500/25 bg-[#070B12] p-2">
            <div className="text-[10px] text-slate-400">C_L</div>
            <div className="mt-0.5 text-sm font-bold text-sky-300">{cl}</div>
          </div>
          <div className="rounded-lg border border-cyan-500/25 bg-[#070B12] p-2">
            <div className="text-[10px] text-slate-400">C_D</div>
            <div className="mt-0.5 text-sm font-bold text-cyan-300">{cd}</div>
          </div>
          <div className="rounded-lg border border-violet-500/25 bg-[#070B12] p-2">
            <div className="text-[10px] text-slate-400">L/D</div>
            <div className="mt-0.5 text-sm font-bold text-violet-300">{ld}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RoboticsVisualizer() {
  const [theta1, setTheta1] = useState(35);
  const [theta2, setTheta2] = useState(-45);

  const l1 = 78;
  const l2 = 68;
  const baseX = 210;
  const baseY = 178;

  const rad1 = (theta1 * Math.PI) / 180;
  const rad12 = ((theta1 + theta2) * Math.PI) / 180;

  const j1x = baseX + l1 * Math.cos(-rad1);
  const j1y = baseY + l1 * Math.sin(-rad1);
  const eex = j1x + l2 * Math.cos(-rad12);
  const eey = j1y + l2 * Math.sin(-rad12);

  const normX = ((eex - baseX) / 146).toFixed(2);
  const normY = ((baseY - eey) / 146).toFixed(2);

  return (
    <div className="grid items-center gap-5 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <svg
          viewBox="0 0 560 220"
          className="h-52 w-full rounded-xl border border-cyan-500/25 bg-[#060C16]/90"
          role="img"
          aria-label="Robotics 2-DOF forward kinematics visualizer"
        >
          {/* Workspace reach arc */}
          <circle
            cx={baseX}
            cy={baseY}
            r={l1 + l2}
            fill="none"
            stroke="rgba(34,211,238,0.16)"
            strokeDasharray="5 6"
          />
          <line x1="60" y1={baseY} x2="500" y2={baseY} stroke="rgba(148,163,184,0.25)" strokeWidth="1.5" />

          {/* Robot Base */}
          <rect x={baseX - 24} y={baseY - 8} width="48" height="16" rx="4" fill="#164e63" stroke="#22d3ee" strokeWidth="1.5" />

          {/* Link 1 */}
          <line x1={baseX} y1={baseY} x2={j1x} y2={j1y} stroke="#22d3ee" strokeWidth="9" strokeLinecap="round" />
          {/* Link 2 */}
          <line x1={j1x} y1={j1y} x2={eex} y2={eey} stroke="#a78bfa" strokeWidth="7" strokeLinecap="round" />

          {/* Joints & End-Effector */}
          <circle cx={baseX} cy={baseY} r="7" fill="#070B12" stroke="#67e8f9" strokeWidth="2.5" />
          <circle cx={j1x} cy={j1y} r="6.5" fill="#070B12" stroke="#c4b5fd" strokeWidth="2.5" />
          <circle cx={eex} cy={eey} r="8" fill="rgba(52,211,153,0.3)" stroke="#34d399" strokeWidth="2" />

          <text x="24" y="26" fill="#67e8f9" fontSize="10" fontFamily="monospace">
            2-DOF MANIPULATOR KINEMATICS · ROS 2 /tf
          </text>
          <text x="415" y="42" fill="#34d399" fontSize="11" fontFamily="monospace">
            EE: ({normX}m, {normY}m)
          </text>
        </svg>
      </div>

      <div className="space-y-3 lg:col-span-4">
        <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-300">
          Joint Actuator Controls
        </div>
        <label className="block text-xs text-slate-300">
          Shoulder θ₁: <span className="font-mono text-cyan-300">{theta1}°</span>
          <input
            type="range"
            min={0}
            max={160}
            value={theta1}
            onChange={(e) => setTheta1(Number(e.target.value))}
            className="mt-1 w-full accent-cyan-400"
          />
        </label>
        <label className="block text-xs text-slate-300">
          Elbow θ₂: <span className="font-mono text-violet-300">{theta2}°</span>
          <input
            type="range"
            min={-135}
            max={135}
            value={theta2}
            onChange={(e) => setTheta2(Number(e.target.value))}
            className="mt-1 w-full accent-violet-400"
          />
        </label>
      </div>
    </div>
  );
}

function MechanicalVisualizer() {
  const [loadNm, setLoadNm] = useState(42);
  const stressMpa = Math.round(loadNm * 3.4);
  const yieldMpa = 276; // Al 6061-T6
  const safetyFactor = (yieldMpa / Math.max(1, stressMpa)).toFixed(2);
  const hotColor = stressMpa > 210 ? '#fb7185' : stressMpa > 140 ? '#fbbf24' : '#34d399';

  return (
    <div className="grid items-center gap-5 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <svg
          viewBox="0 0 560 220"
          className="h-52 w-full rounded-xl border border-amber-500/25 bg-[#090B12]/90"
          role="img"
          aria-label="Mechanical actuator gear and FEA stress visualizer"
        >
          <defs>
            <linearGradient id="fea-bar" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="55%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#fb7185" />
            </linearGradient>
          </defs>
          {/* Meshing Actuator Gears */}
          <g className="mc-radar-spin" style={{ transformOrigin: '170px 115px' }}>
            <circle cx="170" cy="115" r="54" fill="rgba(251,191,36,0.1)" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="10 6" />
            <circle cx="170" cy="115" r="36" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
            <circle cx="170" cy="115" r="12" fill="#070B12" stroke="#fbbf24" strokeWidth="2" />
          </g>
          <g className="mc-radar-spin" style={{ transformOrigin: '268px 115px', animationDirection: 'reverse' }}>
            <circle cx="268" cy="115" r="38" fill="rgba(34,211,238,0.1)" stroke="#22d3ee" strokeWidth="2.5" strokeDasharray="8 6" />
            <circle cx="268" cy="115" r="10" fill="#070B12" stroke="#22d3ee" strokeWidth="2" />
          </g>

          {/* Cantilever Beam FEA Stress Gradient */}
          <rect x="345" y="96" width="175" height="28" rx="4" fill="url(#fea-bar)" fillOpacity="0.28" stroke={hotColor} strokeWidth="2" />
          <circle cx="352" cy="110" r="9" fill={hotColor} fillOpacity="0.55" />
          <text x="345" y="84" fill="#fbbf24" fontSize="10" fontFamily="monospace">
            VON MISES: {stressMpa} MPa (Al 6061-T6)
          </text>
          <text x="24" y="26" fill="#fbbf24" fontSize="10" fontFamily="monospace">
            ACTUATOR DRIVETRAIN & FEA STRESS · SF = {safetyFactor}
          </text>
        </svg>
      </div>

      <div className="space-y-3 lg:col-span-4">
        <div className="font-mono text-[10px] uppercase tracking-widest text-amber-300">
          Structural Load Simulator
        </div>
        <label className="block text-xs text-slate-300">
          Applied Torque: <span className="font-mono text-amber-300">{loadNm} Nm</span>
          <input
            type="range"
            min={10}
            max={85}
            value={loadNm}
            onChange={(e) => setLoadNm(Number(e.target.value))}
            className="mt-1.5 w-full accent-amber-400"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="rounded-lg border border-amber-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">STRESS</div>
            <div className="mt-0.5 text-base font-bold" style={{ color: hotColor }}>
              {stressMpa} MPa
            </div>
          </div>
          <div className="rounded-lg border border-cyan-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">SAFETY FACTOR</div>
            <div className="mt-0.5 text-base font-bold text-cyan-300">{safetyFactor}×</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AiVisualizer() {
  const [epoch, setEpoch] = useState(65);
  const reward = (0.96 * (1 - Math.exp(-epoch / 22))).toFixed(2);
  const loss = (0.04 + 1.15 * Math.exp(-epoch / 18)).toFixed(3);

  const layers = [
    [60, 110, 160],
    [45, 88, 132, 175],
    [60, 110, 160],
    [85, 135],
  ];
  const layerX = [85, 195, 305, 415];

  return (
    <div className="grid items-center gap-5 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <svg
          viewBox="0 0 560 220"
          className="h-52 w-full rounded-xl border border-violet-500/25 bg-[#080915]/90"
          role="img"
          aria-label="AI policy neural network visualizer"
        >
          {/* Synaptic Connections */}
          {layers.slice(0, -1).map((col, lIdx) =>
            col.map((y1, i) =>
              layers[lIdx + 1].map((y2, j) => (
                <line
                  key={`${lIdx}-${i}-${j}`}
                  x1={layerX[lIdx]}
                  y1={y1}
                  x2={layerX[lIdx + 1]}
                  y2={y2}
                  stroke="#a78bfa"
                  strokeOpacity={0.18 + ((i + j + epoch) % 5) * 0.08}
                  strokeWidth="1.2"
                />
              ))
            )
          )}
          {/* Nodes */}
          {layers.map((col, lIdx) =>
            col.map((y, i) => (
              <circle
                key={`n-${lIdx}-${i}`}
                cx={layerX[lIdx]}
                cy={y}
                r="7.5"
                fill="#1e1b4b"
                stroke={lIdx === layers.length - 1 ? '#22d3ee' : '#a78bfa'}
                strokeWidth="2"
              />
            ))
          )}
          <text x="24" y="24" fill="#c4b5fd" fontSize="10" fontFamily="monospace">
            VLA / RL POLICY NETWORK · EPOCH {epoch}
          </text>
          <text x="455" y="90" fill="#67e8f9" fontSize="10" fontFamily="monospace">
            action[0]
          </text>
          <text x="455" y="139" fill="#67e8f9" fontSize="10" fontFamily="monospace">
            action[1]
          </text>
        </svg>
      </div>

      <div className="space-y-3 lg:col-span-4">
        <div className="font-mono text-[10px] uppercase tracking-widest text-violet-300">
          Training Telemetry
        </div>
        <label className="block text-xs text-slate-300">
          Epoch: <span className="font-mono text-violet-300">{epoch} / 100</span>
          <input
            type="range"
            min={5}
            max={100}
            value={epoch}
            onChange={(e) => setEpoch(Number(e.target.value))}
            className="mt-1.5 w-full accent-violet-400"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="rounded-lg border border-violet-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">LOSS</div>
            <div className="mt-0.5 text-base font-bold text-violet-300">{loss}</div>
          </div>
          <div className="rounded-lg border border-emerald-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">SUCCESS</div>
            <div className="mt-0.5 text-base font-bold text-emerald-300">
              {Math.round(Number(reward) * 100)}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ControlSystemsVisualizer() {
  const [zeta, setZeta] = useState(0.45); // damping ratio
  const wn = 4.5;

  const pts: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * 4;
    let y = 1;
    if (zeta < 1) {
      const wd = wn * Math.sqrt(1 - zeta * zeta);
      y = 1 - Math.exp(-zeta * wn * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
    } else {
      y = 1 - Math.exp(-wn * t) * (1 + wn * t);
    }
    const px = 42 + (t / 4) * 490;
    const py = 180 - y * 105;
    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }

  const overshoot = zeta < 1 ? Math.round(Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) * 100) : 0;
  const settling = (4 / (Math.max(0.15, zeta) * wn)).toFixed(2);

  return (
    <div className="grid items-center gap-5 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <svg
          viewBox="0 0 560 220"
          className="h-52 w-full rounded-xl border border-rose-500/25 bg-[#0A0812]/90"
          role="img"
          aria-label="Control systems PID step response oscilloscope"
        >
          {/* Setpoint target line */}
          <line x1="42" y1="75" x2="532" y2="75" stroke="#22d3ee" strokeDasharray="6 5" strokeOpacity="0.6" />
          <line x1="42" y1="180" x2="532" y2="180" stroke="rgba(148,163,184,0.3)" />
          <line x1="42" y1="25" x2="42" y2="180" stroke="rgba(148,163,184,0.3)" />

          {/* Step response curve */}
          <polyline
            fill="none"
            stroke="#fb7185"
            strokeWidth="2.6"
            strokeLinejoin="round"
            points={pts.join(' ')}
          />

          <text x="52" y="24" fill="#fda4af" fontSize="10" fontFamily="monospace">
            CLOSED-LOOP STEP RESPONSE · ζ = {zeta.toFixed(2)}
          </text>
          <text x="460" y="68" fill="#67e8f9" fontSize="10" fontFamily="monospace">
            SETPOINT (1.0)
          </text>
        </svg>
      </div>

      <div className="space-y-3 lg:col-span-4">
        <div className="font-mono text-[10px] uppercase tracking-widest text-rose-300">
          PID / MPC Damping Tuner
        </div>
        <label className="block text-xs text-slate-300">
          Damping Ratio (ζ): <span className="font-mono text-rose-300">{zeta.toFixed(2)}</span>
          <input
            type="range"
            min={0.15}
            max={1.2}
            step={0.05}
            value={zeta}
            onChange={(e) => setZeta(Number(e.target.value))}
            className="mt-1.5 w-full accent-rose-400"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 font-mono text-xs">
          <div className="rounded-lg border border-rose-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">OVERSHOOT</div>
            <div className="mt-0.5 text-base font-bold text-rose-300">{overshoot}%</div>
          </div>
          <div className="rounded-lg border border-cyan-500/25 bg-[#070B12] p-2.5">
            <div className="text-[10px] text-slate-400">SETTLING</div>
            <div className="mt-0.5 text-base font-bold text-cyan-300">{settling}s</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DisciplineVisualizer({ discipline }: { discipline: DisciplineId }) {
  switch (discipline) {
    case 'chemical':
      return <ChemicalVisualizer />;
    case 'aerospace':
      return <AerospaceVisualizer />;
    case 'robotics':
      return <RoboticsVisualizer />;
    case 'mechanical':
      return <MechanicalVisualizer />;
    case 'ai':
      return <AiVisualizer />;
    case 'control_systems':
      return <ControlSystemsVisualizer />;
  }
}
