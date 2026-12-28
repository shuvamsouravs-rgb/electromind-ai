import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { GripHorizontal, X } from 'lucide-react';

export interface FloatingGlassWindowProps {
  id: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  initialX?: number;
  initialY?: number;
  initialWidth?: number;
  initialHeight?: number;
  minWidth?: number;
  minHeight?: number;
  zIndex?: number;
  onFocus?: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function FloatingGlassWindow({
  title,
  subtitle,
  icon,
  initialX = 120,
  initialY = 96,
  initialWidth = 380,
  initialHeight = 400,
  minWidth = 280,
  minHeight = 200,
  zIndex = 40,
  onFocus,
  onClose,
  children,
}: FloatingGlassWindowProps) {
  const [pos, setPos] = useState({ x: initialX, y: initialY });
  const [size, setSize] = useState({ w: initialWidth, h: initialHeight });
  const dragState = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  const resizeState = useRef<{ sx: number; sy: number; ow: number; oh: number } | null>(null);

  useEffect(() => {
    const onMove = (e: globalThis.PointerEvent) => {
      if (dragState.current) {
        const dx = e.clientX - dragState.current.sx;
        const dy = e.clientY - dragState.current.sy;
        const maxX = Math.max(24, window.innerWidth - 180);
        const maxY = Math.max(24, window.innerHeight - 64);
        setPos({
          x: Math.max(12, Math.min(maxX, dragState.current.ox + dx)),
          y: Math.max(68, Math.min(maxY, dragState.current.oy + dy)),
        });
      } else if (resizeState.current) {
        const dx = e.clientX - resizeState.current.sx;
        const dy = e.clientY - resizeState.current.sy;
        const maxW = Math.max(minWidth, window.innerWidth - 40);
        const maxH = Math.max(minHeight, window.innerHeight - 96);
        setSize({
          w: Math.max(minWidth, Math.min(maxW, resizeState.current.ow + dx)),
          h: Math.max(minHeight, Math.min(maxH, resizeState.current.oh + dy)),
        });
      }
    };
    const onUp = () => {
      dragState.current = null;
      resizeState.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [minHeight, minWidth]);

  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus?.();
    dragState.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y };
  };

  const startResize = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    onFocus?.();
    resizeState.current = { sx: e.clientX, sy: e.clientY, ow: size.w, oh: size.h };
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 10 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      onPointerDown={() => onFocus?.()}
      style={{
        left: pos.x,
        top: pos.y,
        width: size.w,
        height: size.h,
        zIndex,
      }}
      className="em-glass-strong fixed flex flex-col rounded-2xl overflow-hidden text-[#F5F3FF]"
    >
      <div
        onPointerDown={startDrag}
        className="flex cursor-grab items-center justify-between gap-2 border-b border-violet-300/18 bg-[#221247]/80 px-3.5 py-2.5 select-none active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0">
          {icon ? <span className="text-cyan-300 shrink-0">{icon}</span> : <GripHorizontal className="h-3.5 w-3.5 text-violet-300/70 shrink-0" />}
          <div className="min-w-0">
            <h3 className="truncate font-display text-xs font-semibold text-white">{title}</h3>
            {subtitle && <p className="truncate text-[10px] text-violet-200/70">{subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${title}`}
          className="rounded-md p-1 text-violet-200/75 hover:bg-violet-500/25 hover:text-white transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-auto p-3.5 text-xs">{children}</div>

      <div
        onPointerDown={startResize}
        title="Drag to resize"
        className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize"
      >
        <svg viewBox="0 0 16 16" className="h-4 w-4 text-violet-300/50" fill="none" stroke="currentColor" strokeWidth="1.5">
          <line x1="6" y1="14" x2="14" y2="6" />
          <line x1="10" y1="14" x2="14" y2="10" />
        </svg>
      </div>
    </motion.div>
  );
}
