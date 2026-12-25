import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalGlyph } from '../common/Glyphs';

function sampleDominantRgb(imgEl) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 18;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(imgEl, 0, 0, 24, 18);
    const data = ctx.getImageData(0, 0, 24, 18).data;

    let bestR = 0;
    let bestG = 240;
    let bestB = 255;
    let bestScore = -1;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const score = sat * 2.2 + (lum > 0.15 && lum < 0.85 ? 0.5 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestR = r;
        bestG = g;
        bestB = b;
      }
    }
    return `rgb(${bestR}, ${bestG}, ${bestB})`;
  } catch {
    return null;
  }
}

function hexToRgbString(hex = '#FFB46B') {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Floating 3D Gradient Carousel without outer box chrome.
 * Driven by vertical scroll (up/down), pointer drag, click-to-center, and keyboard arrows.
 */
export default function GradientCarousel({
  items = [],
  className = '',
  maxRotationDegrees = 28,
  maxDepthPx = 140,
  minScale = 0.92,
  cardGap = 28,
  frictionFactor = 0.9,
  wheelSensitivity = 0.65,
  dragSensitivity = 1.0,
  gradientIntensity = 0.5,
  onCardChange,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [virtualPos, setVirtualPos] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [cardWidth, setCardWidth] = useState(440);
  const [sampledColors, setSampledColors] = useState({});

  const stageRef = useRef(null);
  const posRef = useRef(0);
  const velRef = useRef(0);
  const targetRef = useRef(null);
  const isDraggingRef = useRef(false);
  const lastXRef = useRef(0);
  const dragDistRef = useRef(0);
  const rafRef = useRef(null);

  const count = items.length;

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect?.width;
      if (width > 0) {
        const nextWidth = Math.max(260, Math.min(460, Math.round(width) - 56));
        setCardWidth((prev) => (prev === nextWidth ? prev : nextWidth));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stepWidth = cardWidth + cardGap;

  const snapTo = useCallback(
    (index) => {
      if (count === 0) return;
      const clamped = Math.max(0, Math.min(count - 1, index));
      targetRef.current = clamped;
      velRef.current = 0;
      setActiveIndex(clamped);
      if (onCardChange) onCardChange(clamped, items[clamped]);
    },
    [count, items, onCardChange]
  );

  // Physics loop for momentum decay and smooth center snapping
  useEffect(() => {
    let lastTime = performance.now();

    const tick = (now) => {
      const dt = Math.min(32, now - lastTime) / 16.667;
      lastTime = now;

      if (!isDraggingRef.current) {
        if (targetRef.current !== null) {
          const diff = targetRef.current - posRef.current;
          posRef.current += diff * Math.min(1, 0.16 * dt);
          if (Math.abs(diff) < 0.001) {
            posRef.current = targetRef.current;
            targetRef.current = null;
          }
          setVirtualPos(posRef.current);
        } else if (Math.abs(velRef.current) > 0.0008) {
          posRef.current += velRef.current * dt;
          velRef.current *= Math.pow(frictionFactor, dt);

          if (posRef.current < 0) {
            posRef.current = 0;
            velRef.current = 0;
          } else if (posRef.current > count - 1) {
            posRef.current = count - 1;
            velRef.current = 0;
          }

          setVirtualPos(posRef.current);
          const nearest = Math.max(0, Math.min(count - 1, Math.round(posRef.current)));
          setActiveIndex((prev) => {
            if (prev !== nearest && onCardChange) {
              onCardChange(nearest, items[nearest]);
            }
            return nearest;
          });
        } else {
          const nearest = Math.max(0, Math.min(count - 1, Math.round(posRef.current)));
          const diff = nearest - posRef.current;
          if (Math.abs(diff) > 0.002) {
            posRef.current += diff * Math.min(1, 0.14 * dt);
            setVirtualPos(posRef.current);
          }
        }
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [count, frictionFactor, items, onCardChange]);

  // Non-passive wheel listener: vertical scroll up/down advances/rewinds cards cleanly,
  // releasing back to page scroll at the first and last card boundaries.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || count <= 1) return undefined;

    const handleWheel = (e) => {
      const primaryDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(primaryDelta) < 1) return;

      const atStartScrollingUp = posRef.current <= 0.02 && primaryDelta < 0;
      const atEndScrollingDown = posRef.current >= count - 1.02 && primaryDelta > 0;
      if (atStartScrollingUp || atEndScrollingDown) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      targetRef.current = null;

      const deltaCards = (primaryDelta * wheelSensitivity) / stepWidth;
      posRef.current = Math.max(0, Math.min(count - 1, posRef.current + deltaCards));
      velRef.current = deltaCards * 0.48;
      setVirtualPos(posRef.current);

      const nearest = Math.max(0, Math.min(count - 1, Math.round(posRef.current)));
      setActiveIndex((prev) => {
        if (prev !== nearest && onCardChange) {
          onCardChange(nearest, items[nearest]);
        }
        return nearest;
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [count, items, onCardChange, stepWidth, wheelSensitivity]);

  const handlePointerDown = (e) => {
    if (e.target.closest('a')) return;
    isDraggingRef.current = true;
    targetRef.current = null;
    velRef.current = 0;
    lastXRef.current = e.clientX;
    dragDistRef.current = 0;
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    dragDistRef.current += Math.abs(dx);

    const deltaCards = (-dx * dragSensitivity) / stepWidth;
    posRef.current = Math.max(-0.25, Math.min(count - 0.75, posRef.current + deltaCards));
    velRef.current = deltaCards * 0.85;
    setVirtualPos(posRef.current);

    const nearest = Math.max(0, Math.min(count - 1, Math.round(posRef.current)));
    setActiveIndex(nearest);
  };

  const handlePointerUp = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (posRef.current < 0) snapTo(0);
    else if (posRef.current > count - 1) snapTo(count - 1);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      snapTo(activeIndex + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      snapTo(activeIndex - 1);
    }
  };

  const activeItem = items[activeIndex] || items[0];
  const activeColor =
    sampledColors[activeIndex] || hexToRgbString(activeItem?.accent || '#FFB46B');

  const cardHeight = Math.round(cardWidth * 0.706);

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="3D Credentials Carousel"
      className={`relative w-full focus:outline-none ${className}`}
    >
      {/* Subtle ambient tint behind the floating cards from active card image */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-[78%] -translate-y-1/2 transition-colors duration-700"
        style={{
          background: `linear-gradient(90deg, transparent 4%, ${activeColor
            .replace('rgb(', 'rgba(')
            .replace(')', `, ${gradientIntensity * 0.24})`)} 50%, transparent 96%)`,
        }}
      />

      {/* Open Floating 3D Perspective Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative z-10 flex w-full cursor-grab select-none items-center justify-center overflow-hidden py-8 active:cursor-grabbing"
        style={{
          height: `${cardHeight + 76}px`,
          perspective: '1250px',
        }}
      >
        <div
          className="relative flex items-center justify-center"
          style={{
            width: `${cardWidth}px`,
            height: `${cardHeight}px`,
            transformStyle: 'preserve-3d',
          }}
        >
          {items.map((item, idx) => {
            const offset = idx - virtualPos;
            const absOffset = Math.abs(offset);
            if (absOffset > 3.2) return null;

            const clampedDist = Math.min(1, absOffset / 2);
            const rotateY = Math.max(-maxRotationDegrees, Math.min(maxRotationDegrees, -offset * 16));
            const translateZ = -clampedDist * maxDepthPx;
            const scale = 1 - clampedDist * (1 - minScale);
            const translateX = offset * stepWidth * 0.92;
            const opacity = Math.max(0.28, 1 - absOffset * 0.26);
            const zIndex = Math.round(50 - absOffset * 10);
            const isHovered = hoveredIdx === idx;

            return (
              <article
                key={item.code}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                onClick={() => {
                  if (dragDistRef.current < 8) {
                    snapTo(idx);
                  }
                }}
                tabIndex={0}
                style={{
                  width: `${cardWidth}px`,
                  height: `${cardHeight}px`,
                  zIndex,
                  opacity,
                  transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                  transition: isDraggingRef.current ? 'none' : 'opacity 250ms ease',
                }}
                className="group absolute left-0 top-0 cursor-pointer overflow-hidden rounded-xl border border-[#2B2620] bg-[#121110] focus:outline-none"
              >
                {/* Clean Certificate / Badge Image Only (always uncropped) */}
                <img
                  src={item.imagePath}
                  alt={`${item.title} - ${item.issuer}`}
                  width={cardWidth}
                  height={cardHeight}
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                  onLoad={(e) => {
                    const rgb = sampleDominantRgb(e.currentTarget);
                    if (rgb) {
                      setSampledColors((prev) => ({ ...prev, [idx]: rgb }));
                    }
                  }}
                  className="h-full w-full bg-[#050506] object-contain p-1.5 transition-transform duration-500 group-hover:scale-[1.02] sm:p-2"
                />

                {/* Details Shown Strictly On Hover / Focus */}
                <div
                  className={`absolute inset-0 z-20 flex flex-col justify-between bg-[#07080A]/95 p-6 transition-opacity duration-300 ${
                    isHovered ? 'opacity-100' : 'pointer-events-none opacity-0'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono text-[10px] uppercase tracking-[0.16em]"
                        style={{ color: item.accent }}
                      >
                        {item.code} / {item.kind}
                      </span>
                      <span className="border border-white/[0.14] bg-[#0B0D11] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#8A94A6]">
                        {item.tag}
                      </span>
                    </div>

                    <h3 className="mt-3 text-base font-medium leading-snug text-[#F3F4F6] sm:text-lg">
                      {item.title}
                    </h3>
                    <div className="mt-1 font-mono text-[11px] text-[#8A94A6]">{item.issuer}</div>

                    <ul className="mt-4 space-y-2 border-t border-white/[0.08] pt-3">
                      {item.highlights.map((line, hIdx) => (
                        <li
                          key={hIdx}
                          className="flex items-start gap-2.5 text-xs leading-relaxed text-[#D1D5DB]"
                        >
                          <span
                            className="mt-1.5 h-1.5 w-1.5 shrink-0"
                            style={{ backgroundColor: item.accent }}
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A94A6]">
                      {item.verifyUrl
                        ? 'Online Verification Available'
                        : item.pdfPath
                          ? 'Original PDF Verified'
                          : 'Google Cloud Skill Badge'}
                    </span>
                    {item.verifyUrl ? (
                      <a
                        href={item.verifyUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex cursor-pointer items-center gap-1.5 border border-[#FFB46B]/60 bg-[#080712] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#FFB46B] transition-colors duration-200 hover:bg-[#FFB46B] hover:text-[#030308]"
                      >
                        <span>Verify Certificate</span>
                        <ExternalGlyph className="h-3 w-3" />
                      </a>
                    ) : item.pdfPath ? (
                      <a
                        href={item.pdfPath}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex cursor-pointer items-center gap-1.5 border border-[#2FE0FF]/60 bg-[#080712] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#2FE0FF] transition-colors duration-200 hover:bg-[#2FE0FF] hover:text-[#030308]"
                      >
                        <span>Open PDF</span>
                        <ExternalGlyph className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="border border-[#FFB46B]/50 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#FFB46B]">
                        Verified
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
