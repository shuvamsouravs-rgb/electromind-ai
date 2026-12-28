import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export function GlassPanel({
  variant = 'dark',
  className = '',
  children,
}: {
  variant?: 'dark' | 'dark-strong' | 'light';
  className?: string;
  children: ReactNode;
}) {
  const base =
    variant === 'light'
      ? 'em-glass-light rounded-2xl'
      : variant === 'dark-strong'
        ? 'em-glass-strong rounded-2xl'
        : 'em-glass rounded-2xl';
  return <div className={`${base} ${className}`}>{children}</div>;
}

export function TiltCard({
  children,
  className = '',
  maxTilt = 5,
  onClick,
  light = false,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  onClick?: () => void;
  light?: boolean;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduce || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 2 * maxTilt,
      ry: (px - 0.5) * 2 * maxTilt,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const Tag = onClick ? 'div' : 'div';
  return (
    <Tag
      ref={ref}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: reduce
          ? undefined
          : `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
        transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`relative overflow-hidden ${onClick ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400' : ''} ${className}`}
    >
      {!reduce && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-200"
          style={{
            background: light
              ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(168, 85, 247, 0.16), transparent 60%)`
              : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(168, 85, 247, 0.2), transparent 60%)`,
          }}
        />
      )}
      {children}
    </Tag>
  );
}

export function AnimatedProgressRing({
  value,
  max = 100,
  size = 92,
  stroke = 7,
  label,
  subLabel,
  color = '#A855F7',
  accentColor = '#38BDF8',
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  label?: string;
  subLabel?: string;
  color?: string;
  accentColor?: string;
}) {
  const reduce = useReducedMotion();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const offset = circumference * (1 - pct);
  const gradId = `ring-${label?.replace(/\W+/g, '') || 'em'}-${size}`;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={accentColor} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(196, 181, 253, 0.16)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={reduce ? { strokeDashoffset: offset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduce ? 0 : 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-base font-semibold tabular-nums text-white leading-none">
          {label ?? `${Math.round(pct * 100)}%`}
        </span>
        {subLabel && (
          <span className="mt-1 text-[10px] text-violet-200/75 leading-none">{subLabel}</span>
        )}
      </div>
    </div>
  );
}

export function AnimatedCounter({
  value,
  duration = 700,
  suffix = '',
}: {
  value: number;
  duration?: number;
  suffix?: string;
}) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : 0);

  useEffect(() => {
    if (reduce) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const from = 0;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [duration, reduce, value]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

export function CircuitLoader({ label = 'Loading lab module…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <svg viewBox="0 0 120 40" className="h-10 w-32" fill="none">
        <path
          d="M4 20 H32 L42 8 L54 32 L66 12 L78 26 L88 20 H116"
          stroke="rgba(196, 181, 253, 0.25)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M4 20 H32 L42 8 L54 32 L66 12 L78 26 L88 20 H116"
          stroke="#38BDF8"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="em-trace-animate"
        />
        <circle cx="4" cy="20" r="3" fill="#A855F7" />
        <circle cx="116" cy="20" r="3" fill="#38BDF8" />
      </svg>
      <p className="font-mono text-xs text-violet-200/80">{label}</p>
    </div>
  );
}
