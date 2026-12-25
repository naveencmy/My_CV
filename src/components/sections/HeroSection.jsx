import { motion } from 'framer-motion';
import { IDENTITY } from '../../data/portfolioData';
import { DownloadGlyph, ExternalGlyph } from '../common/Glyphs';

export default function HeroSection({ onNavigate, onSurge }) {
  return (
    <section
      id="hero"
      onClick={(e) => {
        if (!e.target.closest?.('button, a')) {
          onSurge?.();
        }
      }}
      className="relative z-10 flex min-h-screen w-full flex-col overflow-hidden border-b border-[#2B2620] bg-transparent"
    >
      {/* Tight left dark scrim behind typography only so BeamFocuser (center-right) & Core remain 100% clear */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 78% at 21% 50%, rgba(5,5,6,0.88) 0%, rgba(5,5,6,0.58) 54%, rgba(5,5,6,0.08) 82%, transparent 100%)',
        }}
        aria-hidden="true"
      />

      <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1380px] flex-1 flex-col justify-center px-6 pb-12 pt-24 lg:px-12">
        <div className="flex flex-col py-6 lg:flex-row lg:items-center lg:py-10">
          <div className="w-full lg:w-[46%]">
            {/* 1. Live Status Pill */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="mb-7 inline-flex items-center gap-3 rounded-md border border-[#2B2620] bg-[#121110]/90 px-3.5 py-1.5 backdrop-blur-[18px]"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D9822B] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#F5C982]" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9C8F7E]">
                01 / {IDENTITY.telemetryStatus}
              </span>
            </motion.div>

            {/* 2. H1 Display Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="whitespace-nowrap font-display text-[clamp(2.35rem,4.7vw,4.9rem)] uppercase leading-[0.95] tracking-[-0.02em] text-[#F7F5F0] drop-shadow-[0_4px_28px_rgba(5,5,6,0.92)]"
            >
              {IDENTITY.name}
            </motion.h1>

            {/* 3. Role Line */}
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="mt-4 inline-block rounded border border-[#2B2620] bg-[#121110]/88 px-2.5 py-1 font-mono text-xs uppercase tracking-[0.14em] text-[#F5C982] backdrop-blur-sm sm:text-[13px]"
            >
              {IDENTITY.role}
            </motion.p>

            {/* 4. Thesis Blockquote */}
            <motion.blockquote
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 max-w-[62ch] border-l-2 border-[#D9822B] pl-4"
            >
              <p className="font-sans text-lg italic leading-[1.6] text-[#F7F5F0] drop-shadow-[0_2px_18px_rgba(5,5,6,0.9)] sm:text-xl">
                &ldquo;{IDENTITY.tagline}&rdquo;
              </p>
            </motion.blockquote>

            {/* 5. CTA Action Group */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto mt-9 flex flex-wrap items-center gap-3.5"
            >
              <button
                type="button"
                aria-label="Inspect flagship Systems Stack"
                onClick={() => onNavigate('systems')}
                className="cursor-pointer rounded-md border border-[#F5C982]/60 bg-gradient-to-r from-[#F5C982] via-[#E5A956] to-[#D9822B] px-6 py-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#050506] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F5C982] hover:shadow-[0_0_28px_rgba(217,130,43,0.42)]"
              >
                INSPECT SYSTEMS &rarr;
              </button>

              <a
                href={IDENTITY.cvPath}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Download Naveen Kumar M E CV PDF"
                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#2B2620] bg-[#121110]/90 px-5 py-3 font-mono text-xs uppercase tracking-[0.14em] text-[#F7F5F0] backdrop-blur-[18px] transition-colors duration-200 hover:border-[#D9822B] hover:text-[#F5C982]"
              >
                <DownloadGlyph />
                <span>DOWNLOAD CV</span>
              </a>

              <a
                href={IDENTITY.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visit Naveen Kumar M E GitHub profile"
                className="inline-flex cursor-pointer items-center gap-2 px-2 py-2.5 font-mono text-xs uppercase tracking-[0.14em] text-[#9C8F7E] transition-colors duration-200 hover:text-[#F5C982]"
              >
                <span>GITHUB.COM/{IDENTITY.githubHandle}</span>
                <ExternalGlyph />
              </a>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
