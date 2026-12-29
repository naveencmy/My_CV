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
  'whitespace-nowrap font-mono text-[13px] min-[400px]:text-sm sm:text-lg lg:text-[17px] xl:text-[22px] font-medium tracking-[0.06em] sm:tracking-[0.08em] uppercase leading-tight select-none';

/**
 * Frameless magnetic reveal text component.
 * Renders a clipped dark-ink revision layer locked 1:1 atop a warm amber morphing circle
 * so desktop pointer hover, mobile touch drag/tap, and a one-time mobile scroll sweep
 * reveal the deterministic mindset cleanly inside its overflow-hidden bounds.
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
  const [isSweeping, setIsSweeping] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [isCompact, setIsCompact] = React.useState(false);

  const currentPos = React.useRef({ x: 0, y: 0 });
  const targetPos = React.useRef({ x: 0, y: 0 });
  const currentRadius = React.useRef(0);
  const targetRadius = React.useRef(0);
  const rafRef = React.useRef<number | null>(null);
  const sweepRafRef = React.useRef<number | null>(null);
  const sweepHoldTimerRef = React.useRef<number | null>(null);
  const hasSweptRef = React.useRef(false);
  const touchDraggedRef = React.useRef(false);
  const touchStartRef = React.useRef({ x: 0, y: 0 });

  const effectiveDiameter = isCompact ? Math.min(circleSize, 138) : circleSize;
  const radius = effectiveDiameter / 2;

  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener?.('change', syncMotion);

    const syncCompact = () => {
      setIsCompact(window.innerWidth < 640);
    };
    syncCompact();
    window.addEventListener('resize', syncCompact, { passive: true });

    return () => {
      mq.removeEventListener?.('change', syncMotion);
      window.removeEventListener('resize', syncCompact);
    };
  }, []);

  React.useEffect(() => {
    targetRadius.current = isHovered || active || isSweeping ? radius : 0;
  }, [isHovered, active, isSweeping, radius]);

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

  const cancelSweep = React.useCallback(() => {
    if (sweepRafRef.current !== null) {
      window.cancelAnimationFrame(sweepRafRef.current);
      sweepRafRef.current = null;
    }
    if (sweepHoldTimerRef.current !== null) {
      window.clearTimeout(sweepHoldTimerRef.current);
      sweepHoldTimerRef.current = null;
    }
    setIsSweeping(false);
  }, []);

  // One-time automatic sweep on touch/mobile when scrolled into view
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined' || reducedMotion) return undefined;

    const isMobileOrTouch =
      window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 1024;
    if (!isMobileOrTouch) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || hasSweptRef.current) return;
        hasSweptRef.current = true;
        observer.disconnect();

        const rect = el.getBoundingClientRect();
        const width = Math.max(120, rect.width);
        const cy = rect.height * 0.5;
        const startX = width * 0.08;
        const endX = width * 0.92;

        currentPos.current = { x: startX, y: cy };
        targetPos.current = { x: startX, y: cy };
        setIsSweeping(true);
        onActiveChange?.(true);

        const startTime = performance.now();
        const duration = 1350;

        const step = (now: number) => {
          const p = Math.min(1, (now - startTime) / duration);
          const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          targetPos.current = {
            x: startX + (endX - startX) * eased,
            y: cy,
          };
          if (p < 1) {
            sweepRafRef.current = window.requestAnimationFrame(step);
          } else {
            sweepRafRef.current = null;
            sweepHoldTimerRef.current = window.setTimeout(() => {
              setIsSweeping(false);
              onActiveChange?.(false);
              sweepHoldTimerRef.current = null;
            }, 350);
          }
        };

        sweepRafRef.current = window.requestAnimationFrame(step);
      },
      { threshold: 0.45 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelSweep();
    };
  }, [cancelSweep, onActiveChange, reducedMotion]);

  const updateTargetFromClient = (clientX: number, clientY: number, snap = false) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    if (snap) {
      currentPos.current = { x, y };
    }
    targetPos.current = { x, y };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    updateTargetFromClient(e.clientX, e.clientY);
  };

  const handleEnter = (e?: React.MouseEvent<HTMLDivElement>) => {
    cancelSweep();
    if (e) {
      updateTargetFromClient(e.clientX, e.clientY, true);
    } else if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      targetPos.current = { x: rect.width * 0.5, y: rect.height * 0.5 };
    }
    setIsHovered(true);
    onActiveChange?.(true);
  };

  const handleLeave = () => {
    setIsHovered(false);
    onActiveChange?.(false);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    cancelSweep();
    touchDraggedRef.current = false;
    touchStartRef.current = { x: e.clientX, y: e.clientY };
    updateTargetFromClient(e.clientX, e.clientY, true);
    setIsHovered(true);
    onActiveChange?.(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    const dx = Math.abs(e.clientX - touchStartRef.current.x);
    const dy = Math.abs(e.clientY - touchStartRef.current.y);
    if (dx > 6 || dy > 6) {
      touchDraggedRef.current = true;
    }
    updateTargetFromClient(e.clientX, e.clientY);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (touchDraggedRef.current) {
      setIsHovered(false);
      onActiveChange?.(false);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    cancelSweep();
    touchDraggedRef.current = true;
    updateTargetFromClient(touch.clientX, touch.clientY);
    setIsHovered(true);
    onActiveChange?.(true);
  };

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      aria-pressed={active}
      aria-label={`${text} revised to ${hoverText}. Hover, drag, or tap to inspect boundaries.`}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onTouchMove={handleTouchMove}
      onFocus={() => handleEnter()}
      onBlur={handleLeave}
      onClick={() => {
        if (touchDraggedRef.current) {
          touchDraggedRef.current = false;
          return;
        }
        onTogglePin?.();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTogglePin?.();
        }
      }}
      style={{ touchAction: 'pan-y' }}
      className={cn(
        'relative inline-grid max-w-full cursor-pointer items-center overflow-hidden py-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-amber-500/70',
        className
      )}
    >
      {/* Morphing warm amber circle */}
      <div
        ref={circleRef}
        aria-hidden="true"
        style={{
          width: effectiveDiameter,
          height: effectiveDiameter,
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
        aria-hidden={!isHovered && !active && !isSweeping}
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
