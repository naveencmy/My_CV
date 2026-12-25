import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';

/**
 * Live animated Editorial Second-Draft strikethrough & deterministic revision loop.
 * Types the first-draft phrase, slashes it with a crimson ink strike, then types
 * the deterministic engineering revision in cyan—repeating cleanly while in view.
 */
export default function SecondDraftText({
  draft = 'SHIP FAST, FIX IN PROD',
  revision = 'BOUND THE FAILURE FIRST',
  badge = 'DETERMINISTIC STATE',
  className = '',
  inspectorActive = false,
  inspectorPinned = false,
  onToggleInspector,
  onHoverInspector,
}) {
  const containerRef = useRef(null);
  const inView = useInView(containerRef, { amount: 0.3 });
  const reducedMotion = useReducedMotion();

  // phase: 'draft' | 'strike' | 'rewrite' | 'hold'
  const [phase, setPhase] = useState(() => (reducedMotion ? 'hold' : 'draft'));
  const [draftLen, setDraftLen] = useState(() => (reducedMotion ? draft.length : 0));
  const [revLen, setRevLen] = useState(() => (reducedMotion ? revision.length : 0));
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setPhase('hold');
      setDraftLen(draft.length);
      setRevLen(revision.length);
      return undefined;
    }
    if (!inView) return undefined;

    let cancelled = false;
    const timers = [];
    const wait = (ms, fn) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(id);
    };

    setPhase('draft');
    setDraftLen(0);
    setRevLen(0);

    const DRAFT_STEP = 34;
    const REV_STEP = 30;
    const draftDuration = draft.length * DRAFT_STEP;
    const revDuration = revision.length * REV_STEP;

    // 1. Type out draft character-by-character
    for (let i = 1; i <= draft.length; i += 1) {
      wait(140 + i * DRAFT_STEP, () => setDraftLen(i));
    }

    // 2. Strike through draft cleanly
    const strikeAt = 140 + draftDuration + 280;
    wait(strikeAt, () => setPhase('strike'));

    // 3. Begin typing deterministic revision
    const rewriteAt = strikeAt + 520;
    wait(rewriteAt, () => setPhase('rewrite'));
    for (let j = 1; j <= revision.length; j += 1) {
      wait(rewriteAt + j * REV_STEP, () => setRevLen(j));
    }

    // 4. Hold resolved state cleanly, then replay cycle
    const holdAt = rewriteAt + revDuration + 120;
    wait(holdAt, () => setPhase('hold'));
    wait(holdAt + 3800, () => setCycle((c) => c + 1));

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [inView, reducedMotion, draft, revision, cycle]);

  const isStruck = phase === 'strike' || phase === 'rewrite' || phase === 'hold';
  const showRevision = phase === 'rewrite' || phase === 'hold';

  return (
    <div
      ref={containerRef}
      onClick={() => {
        if (!reducedMotion) setCycle((c) => c + 1);
      }}
      title="Click block to replay revision sequence"
      className={`inline-flex max-w-full cursor-pointer flex-col gap-2.5 rounded-xl border border-[#2B2620] bg-[#050506]/90 px-4 py-3.5 backdrop-blur-md transition-colors duration-200 hover:border-[#D9822B]/35 ${className}`}
    >
      <button
        type="button"
        aria-pressed={inspectorPinned}
        aria-label="Inspect failure boundaries inside Engineering Stance narrative"
        onClick={(e) => {
          e.stopPropagation();
          onToggleInspector?.();
        }}
        onMouseEnter={() => onHoverInspector?.(true)}
        onMouseLeave={() => onHoverInspector?.(false)}
        onFocus={() => onHoverInspector?.(true)}
        onBlur={() => onHoverInspector?.(false)}
        className="group/pill flex w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-md text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D9822B]"
      >
        <span
          className={`inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors duration-200 ${
            inspectorActive ? 'text-[#F5C982]' : 'text-[#9C8F7E] group-hover/pill:text-[#F7F5F0]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
              inspectorActive
                ? 'bg-[#F5C982] shadow-[0_0_8px_rgba(245,201,130,0.85)]'
                : phase === 'hold' || phase === 'rewrite'
                  ? 'bg-[#D9822B] shadow-[0_0_8px_rgba(217,130,43,0.75)]'
                  : phase === 'strike'
                    ? 'bg-[#6E3811] shadow-[0_0_8px_rgba(110,56,17,0.8)]'
                    : 'animate-pulse bg-[#D9822B]'
            }`}
          />
          <span>EDITORIAL REVISION</span>
        </span>

        <span
          className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-all duration-200 ${
            inspectorActive
              ? 'border-[#D9822B] bg-[#D9822B]/20 text-[#F5C982] shadow-[0_0_12px_rgba(217,130,43,0.25)]'
              : showRevision
                ? 'border-[#D9822B]/45 bg-[#D9822B]/12 text-[#F5C982] group-hover/pill:border-[#D9822B]/75'
                : 'border-[#2B2620] bg-[#121110] text-[#9C8F7E] group-hover/pill:border-[#D9822B]/50 group-hover/pill:text-[#F5C982]'
          }`}
        >
          {badge}
        </span>
      </button>

      {/* Fixed-height two-line block guarantees zero layout jump during live typing */}
      <div className="flex flex-col gap-1.5">
        {/* Line 1: Struck-through first draft */}
        <div className="min-h-[1.35rem]">
          <span className="relative inline-block font-mono text-xs uppercase tracking-[0.12em] text-[#9C8F7E] sm:text-sm">
            <span>{draft.slice(0, draftLen)}</span>
            {phase === 'draft' && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-[0.95em] w-[2px] translate-y-[2px] animate-pulse bg-[#9C8F7E]"
              />
            )}
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ scaleX: isStruck ? 1 : 0, opacity: isStruck ? 1 : 0 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              style={{ transformOrigin: 'left center' }}
              className="absolute left-[-3px] right-[-3px] top-1/2 h-[2px] -translate-y-1/2 -rotate-[1.2deg] bg-[#D9822B] shadow-[0_0_10px_rgba(217,130,43,0.65)]"
            />
          </span>
        </div>

        {/* Line 2: Deterministic engineering replacement */}
        <div className="min-h-[1.35rem]">
          <span
            className={`inline-flex items-baseline gap-2 font-mono text-xs font-medium uppercase tracking-[0.14em] transition-opacity duration-200 sm:text-sm ${
              showRevision ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="text-[#D9822B]" aria-hidden="true">
              &rarr;
            </span>
            <span className="text-[#F5C982]">
              {revision.slice(0, revLen)}
              {(phase === 'rewrite' || phase === 'hold') && (
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-[0.95em] w-[2px] translate-y-[2px] animate-pulse bg-[#D9822B]"
                />
              )}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
