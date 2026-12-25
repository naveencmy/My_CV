import { useEffect, useRef } from 'react';

/**
 * Scoped pointer-reactive dot-matrix backdrop for Section 02.
 * Attaches passive listeners to the passed sectionRef and updates CSS vars via rAF
 * for zero React re-renders and clean teardown on unmount.
 */
export default function SpotlightGrid({ containerRef }) {
  const layerRef = useRef(null);

  useEffect(() => {
    const container = containerRef?.current;
    const layer = layerRef.current;
    if (!container || !layer) return undefined;

    let rafId = null;
    let nextX = -999;
    let nextY = -999;
    let active = false;

    const commit = () => {
      rafId = null;
      layer.style.setProperty('--spot-x', `${nextX}px`);
      layer.style.setProperty('--spot-y', `${nextY}px`);
      layer.style.setProperty('--spot-opacity', active ? '1' : '0');
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    const handleMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      nextX = e.clientX - rect.left;
      nextY = e.clientY - rect.top;
      active = true;
      schedule();
    };

    const handleLeave = () => {
      active = false;
      schedule();
    };

    container.addEventListener('pointermove', handleMove, { passive: true });
    container.addEventListener('pointerleave', handleLeave, { passive: true });

    return () => {
      container.removeEventListener('pointermove', handleMove);
      container.removeEventListener('pointerleave', handleLeave);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [containerRef]);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      style={{
        '--spot-x': '-999px',
        '--spot-y': '-999px',
        '--spot-opacity': '0',
      }}
    >
      {/* Base subtle warm-bronze obsidian dot-matrix */}
      <div
        className="absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(rgba(156, 143, 126, 0.24) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Pointer-revealed amber/gold dot-matrix */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: 'var(--spot-opacity)',
          backgroundImage:
            'radial-gradient(rgba(245, 201, 130, 0.65) 1.15px, transparent 1.15px)',
          backgroundSize: '24px 24px',
          WebkitMaskImage:
            'radial-gradient(320px circle at var(--spot-x) var(--spot-y), #000 0%, rgba(0,0,0,0.45) 45%, transparent 78%)',
          maskImage:
            'radial-gradient(320px circle at var(--spot-x) var(--spot-y), #000 0%, rgba(0,0,0,0.45) 45%, transparent 78%)',
        }}
      />

      {/* Soft ambient circular spotlight glow */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: 'var(--spot-opacity)',
          background:
            'radial-gradient(460px circle at var(--spot-x) var(--spot-y), rgba(217, 130, 43, 0.08), rgba(110, 56, 17, 0.03) 42%, transparent 72%)',
        }}
      />
    </div>
  );
}
