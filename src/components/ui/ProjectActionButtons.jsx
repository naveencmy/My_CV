import { DocumentGlyph, DownloadGlyph, ExternalGlyph, GitHubGlyph } from '../common/Glyphs';

/**
 * Shared editorial dark-mode & amber/copper action strip used across
 * Systems Stack cards and the expandable Case Study modal.
 */
export default function ProjectActionButtons({ item, onOpenDetail, showCaseStudy = true }) {
  if (!item) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
      {/* Primary Action: LIVE DEMO (only when liveUrl is present) */}
      {item.liveUrl && (
        <a
          href={item.liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group/demo inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[6px] bg-[#F59E0B] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#050506] transition-all duration-200 ease-out hover:bg-[#F5C982] hover:shadow-[0_0_24px_rgba(245,158,11,0.28)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C982] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506]"
        >
          <span className="relative flex h-2 w-2 shrink-0 items-center justify-center" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#050506]/45" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#050506]" />
          </span>
          <span>Live Demo</span>
          <ExternalGlyph className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover/demo:translate-x-0.5 group-hover/demo:-translate-y-0.5" />
        </a>
      )}

      {/* Secondary Action: VIEW CODE / GitHub */}
      {item.repoUrl && (
        <a
          href={item.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-[6px] border border-white/15 bg-white/[0.03] px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F7F5F0]/90 backdrop-blur-sm transition-all duration-200 ease-out hover:border-white/40 hover:bg-white/[0.08] hover:text-[#F7F5F0] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C982]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506]"
        >
          <GitHubGlyph className="h-3.5 w-3.5 shrink-0 text-zinc-300" />
          <span>View Code</span>
        </a>
      )}

      {/* Tertiary Action: DOWNLOAD APK (only when apkUrl is present) */}
      {item.apkUrl && (
        <a
          href={item.apkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-[6px] border border-white/10 bg-transparent px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-300 transition-all duration-200 ease-out hover:border-[#F5C982]/45 hover:bg-white/[0.04] hover:text-[#F7F5F0] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C982]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506]"
        >
          <DownloadGlyph className="h-3.5 w-3.5 shrink-0 text-[#D9822B]" />
          <span>Download APK</span>
        </a>
      )}

      {/* Tertiary Action: CASE STUDY */}
      {showCaseStudy && item.caseStudy && onOpenDetail && (
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-[6px] border border-white/10 bg-transparent px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-300 transition-all duration-200 ease-out hover:border-[#D9822B]/55 hover:bg-white/[0.04] hover:text-[#F5C982] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C982]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050506]"
        >
          <DocumentGlyph className="h-3.5 w-3.5 shrink-0 text-[#D9822B]" />
          <span>Case Study</span>
        </button>
      )}
    </div>
  );
}
