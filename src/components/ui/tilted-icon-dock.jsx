import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { TechDockIcon } from './tech-dock-icons';

const INFLUENCE_RADIUS = 110;
const SPRING_CONFIG = { stiffness: 360, damping: 26, mass: 0.55 };
const TOOLTIP_SPRING = { stiffness: 440, damping: 32, mass: 0.45 };
const REST_IDLE_X = -9999;

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function DockTile({
  item,
  idx,
  isActive,
  pointerX,
  centerX,
  reducedMotion,
  slotRef,
  onFocusTile,
  onBlurRow,
  onTapTile,
}) {
  const baseTilt = item.tilt ?? (idx % 2 === 0 ? -3.5 : 3.2);

  const scaleRaw = useTransform(pointerX, (px) => {
    if (px < -1000) return 1;
    const dist = Math.abs(px - centerX);
    if (dist >= INFLUENCE_RADIUS) return 1;
    const t = 1 - dist / INFLUENCE_RADIUS;
    const eased = t * t * (3 - 2 * t);
    return 1 + (reducedMotion ? 0.14 : 0.3) * eased;
  });

  const rotateRaw = useTransform(pointerX, (px) => {
    if (px < -1000) return baseTilt;
    const dist = Math.abs(px - centerX);
    if (dist >= INFLUENCE_RADIUS) return baseTilt;
    const t = 1 - dist / INFLUENCE_RADIUS;
    const eased = t * t * (3 - 2 * t);
    return baseTilt * (1 - eased);
  });

  const yRaw = useTransform(pointerX, (px) => {
    if (reducedMotion || px < -1000) return 0;
    const dist = Math.abs(px - centerX);
    if (dist >= INFLUENCE_RADIUS) return 0;
    const t = 1 - dist / INFLUENCE_RADIUS;
    const eased = t * t * (3 - 2 * t);
    return -9 * eased;
  });

  const xRaw = useTransform(pointerX, (px) => {
    if (reducedMotion || px < -1000) return 0;
    const delta = centerX - px;
    if (Math.abs(delta) > 170) return 0;
    const u = delta / 86;
    return 38 * u * Math.exp(-u * u * 2.3);
  });

  const scale = useSpring(scaleRaw, SPRING_CONFIG);
  const rotate = useSpring(rotateRaw, SPRING_CONFIG);
  const y = useSpring(yRaw, SPRING_CONFIG);
  const x = useSpring(xRaw, SPRING_CONFIG);

  const brandColor = item.color || '#D9822B';

  return (
    <div
      ref={slotRef}
      className="relative -ml-2.5 shrink-0 first:ml-0 lg:-ml-3.5 xl:-ml-3"
      style={{ zIndex: isActive ? 40 : 10 + idx }}
    >
      <motion.button
        type="button"
        aria-label={item.label}
        onFocus={() => onFocusTile(idx)}
        onBlur={onBlurRow}
        onClick={(e) => {
          e.stopPropagation();
          onTapTile(idx);
        }}
        style={{
          scale,
          rotate,
          x,
          y,
          borderColor: isActive ? hexToRgba(brandColor, 0.85) : 'rgba(255, 255, 255, 0.14)',
          boxShadow: isActive
            ? `0 12px 24px rgba(0, 0, 0, 0.72), 0 0 18px ${hexToRgba(brandColor, 0.36)}`
            : '0 6px 14px rgba(0, 0, 0, 0.55)',
        }}
        className="flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-[11px] border bg-[#191714] transition-colors duration-150 focus:outline-none sm:h-11 sm:w-11 sm:rounded-[12px] lg:h-9 lg:w-9 lg:rounded-[10px] xl:h-11 xl:w-11 xl:rounded-[12px]"
      >
        <TechDockIcon
          id={item.id}
          skillIcon={item.skillIcon}
          label={item.label}
          color={brandColor}
          className="h-full w-full"
        />
      </motion.button>
    </div>
  );
}

/**
 * Interactive pointer-driven tilted overlapping icon dock.
 * Tracks horizontal pointer position continuously on the row container (no flicker)
 * and glides a shared floating tooltip over the closest primitive.
 */
export default function TiltedIconDock({ items = [] }) {
  const reducedMotion = useReducedMotion();
  const rowRef = useRef(null);
  const slotRefs = useRef([]);
  const centersRef = useRef([]);
  const activeIdxRef = useRef(null);

  const [centers, setCenters] = useState(() => items.map((_, i) => i * 32 + 20));
  const [activeIdx, setActiveIdx] = useState(null);

  const pointerX = useMotionValue(REST_IDLE_X);
  const tooltipTargetX = useMotionValue(0);
  const tooltipX = useSpring(tooltipTargetX, TOOLTIP_SPRING);

  const measureCenters = useCallback(() => {
    const measured = items.map((_, i) => {
      const slot = slotRefs.current[i];
      if (!slot) return i * 32 + 20;
      return slot.offsetLeft + slot.offsetWidth / 2;
    });
    const prev = centersRef.current;
    const changed =
      prev.length !== measured.length || measured.some((val, idx) => val !== prev[idx]);
    if (changed) {
      centersRef.current = measured;
      setCenters(measured);
    }
  }, [items]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;

    if (typeof ResizeObserver !== 'undefined') {
      let rafId = null;
      const ro = new ResizeObserver(() => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(measureCenters);
      });
      ro.observe(row);
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }

    const rafId = window.requestAnimationFrame(measureCenters);
    return () => window.cancelAnimationFrame(rafId);
  }, [measureCenters]);

  const setFocusedIndex = useCallback(
    (idx) => {
      activeIdxRef.current = idx;
      setActiveIdx(idx);
      const targetCenter = centersRef.current[idx];
      if (typeof targetCenter === 'number') {
        tooltipTargetX.set(targetCenter);
      }
    },
    [tooltipTargetX]
  );

  const updateFromClientX = useCallback(
    (clientX) => {
      const row = rowRef.current;
      if (!row) return;
      const rect = row.getBoundingClientRect();
      const localX = clientX - rect.left;
      pointerX.set(localX);

      let bestIdx = 0;
      let bestDist = Infinity;
      const cList = centersRef.current;
      for (let i = 0; i < cList.length; i += 1) {
        const d = Math.abs(localX - cList[i]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      if (bestIdx !== activeIdxRef.current) {
        setFocusedIndex(bestIdx);
      }
    },
    [pointerX, setFocusedIndex]
  );

  const clearHover = useCallback(() => {
    pointerX.set(REST_IDLE_X);
    activeIdxRef.current = null;
    setActiveIdx(null);
  }, [pointerX]);

  const handleFocusTile = useCallback(
    (idx) => {
      const center = centersRef.current[idx];
      if (typeof center === 'number') {
        pointerX.set(center);
      }
      setFocusedIndex(idx);
    },
    [pointerX, setFocusedIndex]
  );

  const handleTapTile = useCallback(
    (idx) => {
      if (activeIdxRef.current === idx) {
        clearHover();
      } else {
        handleFocusTile(idx);
      }
    },
    [clearHover, handleFocusTile]
  );

  const activeItem = activeIdx !== null ? items[activeIdx] : null;

  return (
    <div className="relative flex w-full justify-center pb-2 pt-11">
      <div
        ref={rowRef}
        onPointerMove={(e) => {
          if (e.pointerType !== 'touch') {
            updateFromClientX(e.clientX);
          }
        }}
        onPointerLeave={clearHover}
        className="relative inline-flex items-center"
      >
        {/* Single Shared Gliding Tooltip */}
        <AnimatePresence>
          {activeItem && (
            <motion.div
              key="dock-tooltip"
              initial={{ opacity: 0, y: 6, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.94 }}
              transition={{ duration: 0.14 }}
              style={{ x: tooltipX }}
              className="pointer-events-none absolute -top-11 left-0 z-50"
            >
              <div className="-translate-x-1/2 whitespace-nowrap rounded-md border border-[#D9822B]/45 bg-[#121110]/95 px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.06em] text-[#F7F5F0] shadow-[0_10px_28px_rgba(0,0,0,0.85)] backdrop-blur-md sm:text-[11px]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: activeItem.color || '#D9822B' }}
                  />
                  <span>{activeItem.label}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-[#D9822B]/45 bg-[#121110]"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {items.map((item, idx) => (
          <DockTile
            key={item.id || item.label}
            item={item}
            idx={idx}
            isActive={activeIdx === idx}
            pointerX={pointerX}
            centerX={centers[idx] ?? idx * 32 + 20}
            reducedMotion={reducedMotion}
            slotRef={(el) => {
              slotRefs.current[idx] = el;
            }}
            onFocusTile={handleFocusTile}
            onBlurRow={(e) => {
              if (rowRef.current && !rowRef.current.contains(e.relatedTarget)) {
                clearHover();
              }
            }}
            onTapTile={handleTapTile}
          />
        ))}
      </div>
    </div>
  );
}
