'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface LaunchBadgeProps {
  href?: string;
  badgeSrc?: string;
  alt?: string;
  ariaLabel?: string;
  className?: string;
}

const IDENTITY_TRANSFORM =
  'perspective(700px) matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)';

function buildTiltMatrix3d(rxDeg: number, ryDeg: number, scale = 1.025): string {
  const rx = (rxDeg * Math.PI) / 180;
  const ry = (ryDeg * Math.PI) / 180;
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);

  const m00 = (cy * scale).toFixed(5);
  const m01 = (sy * sx * scale).toFixed(5);
  const m02 = (sy * cx).toFixed(5);
  const m11 = (cx * scale).toFixed(5);
  const m12 = (-sx).toFixed(5);
  const m20 = (-sy * scale).toFixed(5);
  const m21 = (cy * sx * scale).toFixed(5);
  const m22 = (cy * cx).toFixed(5);

  return `perspective(700px) matrix3d(${m00}, 0, ${m20}, 0, ${m01}, ${m11}, ${m21}, 0, ${m02}, ${m12}, ${m22}, 0, 0, 0, 0, 1)`;
}

/**
 * Reusable holographic 3D tilt Website Launches badge wrapping the official verified SVG embed
 * with zero-CLS explicit dimensions (255x55), lazy loading, and reduced-motion guards.
 */
export function LaunchBadge({
  href = 'https://websitelaunches.com/site/naveencmy.dev',
  badgeSrc = 'https://websitelaunches.com/badge/naveencmy.dev.svg',
  alt = 'Established online - Public launch record',
  ariaLabel = 'Established online Dec 2026 - Public launch record for naveencmy.dev',
  className,
}: LaunchBadgeProps) {
  const [hovered, setHovered] = React.useState(false);
  const [transform, setTransform] = React.useState(IDENTITY_TRANSFORM);
  const [transition, setTransition] = React.useState(
    'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
  );
  const [sheenOffset, setSheenOffset] = React.useState({ x: 50, y: 50 });
  const [reducedMotion, setReducedMotion] = React.useState(false);

  const settleTimerRef = React.useRef<number | null>(null);
  const resetTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => {
      mq.removeEventListener?.('change', sync);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  const clearTimers = () => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    clearTimers();
    setHovered(true);
    if (reducedMotion) return;
    setTransition('transform 150ms ease-out');
    settleTimerRef.current = window.setTimeout(() => {
      setTransition('transform 45ms linear');
      settleTimerRef.current = null;
    }, 150);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    setTransform(buildTiltMatrix3d(-ny * 10, nx * 13, 1.025));
    setSheenOffset({
      x: Math.round(((nx + 1) / 2) * 100),
      y: Math.round(((ny + 1) / 2) * 100),
    });
  };

  const handleMouseLeave = () => {
    clearTimers();
    setHovered(false);
    setSheenOffset({ x: 50, y: 50 });
    if (reducedMotion) {
      setTransform(IDENTITY_TRANSFORM);
      return;
    }
    setTransition('transform 380ms cubic-bezier(0.22, 1, 0.36, 1)');
    setTransform(IDENTITY_TRANSFORM);
    resetTimerRef.current = window.setTimeout(() => {
      setTransition('transform 320ms cubic-bezier(0.22, 1, 0.36, 1)');
      resetTimerRef.current = null;
    }, 380);
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: reducedMotion ? undefined : transform,
        transition: reducedMotion ? undefined : transition,
        transformStyle: 'preserve-3d',
      }}
      className={cn(
        'group relative inline-block select-none overflow-hidden rounded-[10px] border border-[#27272a] bg-[#0b0e14] transition-colors duration-200 hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506]',
        className
      )}
    >
      <img
        src={badgeSrc}
        alt={alt}
        width={255}
        height={55}
        loading="lazy"
        decoding="async"
        className="block h-auto w-[220px] sm:w-[255px]"
      />

      {/* Holographic overlay sheen clipped strictly inside rounded-[10px] */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]"
        style={{ mixBlendMode: 'overlay' }}
      >
        <span
          className={cn(
            'launch-badge-holo-anim absolute -inset-x-10 -inset-y-4 transition-opacity duration-300',
            hovered ? 'opacity-55' : 'opacity-15'
          )}
          style={{
            background:
              'linear-gradient(115deg, rgba(16,185,129,0.45) 0%, rgba(245,201,130,0.55) 35%, rgba(56,189,248,0.48) 68%, rgba(167,139,250,0.42) 100%)',
          }}
        />
        <span
          className={cn(
            'absolute inset-0 transition-opacity duration-200',
            hovered ? 'opacity-85' : 'opacity-0'
          )}
          style={{
            background: `radial-gradient(circle 120px at ${sheenOffset.x}% ${sheenOffset.y}%, rgba(255,255,255,0.65) 0%, rgba(245,201,130,0.22) 45%, transparent 100%)`,
          }}
        />
      </span>
    </a>
  );
}

export default LaunchBadge;
