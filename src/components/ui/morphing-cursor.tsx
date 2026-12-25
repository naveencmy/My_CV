import * as React from 'react';
import { cn } from '@/lib/utils';

export interface MagneticTextProps {
  text: string;
  hoverText: string;
  circleSize?: number;
  className?: string;
  active?: boolean;
  onActiveChange?: (active: boolean) => void;
  onTogglePin?: () => void;
}

const SHARED_TYPE_CLASS =
  'whitespace-nowrap font-mono text-lg sm:text-xl lg:text-[17px] xl:text-[22px] font-medium tracking-[0.08em] uppercase leading-tight select-none';

/**
 * Frameless magnetic reveal text component.
 * Renders a clipped dark-ink revision layer locked 1:1 atop a warm amber morphing circle
 * so pointer movement reveals the deterministic mindset cleanly with zero text reflow.
 */
export function MagneticText({
  text = 'SHIP FAST, FIX IN PROD',
  hoverText = '→ BOUND THE FAILURE FIRST',
  circleSize = 184,
  className,
  active = false,
  onActiveChange,
  onTogglePin,
}: MagneticTextProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const circleRef = React.useRef<HTMLDivElement>(null);
  const clipLayerRef = React.useRef<HTMLSpanElement>(null);

  const [isHovered, setIsHovered] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  const currentPos = React.useRef({ x: 0, y: 0 });
  const targetPos = React.useRef({ x: 0, y: 0 });
  const currentRadius = React.useRef(0);
  const targetRadius = React.useRef(0);
  const rafRef = React.useRef<number | null>(null);

  const radius = circleSize / 2;

  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  React.useEffect(() => {
    targetRadius.current = isHovered || active ? radius : 0;
  }, [isHovered, active, radius]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const rect = el.getBoundingClientRect();
    const cx = rect.width * 0.5;
    const cy = rect.height * 0.5;
    currentPos.current = { x: cx, y: cy };
    targetPos.current = { x: cx, y: cy };

    const applyVisuals = () => {
      const x = currentPos.current.x;
      const y = currentPos.current.y;
      const r = Math.max(0, currentRadius.current);

      if (circleRef.current) {
        const scale = radius > 0 ? r / radius : 0;
        circleRef.current.style.transform = `translate3d(${x - radius}px, ${y - radius}px, 0) scale(${scale})`;
        circleRef.current.style.opacity = r > 1 ? '1' : '0';
      }
      if (clipLayerRef.current) {
        clipLayerRef.current.style.clipPath = `circle(${r.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
      }
    };

    const tick = () => {
      const ease = reducedMotion ? 1 : 0.16;
      const radiusEase = reducedMotion ? 1 : 0.2;

      currentPos.current.x += (targetPos.current.x - currentPos.current.x) * ease;
      currentPos.current.y += (targetPos.current.y - currentPos.current.y) * ease;
      currentRadius.current += (targetRadius.current - currentRadius.current) * radiusEase;

      applyVisuals();
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [radius, reducedMotion]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    targetPos.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleEnter = (e?: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (el && e) {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      currentPos.current = { x, y };
      targetPos.current = { x, y };
    } else if (el) {
      const rect = el.getBoundingClientRect();
      targetPos.current = { x: rect.width * 0.5, y: rect.height * 0.5 };
    }
    setIsHovered(true);
    onActiveChange?.(true);
  };

  const handleLeave = () => {
    setIsHovered(false);
    onActiveChange?.(false);
  };

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      aria-pressed={active}
      aria-label={`${text} revised to ${hoverText}. Hover or activate to inspect boundaries.`}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={() => handleEnter()}
      onBlur={handleLeave}
      onClick={onTogglePin}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTogglePin?.();
        }
      }}
      className={cn(
        'relative inline-grid max-w-full cursor-pointer items-center py-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-500/70',
        className
      )}
    >
      {/* Morphing warm amber circle */}
      <div
        ref={circleRef}
        aria-hidden="true"
        style={{
          width: circleSize,
          height: circleSize,
          backgroundColor: '#f59e0b',
          boxShadow: '0 0 24px rgba(245, 158, 11, 0.25)',
        }}
        className="pointer-events-none absolute left-0 top-0 rounded-full bg-amber-500 opacity-0 shadow-[0_0_24px_rgba(245,158,11,0.25)] transition-opacity duration-200 will-change-transform"
      />

      {/* Base muted strikethrough layer */}
      <span
        style={{
          gridArea: '1 / 1',
          color: '#71717a',
          textDecorationLine: 'line-through',
          textDecorationColor: 'rgba(245, 158, 11, 0.4)',
          textDecorationThickness: '1.5px',
        }}
        className={cn(
          SHARED_TYPE_CLASS,
          'col-start-1 row-start-1 text-zinc-500 line-through decoration-amber-500/40 decoration-[1.5px]'
        )}
      >
        {text}
      </span>

      {/* Revealed high-contrast revision layer masked identically to amber circle */}
      <span
        ref={clipLayerRef}
        aria-hidden={!isHovered && !active}
        style={{
          gridArea: '1 / 1',
          color: '#09090b',
          textDecorationLine: 'none',
          clipPath: 'circle(0px at 50% 50%)',
        }}
        className={cn(
          SHARED_TYPE_CLASS,
          'pointer-events-none relative z-10 col-start-1 row-start-1 font-semibold text-zinc-950 no-underline will-change-[clip-path]'
        )}
      >
        {hoverText}
      </span>
    </div>
  );
}

export default MagneticText;
