'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface LaunchBadgeProps {
  href?: string;
  label?: string;
  title?: string;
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
 * Reusable holographic 3D tilt launch verification badge modeled after AwardBadge.
 * Uses perspective(700px) + matrix3d() and mixBlendMode="overlay" masked to rx="10".
 */
export function LaunchBadge({
  href = 'https://websitelaunches.com/site/naveencmy.dev',
  label = 'PUBLIC LAUNCH RECORD',
  title = 'Established online Dec 2026',
  className,
}: LaunchBadgeProps) {
  const rawId = React.useId();
  const safeId = React.useMemo(() => rawId.replace(/[^a-zA-Z0-9_-]/g, ''), [rawId]);
  const clipId = `launch-badge-clip-${safeId}`;
  const holoGradId = `launch-badge-holo-${safeId}`;
  const gleamGradId = `launch-badge-gleam-${safeId}`;

  const [hovered, setHovered] = React.useState(false);
  const [transform, setTransform] = React.useState(IDENTITY_TRANSFORM);
  const [transition, setTransition] = React.useState('transform 320ms cubic-bezier(0.22, 1, 0.36, 1)');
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
      aria-label={`${title} — Public launch record for naveencmy.dev`}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: reducedMotion ? undefined : transform,
        transition: reducedMotion ? undefined : transition,
        transformStyle: 'preserve-3d',
      }}
      className={cn(
        'group relative inline-block select-none rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10b981]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506]',
        className
      )}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={255}
        height={55}
        viewBox="0 0 255 55"
        fill="none"
        className="block h-auto w-[220px] sm:w-[255px]"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0.5" y="0.5" width="254" height="54" rx="10" />
          </clipPath>

          <linearGradient id={holoGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
            <stop offset="32%" stopColor="#f5c982" stopOpacity="0.55" />
            <stop offset="65%" stopColor="#38bdf8" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.42" />
          </linearGradient>

          <radialGradient
            id={gleamGradId}
            cx={`${sheenOffset.x}%`}
            cy={`${sheenOffset.y}%`}
            r="65%"
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="45%" stopColor="#f5c982" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Matte Obsidian Base Card */}
        <rect
          x="0.5"
          y="0.5"
          width="254"
          height="54"
          rx="10"
          fill="#0b0e14"
          stroke={hovered ? '#3f3f46' : '#27272a'}
          strokeWidth="1"
        />

        {/* Subtle Emerald Verified Sprout / Launch Icon */}
        <g transform="translate(13, 12)">
          <rect
            x="0.5"
            y="0.5"
            width="30"
            height="30"
            rx="7"
            fill="#10b981"
            fillOpacity="0.1"
            stroke="#10b981"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          <path
            d="M15.5 23.5V15.5M15.5 15.5C15.5 11.8 18.4 9.5 22 9.5C22 13.1 19.6 15.5 15.5 15.5ZM15.5 17.5C15.5 14.3 12.9 12.2 9.5 12.2C9.5 15.4 11.8 17.5 15.5 17.5Z"
            stroke="#10b981"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Metadata & Title */}
        <text
          x="55"
          y="22"
          fill="#94a3b8"
          fontSize="9"
          fontWeight="600"
          letterSpacing="1.25"
          fontFamily="JetBrains Mono, ui-monospace, monospace"
        >
          {label}
        </text>
        <text
          x="55"
          y="39"
          fill="#f8fafc"
          fontSize="14"
          fontWeight="700"
          letterSpacing="-0.2"
          fontFamily="Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
        >
          {title}
        </text>

        {/* Masked Holographic Overlay Sheen */}
        <g clipPath={`url(#${clipId})`} style={{ mixBlendMode: 'overlay' }}>
          <rect
            x="-40"
            y="-18"
            width="335"
            height="91"
            fill={`url(#${holoGradId})`}
            opacity={hovered ? 0.55 : 0.14}
            className="launch-badge-holo-anim transition-opacity duration-300"
          />
          <rect
            x="0"
            y="0"
            width="255"
            height="55"
            fill={`url(#${gleamGradId})`}
            opacity={hovered ? 0.85 : 0}
            className="transition-opacity duration-200"
          />
        </g>
      </svg>
    </a>
  );
}

export default LaunchBadge;
