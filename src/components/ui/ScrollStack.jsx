import { useEffect, useRef, useState } from 'react';
import ProjectActionButtons from './ProjectActionButtons';

/**
 * ScrollStack component (pure JS + Tailwind) matching React Bits Pro Scroll Stack mechanics:
 * Cards stack smoothly upward from below and previous cards peek, scale down, dim, and blur away as you scroll.
 */
export default function ScrollStack({
  items = [],
  scrollLength = 0.85,
  peek = 26,
  scaleStep = 0.065,
  blur = 4,
  dim = 0.34,
  smooth = 0.16,
  depth = 3,
  cardWidth = 1040,
  cardHeight = 0.68,
  borderRadius = 22,
  showProgress = true,
  showCounter = true,
  onIndexChange,
  onOpenDetail,
  className = '',
}) {
  const containerRef = useRef(null);
  const progressRef = useRef(0);
  const targetRef = useRef(0);
  const lastReportedIdx = useRef(-1);

  const [scrollPos, setScrollPos] = useState(0);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  const count = items.length;

  useEffect(() => {
    let rafId = null;
    const updateSize = () => {
      rafId = null;
      const docW = document.documentElement?.clientWidth || window.innerWidth || 1280;
      const docH = window.innerHeight || 800;
      setViewport({
        w: Math.min(window.innerWidth || docW, docW),
        h: docH,
      });
    };
    const scheduleSize = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(updateSize);
    };
    scheduleSize();
    window.addEventListener('resize', scheduleSize, { passive: true });
    return () => {
      window.removeEventListener('resize', scheduleSize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (count <= 1) return undefined;

    let rafId = null;
    let layoutDirty = true;

    const tick = () => {
      rafId = null;
      if (layoutDirty) {
        layoutDirty = false;
        const el = containerRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
          const scrolled = Math.min(totalScrollable, Math.max(0, -rect.top));
          targetRef.current = (scrolled / totalScrollable) * (count - 1);
        }
      }

      const lerpFactor = smooth <= 0 ? 1 : Math.min(1, 1 - smooth * 4.5 + 0.12);
      const diff = targetRef.current - progressRef.current;
      if (Math.abs(diff) > 0.0005) {
        progressRef.current += diff * lerpFactor;
        setScrollPos(progressRef.current);

        const activeIdx = Math.max(0, Math.min(count - 1, Math.round(progressRef.current)));
        if (activeIdx !== lastReportedIdx.current) {
          lastReportedIdx.current = activeIdx;
          if (onIndexChange) onIndexChange(activeIdx);
        }
      }

      if (layoutDirty || Math.abs(targetRef.current - progressRef.current) > 0.0005) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const markDirty = () => {
      layoutDirty = true;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('scroll', markDirty, { passive: true });
    window.addEventListener('resize', markDirty, { passive: true });
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('scroll', markDirty);
      window.removeEventListener('resize', markDirty);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [count, onIndexChange, smooth]);

  const activeIdx = Math.max(0, Math.min(count - 1, Math.round(scrollPos)));
  const isMobileStack = viewport.w < 640;
  const availW = Math.max(280, viewport.w - (viewport.w >= 768 ? 96 : 32));
  const maxCardH = Math.max(280, Math.min(540, viewport.h - 220));
  const computedWidth = isMobileStack
    ? availW
    : Math.min(cardWidth, availW, Math.round(maxCardH * (16 / 9)));
  const bannerHeight = Math.round(computedWidth * (9 / 16));
  const hasMultiRow = Boolean(items[activeIdx]?.apkUrl || items[activeIdx]?.caseStudy);
  const computedHeight = isMobileStack ? bannerHeight + (hasMultiRow ? 228 : 186) : bannerHeight;
  const totalSectionVh = Math.max(140, Math.round(count * scrollLength * 100));

  return (
    <div
      ref={containerRef}
      style={{ height: `${totalSectionVh}vh` }}
      className={`relative w-full ${className}`}
    >
      <div className="sticky top-16 flex h-[calc(100vh-4rem)] w-full max-w-full flex-col items-center justify-center overflow-hidden px-4 md:px-10">
        <div
          className="relative w-full max-w-full"
          style={{
            width: `${computedWidth}px`,
            maxWidth: '100%',
            height: `${computedHeight}px`,
          }}
        >
          {items.map((item, idx) => {
            const delta = idx - scrollPos;

            // Hide cards far ahead or buried beyond depth
            if (delta < -(depth + 0.85) || delta > 1.08) {
              return null;
            }

            let translateY = 0;
            let scale = 1;
            let opacity = 1;
            let blurPx = 0;
            let dimAlpha = 0;

            if (delta > 0) {
              // Incoming card stays 100% solid opaque as it glides cleanly over the card below
              const p = Math.min(1, delta);
              translateY = p * (computedHeight * 1.15 + 32);
              scale = 1 - p * 0.025;
              opacity = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
            } else {
              // Covered card peeking upward, scaling down, dimming & blurring away
              const covered = Math.abs(delta);
              translateY = -covered * peek;
              scale = Math.max(0.65, 1 - covered * scaleStep);
              blurPx = Math.min(blur, covered * (blur / Math.max(1, depth - 0.5)));
              dimAlpha = Math.min(0.85, covered * dim);
              opacity = covered > depth ? Math.max(0, 1 - (covered - depth) * 1.4) : 1;
            }

            const isCurrent = idx === activeIdx;

            return (
              <article
                key={item.id || idx}
                style={{
                  zIndex: idx + 1,
                  borderRadius: `${borderRadius}px`,
                  opacity,
                  transform: `translate3d(0px, ${translateY}px, 0px) scale(${scale})`,
                  transformOrigin: 'top center',
                  filter: blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : 'none',
                  willChange: 'transform, opacity, filter',
                }}
                className="group absolute inset-0 flex w-full max-w-full flex-col overflow-hidden border border-[#2B2620] bg-[#121110] shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
              >
                {/* True 16:9 Aspect-Locked Banner Visual */}
                <div className={isMobileStack ? 'relative aspect-video w-full shrink-0 overflow-hidden' : 'relative h-full w-full overflow-hidden'}>
                  <img
                    src={item.image}
                    alt={
                      item.tagline
                        ? `${item.title} — ${item.tagline}`
                        : `${item.title} systems architecture showcase`
                    }
                    width={960}
                    height={540}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.02]"
                  />

                  {/* Bottom Readability Scrim on Desktop */}
                  {!isMobileStack && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(5,5,6,0.06) 0%, rgba(5,5,6,0.34) 48%, rgba(5,5,6,0.95) 100%)',
                      }}
                    />
                  )}
                </div>

                {/* Covered card dimming veil */}
                {dimAlpha > 0.01 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 bg-[#050506]"
                    style={{ opacity: dimAlpha }}
                  />
                )}

                {/* Top-Right Counter (e.g. 01/07) */}
                {showCounter && (
                  <div className="absolute right-4 top-3.5 z-10 rounded border border-[#2B2620]/80 bg-[#050506]/75 px-2 py-0.5 font-mono text-[11px] tracking-[0.12em] text-[#F7F5F0]/90 backdrop-blur-sm sm:right-5 sm:top-4">
                    {String(idx + 1).padStart(2, '0')}/{String(count).padStart(2, '0')}
                  </div>
                )}

                {/* Bottom Editorial Copy */}
                <div
                  className={
                    isMobileStack
                      ? 'relative z-10 flex min-w-0 w-full flex-1 flex-col justify-between gap-2.5 overflow-hidden border-t border-[#2B2620] bg-[#121110] p-4'
                      : 'absolute inset-x-0 bottom-0 z-10 flex min-w-0 flex-col justify-between gap-3 p-5 sm:flex-row sm:items-end sm:p-6'
                  }
                >
                  <div className="w-full min-w-0 max-w-xl">
                    <div
                      className="truncate font-mono text-[10.5px] uppercase tracking-[0.15em] sm:text-[11px]"
                      style={{ color: item.accent || '#D9822B' }}
                    >
                      {item.eyebrow}
                    </div>
                    <h3 className="mt-1 truncate font-sans text-xl font-semibold tracking-tight text-[#F7F5F0] sm:mt-1.5 sm:text-3xl">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#D8D1C7] sm:mt-2 sm:text-[15px]">
                      {item.body}
                    </p>
                  </div>

                  <div className="flex w-full min-w-0 flex-wrap items-center gap-2.5 md:w-auto md:shrink-0 md:flex-nowrap md:gap-3">
                    {isCurrent && (
                      <ProjectActionButtons item={item} onOpenDetail={onOpenDetail} />
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom Progress Rail */}
        {showProgress && (
          <div className="mt-5 flex w-full items-center justify-between gap-4" style={{ width: `${computedWidth}px`, maxWidth: '100%' }}>
            <div className="h-[2px] flex-1 bg-[#2B2620]">
              <div
                className="h-full bg-gradient-to-r from-[#6E3811] via-[#D9822B] to-[#F5C982] transition-all duration-150"
                style={{
                  width: `${count > 1 ? (scrollPos / (count - 1)) * 100 : 100}%`,
                }}
              />
            </div>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9C8F7E]">
              {String(activeIdx + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
