import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloseGlyph } from '../common/Glyphs';
import ProjectActionButtons from '../ui/ProjectActionButtons';

const VIEWS = [
  { id: 'hero', label: 'Hero (16:9)' },
  { id: 'mobile', label: 'Mobile (4:5)' },
  { id: 'flex', label: 'Why & Before/After' },
  { id: 'arch', label: 'AWS Architecture' },
];

export default function ProjectCaseStudyModal({ item, onClose }) {
  const [activeView, setActiveView] = useState('hero');

  useEffect(() => {
    setActiveView('hero');
  }, [item?.id]);

  useEffect(() => {
    if (!item) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [item, onClose]);

  if (!item || !item.caseStudy) return null;

  const { caseStudy } = item;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} Case Study`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#050506]/90 p-3 backdrop-blur-md sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#2B2620] bg-[#121110] text-[#F7F5F0] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
      >
        {/* Top Modal Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2B2620] bg-[#050506]/85 px-5 py-3.5 sm:px-7">
          <div className="flex flex-wrap items-center gap-2.5">
            {item.badge && (
              <span className="rounded border border-[#D9822B]/60 bg-[#D9822B]/15 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5C982]">
                {item.badge}
              </span>
            )}
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#9C8F7E]">
              {item.role}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close case study modal"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#2B2620] bg-[#121110] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#9C8F7E] transition-colors hover:border-[#D9822B] hover:text-[#F7F5F0]"
          >
            <span>Close</span>
            <CloseGlyph className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Scrollable Case-Study Body */}
        <div className="overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {/* Title & Primary Action Links */}
          <div className="flex flex-col justify-between gap-4 border-b border-[#2B2620] pb-5 lg:flex-row lg:items-end">
            <div>
              <h2 className="font-display text-4xl leading-none tracking-tight text-[#F7F5F0] sm:text-5xl">
                {item.title}
              </h2>
              <p className="mt-2 font-sans text-base text-[#D8D1C7] sm:text-lg">
                {item.tagline}
              </p>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#D9822B]">
                {item.context}
              </p>
            </div>

            <ProjectActionButtons item={item} showCaseStudy={false} />
          </div>

          {/* Interactive Case-Study Slide Deck Switcher */}
          <div className="mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#9C8F7E]">
                Interactive Visuals &amp; Architecture Deck
              </span>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="FogLine Case Study Slides">
                {VIEWS.map((tab) => {
                  const isActive = activeView === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveView(tab.id)}
                      className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                        isActive
                          ? 'border-[#D9822B] bg-[#D9822B]/20 text-[#F5C982]'
                          : 'border-[#2B2620] bg-[#050506] text-[#9C8F7E] hover:border-[#D9822B]/50 hover:text-[#F7F5F0]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Slide Viewport */}
            <div className="overflow-hidden rounded-xl border border-[#2B2620] bg-[#050506]">
              {activeView === 'hero' && (
                <div className="aspect-video w-full">
                  <img
                    src={item.image}
                    alt={`${item.title} 16:9 New Delhi live rail transfer radar showcase`}
                    width={960}
                    height={540}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              )}

              {activeView === 'mobile' && item.mobileImage && (
                <div className="flex flex-col items-center justify-center gap-4 bg-[#050506] p-4 sm:flex-row sm:p-6">
                  <div className="aspect-[4/5] w-full max-w-[340px] overflow-hidden rounded-xl border border-[#2B2620]">
                    <img
                      src={item.mobileImage}
                      alt={`${item.title} 4:5 vertical Capacitor mobile preview`}
                      width={340}
                      height={425}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                  <div className="max-w-sm space-y-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D9822B]">
                      CAPACITOR ANDROID / iOS SHELL
                    </span>
                    <h3 className="font-sans text-xl font-semibold text-[#F7F5F0]">
                      Native Mobile Ergonomics
                    </h3>
                    <p className="text-sm leading-relaxed text-[#D8D1C7]">
                      Packaged as an installable Android <code className="font-mono text-[#F5C982]">.apk</code> with native StatusBar, SplashScreen, haptic tab feedback, safe-area inset guards, and GPU-accelerated Peek/Half/Full bottom sheets.
                    </p>
                  </div>
                </div>
              )}

              {activeView === 'flex' && (
                <div className="grid gap-5 p-4 sm:p-6">
                  {/* Why We Built FogLine */}
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#F5C982]">
                      WHY WE BUILT FOGLINE
                    </span>
                    <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                      {caseStudy.whyReasons.map((reason) => (
                        <div
                          key={reason.label}
                          className="rounded-lg border border-[#2B2620] bg-[#121110] p-3.5"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#9C8F7E]">
                              {reason.label}
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#D9822B]">
                              {reason.metric}
                            </span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-[#D8D1C7]">
                            {reason.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Before vs After: Engineering Flex */}
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D9822B]">
                      BEFORE VS. AFTER: ENGINEERING FLEX
                    </span>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {caseStudy.beforeAfter.map((row) => (
                        <div
                          key={row.dimension}
                          className="rounded-lg border border-[#2B2620] bg-[#121110] p-3.5"
                        >
                          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5C982]">
                            {row.dimension}
                          </div>
                          <div className="mt-1.5 text-xs text-[#9C8F7E] line-through decoration-[#6E3811]">
                            Before: {row.before}
                          </div>
                          <div className="mt-1 text-xs font-medium text-[#F7F5F0]">
                            After: {row.after}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeView === 'arch' && item.architectureImage && (
                <div className="flex flex-col items-center justify-center bg-[#050506] p-3 sm:p-5">
                  <img
                    src={item.architectureImage}
                    alt={`${item.title} Animated AWS Serverless Architecture`}
                    width={980}
                    height={440}
                    loading="lazy"
                    decoding="async"
                    className="max-h-[420px] w-full rounded-lg object-contain"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Problem -> What We Built */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#2B2620] bg-[#050506]/80 p-4">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#D9822B]">
                01 / The Problem
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#D8D1C7]">
                {caseStudy.problem}
              </p>
            </div>
            <div className="rounded-xl border border-[#2B2620] bg-[#050506]/80 p-4">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#F5C982]">
                02 / What We Built
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#D8D1C7]">
                {caseStudy.whatWeBuilt}
              </p>
            </div>
          </div>

          {/* Key Engineering Highlights */}
          <div className="mt-5 rounded-xl border border-[#2B2620] bg-[#050506]/80 p-4 sm:p-5">
            <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#D9822B]">
              03 / Key Engineering Highlights
            </div>
            <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {caseStudy.highlights.map((h) => (
                <li
                  key={h.title}
                  className="rounded-lg border border-[#2B2620]/80 bg-[#121110] p-3"
                >
                  <div className="text-sm font-semibold text-[#F7F5F0]">{h.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#9C8F7E]">{h.detail}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Full Tech Stack Badges */}
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#2B2620] pt-4">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C8F7E]">
              Stack:
            </span>
            {item.stack.map((tech) => (
              <span
                key={tech}
                className="rounded border border-[#2B2620] bg-[#050506] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#D8D1C7]"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
