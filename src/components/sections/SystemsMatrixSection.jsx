import { useState } from 'react';
import { FLAGSHIP_SYSTEMS } from '../../data/portfolioData';
import ScrollStack from '../ui/ScrollStack';
import ProjectCaseStudyModal from './ProjectCaseStudyModal';

export default function SystemsMatrixSection({ onSelectSystem }) {
  const [detailItem, setDetailItem] = useState(null);

  return (
    <section
      id="systems"
      className="relative z-20 scroll-mt-16 overflow-x-clip border-b border-[#2B2620] bg-transparent"
    >
      <div className="relative w-full px-6 pt-24 md:px-12 xl:px-20">
        {/* Soft radial dark scrim ensuring static contrast behind left-side typography */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-10 bottom-0"
          style={{
            background:
              'radial-gradient(ellipse 58% 120% at 22% 58%, rgba(5, 5, 6, 0.85) 0%, rgba(5, 5, 6, 0.45) 48%, transparent 80%)',
          }}
        />

        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 border-b border-[#2B2620] pb-8">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D9822B]">
              03 / Flagship Systems &amp; Deployments
            </span>
            <h2 className="mt-2 font-display text-5xl leading-none text-[#F7F5F0] sm:text-6xl">
              Systems Stack
            </h2>
          </div>
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9C8F7E]">
            Production Systems
          </div>
        </div>
      </div>

      <ScrollStack
        items={FLAGSHIP_SYSTEMS}
        scrollLength={0.68}
        peek={24}
        scaleStep={0.06}
        blur={4}
        dim={0.34}
        smooth={0.16}
        depth={3}
        cardWidth={960}
        borderRadius={20}
        showProgress
        showCounter
        onIndexChange={onSelectSystem}
        onOpenDetail={setDetailItem}
      />

      <ProjectCaseStudyModal item={detailItem} onClose={() => setDetailItem(null)} />
    </section>
  );
}
