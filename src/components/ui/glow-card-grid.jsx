import { useEffect, useRef } from 'react';

/**
 * Pointer-tracked Glow Card Grid container.
 * Tracks pointer movement across the grid via rAF and updates local CSS variables
 * (--card-x, --card-y) on every child [data-glow-card] so borders glow smoothly
 * near the cursor without React re-renders.
 */
export function GlowCardGrid({ children, className = '' }) {
  const gridRef = useRef(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return undefined;

    let rafId = null;
    let clientX = -9999;
    let clientY = -9999;
    let isInside = false;

    const updateCards = () => {
      rafId = null;
      const cards = grid.querySelectorAll('[data-glow-card]');
      cards.forEach((card) => {
        if (!isInside) {
          card.style.setProperty('--card-x', '-999px');
          card.style.setProperty('--card-y', '-999px');
          card.style.setProperty('--card-glow', '0');
          return;
        }
        const rect = card.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        card.style.setProperty('--card-x', `${x}px`);
        card.style.setProperty('--card-y', `${y}px`);
        card.style.setProperty('--card-glow', '1');
      });
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateCards);
      }
    };

    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      clientX = e.clientX;
      clientY = e.clientY;
      isInside = true;
      schedule();
    };

    const onLeave = () => {
      isInside = false;
      schedule();
    };

    grid.addEventListener('pointermove', onMove, { passive: true });
    grid.addEventListener('pointerleave', onLeave, { passive: true });

    return () => {
      grid.removeEventListener('pointermove', onMove);
      grid.removeEventListener('pointerleave', onLeave);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div ref={gridRef} className={className}>
      {children}
    </div>
  );
}

const DEFAULT_BORDER_GRADIENT =
  'radial-gradient(280px circle at var(--card-x) var(--card-y), rgba(245, 201, 130, 0.72), rgba(217, 130, 43, 0.36) 45%, transparent 78%)';
const DEFAULT_SURFACE_SHEEN =
  'radial-gradient(320px circle at var(--card-x) var(--card-y), rgba(217, 130, 43, 0.09), rgba(110, 56, 17, 0.04) 45%, transparent 72%)';

const CORNER_TICK_POSITIONS = [
  '-left-[3px] -top-[3px]',
  '-right-[3px] -top-[3px]',
  '-bottom-[3px] -left-[3px]',
  '-bottom-[3px] -right-[3px]',
];

/**
 * Individual pointer-illuminated Glow Card shell.
 * Keeps content overflow-visible so child tooltips (like TiltedIconDock) never clip,
 * while clipping background & hairline border gradients strictly to rounded corners.
 */
export function GlowCard({
  children,
  className = '',
  surfaceClassName = 'bg-[#090D14]/[0.86]',
  cornerTicks = false,
  borderGradient = DEFAULT_BORDER_GRADIENT,
  surfaceSheen = DEFAULT_SURFACE_SHEEN,
}) {
  return (
    <div
      data-glow-card=""
      style={{
        '--card-x': '-999px',
        '--card-y': '-999px',
        '--card-glow': '0',
      }}
      className={`group relative rounded-2xl p-[1px] ${className}`}
    >
      {/* Delicate 6px #2B2620 architectural crosshair ticks (opt-in for Stance cards) */}
      {cornerTicks &&
        CORNER_TICK_POSITIONS.map((pos, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className={`pointer-events-none absolute z-20 h-[6px] w-[6px] ${pos}`}
          >
            <span className="absolute left-0 top-1/2 h-px w-[6px] -translate-y-1/2 bg-[#2B2620]" />
            <span className="absolute left-1/2 top-0 h-[6px] w-px -translate-x-1/2 bg-[#2B2620]" />
          </span>
        ))}

      {/* Static subtle base hairline border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl border border-[#2B2620]"
      />

      {/* Pointer-tracked glowing 1px border ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl p-[1px] transition-opacity duration-300"
        style={{
          opacity: 'var(--card-glow)',
          background: borderGradient,
          WebkitMask:
            'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* Inner card surface + soft internal pointer sheen */}
      <div
        className={`relative flex h-full w-full flex-col rounded-[15px] backdrop-blur-[18px] ${surfaceClassName}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[15px] transition-opacity duration-300"
          style={{
            opacity: 'var(--card-glow)',
            background: surfaceSheen,
          }}
        />
        <div className="relative z-10 flex h-full flex-col">{children}</div>
      </div>
    </div>
  );
}
