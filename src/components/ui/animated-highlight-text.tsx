import * as React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type Transition, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

type DrawContextValue = {
  hasDrawn: boolean;
  isHovered: boolean;
  reducedMotion: boolean;
};

const DrawContext = React.createContext<DrawContextValue>({
  hasDrawn: false,
  isHovered: false,
  reducedMotion: false,
});

export function useHighlightDraw() {
  return React.useContext(DrawContext);
}

/** Minimal SVG stroke primitive driven by parent Highlight's DrawContext. */
export function DrawnStroke({
  d,
  delay = 0,
}: {
  d: string;
  delay?: number;
}) {
  const { hasDrawn, isHovered, reducedMotion } = useHighlightDraw();
  const basePathRef = React.useRef<SVGPathElement>(null);
  const [dashLength, setDashLength] = React.useState(48);

  React.useLayoutEffect(() => {
    const pathEl = basePathRef.current;
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;
    const total = Math.ceil(pathEl.getTotalLength()) + 2;
    if (Number.isFinite(total) && total > 0) {
      setDashLength(total);
    }
  }, [d]);

  const strokeTransition: Transition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.48, delay, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] };

  return (
    <>
      {/* Resting visible amber silhouette */}
      <path ref={basePathRef} d={d} stroke="rgba(245, 158, 11, 0.58)" strokeWidth={1.6} />
      {/* Active one-shot animated stroke draw in #f59e0b via DrawContext */}
      {(hasDrawn || isHovered) && (
        <motion.path
          d={d}
          stroke="#f59e0b"
          strokeWidth={1.85}
          strokeDasharray={dashLength}
          initial={
            reducedMotion
              ? { strokeDashoffset: 0, opacity: 1 }
              : { strokeDashoffset: dashLength, opacity: 0.45 }
          }
          animate={{ strokeDashoffset: 0, opacity: 1 }}
          transition={strokeTransition}
        />
      )}
    </>
  );
}

function StrokeIconShell({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        display: 'inline-block',
        width: '0.95em',
        height: '0.95em',
        marginLeft: '0.28em',
        marginRight: '0.06em',
        verticalAlign: '-0.14em',
      }}
      className="inline-block size-[0.95em] align-[-0.14em]"
    >
      {children}
    </svg>
  );
}

/** Minimal CPU/chip icon for memory discipline in C (MEM-SAFE). */
export function ChipStrokeIcon() {
  return (
    <StrokeIconShell>
      <DrawnStroke d="M4.5 4.5h7v7h-7z" />
      <DrawnStroke d="M6.5 6.5h3v3h-3z" delay={0.08} />
      <DrawnStroke
        d="M6.5 2v2.5M9.5 2v2.5M6.5 11.5V14M9.5 11.5V14M2 6.5h2.5M2 9.5h2.5M11.5 6.5H14M11.5 9.5H14"
        delay={0.14}
      />
    </StrokeIconShell>
  );
}

/** Minimal lock icon for transaction locking in PostgreSQL (ACID-LOCK). */
export function LockStrokeIcon() {
  return (
    <StrokeIconShell>
      <DrawnStroke d="M3.5 7.5h9v6h-9z" />
      <DrawnStroke d="M5.5 7.5V5.2a2.5 2.5 0 0 1 5 0v2.3" delay={0.08} />
      <DrawnStroke d="M8 10v1.5" delay={0.16} />
    </StrokeIconShell>
  );
}

/** Minimal circuit-breaker shield/alert icon for clean failure modes (FAIL-CLOSED). */
export function BreakerStrokeIcon() {
  return (
    <StrokeIconShell>
      <DrawnStroke d="M8 2L13 4.2V8c0 3.1-2.1 5.2-5 6-2.9-.8-5-2.9-5-6V4.2L8 2z" />
      <DrawnStroke d="M8 5.4v3.2M8 10.8h.01" delay={0.12} />
    </StrokeIconShell>
  );
}

/** Minimal bounding-box / layers icon for MCP tool boundaries (MCP-GUARD). */
export function BoundaryLayersStrokeIcon() {
  return (
    <StrokeIconShell>
      <DrawnStroke d="M8 2.2L13.5 5 8 7.8 2.5 5 8 2.2z" />
      <DrawnStroke d="M2.5 8L8 10.8 13.5 8" delay={0.08} />
      <DrawnStroke d="M2.5 11L8 13.8 13.5 11" delay={0.16} />
    </StrokeIconShell>
  );
}

export interface HighlightProps {
  children: React.ReactNode;
  icon?: React.ReactNode;
  badge?: string;
  externalActive?: boolean;
  className?: string;
}

export function Highlight({
  children,
  icon,
  badge,
  externalActive = false,
  className,
}: HighlightProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const [isHovered, setIsHovered] = React.useState(false);
  const [hasDrawn, setHasDrawn] = React.useState(false);
  const [tooltipCoords, setTooltipCoords] = React.useState<{ x: number; y: number } | null>(null);

  const resolveLineRect = (clientX: number | undefined, el: HTMLSpanElement) => {
    const rects = el.getClientRects();
    if (rects.length === 0) return el.getBoundingClientRect();
    if (clientX === undefined) return rects[0];
    return (
      Array.from(rects).find((r) => clientX >= r.left - 8 && clientX <= r.right + 8) || rects[0]
    );
  };

  const activate = (clientX: number | undefined, el: HTMLSpanElement | null) => {
    setIsHovered(true);
    setHasDrawn(true);
    if (!el) return;
    const rect = resolveLineRect(clientX, el);
    setTooltipCoords({
      x: clientX !== undefined ? clientX : rect.left + rect.width * 0.5,
      y: rect.top,
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLSpanElement>) => {
    if (!isHovered) return;
    const rects = e.currentTarget.getClientRects();
    let lineTop = e.currentTarget.getBoundingClientRect().top;
    if (rects.length > 0) {
      for (const r of Array.from(rects)) {
        if (e.clientY >= r.top - 4 && e.clientY <= r.bottom + 4) {
          lineTop = r.top;
          break;
        }
      }
    }
    setTooltipCoords({ x: e.clientX, y: lineTop });
  };

  const handleLeave = React.useCallback(() => {
    setIsHovered(false);
    setTooltipCoords(null);
  }, []);

  React.useEffect(() => {
    if (!isHovered) return undefined;
    const onScroll = () => handleLeave();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHovered, handleLeave]);

  const ctxValue = React.useMemo(
    () => ({ hasDrawn, isHovered, reducedMotion }),
    [hasDrawn, isHovered, reducedMotion]
  );

  const highlightStyle: React.CSSProperties = {
    WebkitBoxDecorationBreak: 'clone',
    boxDecorationBreak: 'clone',
    paddingLeft: '2px',
    paddingRight: '2px',
    paddingTop: '1px',
    paddingBottom: '1px',
    borderRadius: '3px',
    fontWeight: 500,
    transition: 'background-color 180ms ease, color 180ms ease, border-color 180ms ease',
    ...(isHovered
      ? {
          color: '#fcd34d',
          backgroundColor: 'rgba(245, 158, 11, 0.16)',
          borderBottom: '1.5px solid rgba(251, 191, 36, 0.85)',
        }
      : externalActive
        ? {
            color: '#fef3c7',
            backgroundColor: 'rgba(245, 158, 11, 0.08)',
            borderBottom: '1.5px solid rgba(245, 158, 11, 0.7)',
          }
        : {
            color: '#f4f4f5',
            backgroundColor: 'transparent',
            borderBottom: '1px solid rgba(245, 158, 11, 0.4)',
          }),
  };

  const tooltipTransition: Transition = reducedMotion
    ? { duration: 0 }
    : { duration: 0.16, ease: 'easeOut' };

  return (
    <DrawContext.Provider value={ctxValue}>
      <span
        tabIndex={0}
        onMouseEnter={(e) => activate(e.clientX, e.currentTarget)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleLeave}
        onFocus={(e) => activate(undefined, e.currentTarget)}
        onBlur={handleLeave}
        style={highlightStyle}
        className={cn(
          'relative inline cursor-default focus:outline-none',
          className
        )}
      >
        <span>{children}</span>
        {icon && <span className="inline-block whitespace-nowrap">{icon}</span>}

        {typeof document !== 'undefined' &&
          createPortal(
            <AnimatePresence>
              {isHovered && badge && tooltipCoords && (
                <span
                  aria-hidden="true"
                  style={{
                    position: 'fixed',
                    left: `${tooltipCoords.x}px`,
                    top: `${tooltipCoords.y - 8}px`,
                    transform: 'translate(-50%, -100%)',
                    zIndex: 9999,
                    pointerEvents: 'none',
                  }}
                >
                  <motion.span
                    key={badge}
                    role="tooltip"
                    initial={reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 4, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 2, scale: 0.97 }}
                    transition={tooltipTransition}
                    style={{
                      display: 'inline-block',
                      whiteSpace: 'nowrap',
                      backgroundColor: 'rgba(9, 9, 11, 0.96)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      color: '#fbbf24',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                      fontSize: '10px',
                      fontWeight: 500,
                      letterSpacing: '0.15em',
                      textTransform: 'uppercase',
                      boxShadow: '0 10px 25px rgba(0, 0, 0, 0.75)',
                    }}
                  >
                    {badge}
                  </motion.span>
                </span>
              )}
            </AnimatePresence>,
            document.body
          )}
      </span>
    </DrawContext.Provider>
  );
}

export interface AnimatedHighlightTextProps {
  children: React.ReactNode;
  className?: string;
}

export function AnimatedHighlightText({ children, className }: AnimatedHighlightTextProps) {
  return <p className={cn(className)}>{children}</p>;
}

export default AnimatedHighlightText;
