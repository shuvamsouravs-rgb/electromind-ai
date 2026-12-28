export function AnimatedCircuitBackdrop({ variant = 'dark' }: { variant?: 'light' | 'dark' }) {
  const strokeMain = variant === 'light' ? 'rgba(139, 92, 246, 0.22)' : 'rgba(196, 181, 253, 0.1)';
  const strokePulse = variant === 'light' ? '#8B5CF6' : '#38BDF8';
  const strokeAlt = variant === 'light' ? '#38BDF8' : '#F472D0';

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Drifting ambient light fields */}
      <div
        className={`em-orb-drift absolute -top-28 -left-24 h-96 w-96 rounded-full blur-3xl ${
          variant === 'light' ? 'bg-white/60' : 'bg-[#8B5CF6]/20'
        }`}
      />
      <div
        className={`em-orb-drift absolute top-1/3 -right-28 h-[28rem] w-[28rem] rounded-full blur-3xl ${
          variant === 'light' ? 'bg-[#A855F7]/25' : 'bg-[#38BDF8]/12'
        }`}
        style={{ animationDelay: '-5s' }}
      />
      <div
        className={`em-orb-drift absolute -bottom-28 left-1/3 h-80 w-80 rounded-full blur-3xl ${
          variant === 'light' ? 'bg-[#38BDF8]/18' : 'bg-[#F472D0]/12'
        }`}
        style={{ animationDelay: '-9s' }}
      />

      {/* Lightweight animated SVG circuit traces */}
      <svg
        viewBox="0 0 1440 720"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <path
          d="M-20 120 H220 L260 160 H480 L520 120 H760"
          stroke={strokeMain}
          strokeWidth="1.5"
        />
        <path
          d="M-20 120 H220 L260 160 H480 L520 120 H760"
          stroke={strokePulse}
          strokeWidth="1.8"
          strokeLinecap="round"
          className="em-trace-animate"
        />

        <path
          d="M1460 220 H1180 L1140 260 H940 L900 300 H680"
          stroke={strokeMain}
          strokeWidth="1.5"
        />
        <path
          d="M1460 220 H1180 L1140 260 H940 L900 300 H680"
          stroke={strokeAlt}
          strokeWidth="1.6"
          strokeLinecap="round"
          className="em-trace-animate"
          style={{ animationDelay: '-2s' }}
        />

        <path
          d="M100 620 H360 L410 570 H640 L690 620 H980"
          stroke={strokeMain}
          strokeWidth="1.4"
        />
        <path
          d="M100 620 H360 L410 570 H640 L690 620 H980"
          stroke={strokePulse}
          strokeWidth="1.6"
          strokeLinecap="round"
          className="em-trace-animate"
          style={{ animationDelay: '-1.2s' }}
        />

        <circle cx="220" cy="120" r="3.5" fill={strokePulse} fillOpacity="0.45" />
        <circle cx="480" cy="160" r="3.5" fill={strokeMain} />
        <circle cx="1140" cy="260" r="3.5" fill={strokeAlt} fillOpacity="0.45" />
        <circle cx="410" cy="570" r="3.5" fill={strokePulse} fillOpacity="0.4" />
      </svg>
    </div>
  );
}
