import { useCallback, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { PHILOSOPHY, TECHNICAL_ARSENAL } from '../../data/portfolioData';
import { GlowCard, GlowCardGrid } from '../ui/glow-card-grid';
import {
  AnimatedHighlightText,
  BoundaryLayersStrokeIcon,
  BreakerStrokeIcon,
  ChipStrokeIcon,
  Highlight,
  LockStrokeIcon,
} from '@/components/ui/animated-highlight-text';
import { MagneticText } from '@/components/ui/morphing-cursor';
import SpotlightGrid from '../ui/spotlight-grid';
import TiltedIconDock from '../ui/tilted-icon-dock';

const STANCE_BORDER_GLOW =
  'radial-gradient(280px circle at var(--card-x) var(--card-y), rgba(217, 130, 43, 0.25), rgba(110, 56, 17, 0.1) 48%, transparent 78%)';
const STANCE_SURFACE_SHEEN =
  'radial-gradient(320px circle at var(--card-x) var(--card-y), rgba(217, 130, 43, 0.05), rgba(110, 56, 17, 0.02) 45%, transparent 72%)';

export default function PhilosophySection() {
  const sectionRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [inspectorPinned, setInspectorPinned] = useState(false);
  const [inspectorHovered, setInspectorHovered] = useState(false);

  const inspectorActive = inspectorPinned || inspectorHovered;
  const toggleInspector = useCallback(() => setInspectorPinned((prev) => !prev), []);

  return (
    <div id="philosophy" className="relative z-20 scroll-mt-16 border-b border-white/10">
      <section
        id="stance"
        ref={sectionRef}
        className="relative overflow-hidden py-28 lg:py-36"
      >
        {/* Scoped Spotlight Dot-Matrix Backdrop strictly inside #stance */}
        <SpotlightGrid containerRef={sectionRef} />

        <div className="relative z-10 mx-auto max-w-[1380px] px-6 lg:px-12">
          {/* Top Editorial Split wrapped in pointer-tracked GlowCardGrid */}
          <GlowCardGrid className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Stance & Second-Draft Correction Column */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.45 }}
              className="self-start lg:col-span-5"
            >
              <GlowCard
                cornerTicks
                borderGradient={STANCE_BORDER_GLOW}
                surfaceSheen={STANCE_SURFACE_SHEEN}
                surfaceClassName="bg-[#121110]/[0.9] p-6 sm:p-7"
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#D9822B]">
                  02 / ENGINEERING STANCE
                </span>
                <h2 className="mt-3 font-display text-6xl uppercase leading-[0.95] tracking-[-0.02em] text-[#F7F5F0] sm:text-7xl">
                  {PHILOSOPHY.heading}
                </h2>

                {/* Frameless Magnetic Revision Reveal + Touch Fallback */}
                <div className="mt-6">
                  <div className="mb-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#9C8F7E]">
                    <span
                      aria-hidden="true"
                      className={`inline-block h-1.5 w-1.5 rounded-full bg-amber-500 ${reducedMotion ? '' : 'animate-pulse'
                        }`}
                    />
                    <span>EDITORIAL REVISION</span>
                  </div>

                  {/* Desktop interactive magnetic morphing cursor */}
                  <MagneticText
                    text="SHIP FAST, FIX IN PROD"
                    hoverText="→ BOUND THE FAILURE FIRST"
                    circleSize={184}
                    active={inspectorPinned}
                    onActiveChange={setInspectorHovered}
                    onTogglePin={toggleInspector}
                    className="hidden lg:inline-grid"
                  />

                  {/* Mobile / touch fallback (< lg) */}
                  <button
                    type="button"
                    onClick={toggleInspector}
                    aria-pressed={inspectorPinned}
                    className="flex flex-col items-start gap-1 text-left focus:outline-none lg:hidden"
                  >
                    <span className="font-mono text-lg font-medium uppercase tracking-[0.08em] text-zinc-500 line-through decoration-amber-500/40 decoration-[1.5px] sm:text-xl">
                      SHIP FAST, FIX IN PROD
                    </span>
                    <span className="font-mono text-lg font-semibold uppercase tracking-[0.08em] text-[#F5C982] no-underline sm:text-xl">
                      &rarr; BOUND THE FAILURE FIRST
                    </span>
                  </button>
                </div>
              </GlowCard>
            </motion.div>

            {/* Right Narrative Column inside pointer-tracked GlowCard */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="lg:col-span-7"
            >
              <GlowCard
                cornerTicks
                borderGradient={STANCE_BORDER_GLOW}
                surfaceSheen={STANCE_SURFACE_SHEEN}
                surfaceClassName="bg-[#121110]/[0.88] p-6 sm:p-8"
              >
                <div className="space-y-6">
                  <AnimatedHighlightText className="max-w-[62ch] font-sans text-[17px] leading-[1.68] text-[#D8D1C7]">
                    Code runs where the boundaries hold. Most builds optimize for surface features first; I focus on{' '}
                    <Highlight
                      badge="MEM-SAFE"
                      icon={<ChipStrokeIcon />}
                      externalActive={inspectorActive}
                    >
                      memory discipline in C
                    </Highlight>
                    ,{' '}
                    <Highlight
                      badge="ACID-LOCK"
                      icon={<LockStrokeIcon />}
                      externalActive={inspectorActive}
                    >
                      transaction locking in PostgreSQL
                    </Highlight>
                    ,{' '}
                    <Highlight
                      badge="FAIL-CLOSED"
                      icon={<BreakerStrokeIcon />}
                      externalActive={inspectorActive}
                    >
                      clean failure modes
                    </Highlight>
                    , and{' '}
                    <Highlight
                      badge="MCP-GUARD"
                      icon={<BoundaryLayersStrokeIcon />}
                      externalActive={inspectorActive}
                    >
                      tight tool boundaries in multi-agent and MCP workflows
                    </Highlight>
                    .
                  </AnimatedHighlightText>

                  <p className="max-w-[62ch] font-sans text-[17px] leading-[1.68] text-[#D8D1C7]">
                    {PHILOSOPHY.paragraphs[1]}
                  </p>
                </div>

                <div className="mt-8 border-t border-[#2B2620] pt-6">
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#F5C982]">
                    {PHILOSOPHY.closingStatement}
                  </p>
                </div>
              </GlowCard>
            </motion.div>
          </GlowCardGrid>

          {/* Lower Half: Existing Single-Row Tilted Overlapping Icon Docks wrapped in GlowCardGrid */}
          <div className="mt-20">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#2B2620] pb-4">
              <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#F7F5F0]">
                ENGINEERING PRIMITIVES &amp; TECHNICAL ARSENAL
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9C8F7E]">
                PRIMITIVE DOCKS
              </span>
            </div>

            <GlowCardGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TECHNICAL_ARSENAL.map((group) => (
                <GlowCard
                  key={group.category}
                  className="min-w-0"
                  surfaceClassName="bg-[#121110]/[0.94] px-3.5 py-4 xl:px-4 xl:py-5"
                >
                  <article className="flex h-full min-w-0 flex-col">
                    <div className="flex items-center justify-between gap-2 border-b border-[#2B2620] pb-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full shadow-[0_0_8px_currentColor]"
                          style={{ backgroundColor: group.accent, color: group.accent }}
                        />
                        <h3
                          className="truncate font-mono text-[9.5px] uppercase tracking-[0.06em] xl:text-[10.5px] xl:tracking-[0.09em]"
                          style={{ color: group.accent }}
                          title={`${group.code} / ${group.category}`}
                        >
                          {group.code} / {group.category}
                        </h3>
                      </div>

                      <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-[#9C8F7E]">
                        {String(group.items.length).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex flex-1 items-center justify-center pt-1">
                      <TiltedIconDock items={group.items} />
                    </div>
                  </article>
                </GlowCard>
              ))}
            </GlowCardGrid>
          </div>
        </div>
      </section>
    </div>
  );
}
