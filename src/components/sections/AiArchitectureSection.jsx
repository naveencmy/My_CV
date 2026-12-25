import { AI_ARCHITECTURE_PILLARS } from '../../data/portfolioData';
import CertificateCarousel from './CertificateCarousel';

export default function AiArchitectureSection() {
  return (
    <section
      id="architecture"
      className="relative z-20 scroll-mt-16 border-b border-[#2B2620] bg-transparent"
    >
      <div className="w-full px-6 pt-24 md:px-12 xl:px-20">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#2B2620] pb-8">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D9822B]">
              04 / Multi-Agent &amp; Cloud Architecture
            </span>
            <h2 className="mt-2 font-display text-5xl leading-none text-[#F7F5F0] sm:text-6xl">
              Agent Execution Stack
            </h2>
          </div>
        </div>

      </div>

      {/* Full-bleed floating 3D Certificates & Badges Carousel on open background */}
      <div className="w-full pb-20 pt-8">
        <CertificateCarousel />
      </div>
    </section>
  )
};
