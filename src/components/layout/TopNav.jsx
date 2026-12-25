import { BRAND_MEDIA } from '../../assets';
import { IDENTITY, STORY_CHAPTERS } from '../../data/portfolioData';

export default function TopNav({ activeSection, onNavigate, onOpenCommand }) {
  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 h-16 border-b border-[#2B2620]"
      style={{
        backgroundColor: 'rgba(5, 5, 6, 0.84)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
      }}
    >
      <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between px-6 lg:px-12">
        <button
          type="button"
          aria-label="Scroll to top of portfolio — Naveen Kumar M E"
          onClick={() => onNavigate('hero')}
          className="flex cursor-pointer items-center gap-3 text-left focus:outline-none"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center border border-[#D9822B]/55 bg-[#121110] p-1">
            <img
              src={BRAND_MEDIA.logo}
              alt={`${IDENTITY.monogram} emblem`}
              width={24}
              height={24}
              loading="eager"
              decoding="async"
              className="h-full w-full select-none object-contain"
            />
          </span>
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.14em] text-[#F7F5F0] sm:inline">
            {IDENTITY.domain}
          </span>
        </button>

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
          {STORY_CHAPTERS.slice(1).map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`cursor-pointer font-mono text-[11px] uppercase tracking-[0.14em] transition-colors duration-200 ${active ? 'text-[#F5C982]' : 'text-[#9C8F7E] hover:text-[#F7F5F0]'
                  }`}
              >
                <span className="mr-1.5 text-[#9C8F7E]/75">{item.code}</span>
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">

          <a
            href={IDENTITY.cvPath}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open Naveen Kumar M E CV PDF"
            className="inline-flex cursor-pointer items-center border border-[#F7F5F0] bg-[#F7F5F0] px-3.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#050506] transition-colors duration-200 hover:border-[#D9822B] hover:bg-[#F5C982]"
          >
            CV.PDF
          </a>
        </div>
      </div>
    </header>
  );
}
