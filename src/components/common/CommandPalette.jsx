import { useEffect, useMemo, useState } from 'react';
import { FLAGSHIP_SYSTEMS, IDENTITY } from '../../data/portfolioData';
import { CloseGlyph, CopyGlyph, ExternalGlyph } from './Glyphs';

export default function CommandPalette({
  isOpen,
  onClose,
  onNavigate,
  onSelectSystem,
}) {
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const actions = useMemo(() => {
    const sectionActions = [
      { id: 'nav-hero', group: 'Sections', label: 'Jump to Spatial Hero', run: () => onNavigate('hero') },
      { id: 'nav-phil', group: 'Sections', label: 'Jump to Engineering Philosophy', run: () => onNavigate('philosophy') },
      { id: 'nav-sys', group: 'Sections', label: 'Jump to Systems Matrix', run: () => onNavigate('systems') },
      { id: 'nav-arch', group: 'Sections', label: 'Jump to AI & Verification Architecture', run: () => onNavigate('architecture') },
      { id: 'nav-traj', group: 'Sections', label: 'Jump to Deployment Timeline', run: () => onNavigate('trajectory') },
      { id: 'nav-contact', group: 'Sections', label: 'Jump to Contact Index', run: () => onNavigate('contact') },
    ];

    const systemActions = FLAGSHIP_SYSTEMS.map((sys, idx) => ({
      id: `sys-${sys.id}`,
      group: 'Systems',
      label: `Inspect ${sys.title} (${sys.eyebrow})`,
      run: () => {
        onSelectSystem(idx);
        onNavigate('systems');
      },
    }));

    const contactActions = [
      {
        id: 'copy-email',
        group: 'Direct Actions',
        label: `Copy Email (${IDENTITY.email})`,
        isCopy: true,
        run: () => {
          navigator.clipboard?.writeText(IDENTITY.email);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        },
      },
      {
        id: 'open-github',
        group: 'Direct Actions',
        label: `Open GitHub (${IDENTITY.githubHandle})`,
        isExternal: true,
        run: () => window.open(IDENTITY.githubUrl, '_blank', 'noopener,noreferrer'),
      },
      {
        id: 'open-linkedin',
        group: 'Direct Actions',
        label: 'Open LinkedIn (heyitsnaveen)',
        isExternal: true,
        run: () => window.open(IDENTITY.linkedinUrl, '_blank', 'noopener,noreferrer'),
      },
      {
        id: 'open-cv',
        group: 'Direct Actions',
        label: 'Open Resume PDF (Naveen_Kumar_ME_CV.pdf)',
        isExternal: true,
        run: () => window.open(IDENTITY.cvPath, '_blank', 'noopener,noreferrer'),
      },
    ];

    return [...sectionActions, ...systemActions, ...contactActions];
  }, [onNavigate, onSelectSystem]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return undefined;
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Architectural command index"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 px-4 pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl border border-white/[0.16] bg-[#0B0D11]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter sections, systems, or direct actions..."
            className="w-full bg-transparent font-mono text-xs text-[#F3F4F6] placeholder-[#555E6E] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command index"
            className="ml-3 text-[#8A94A6] hover:text-[#F3F4F6]"
          >
            <CloseGlyph />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 font-mono text-xs text-[#555E6E]">
              No matching command entries.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  if (!item.isCopy) onClose();
                }}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-[#101319]"
              >
                <div>
                  <span className="mr-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#FFB46B]">
                    {item.group}
                  </span>
                  <span className="text-xs text-[#F3F4F6]">{item.label}</span>
                </div>
                <span className="font-mono text-[10px] uppercase text-[#8A94A6]">
                  {item.isCopy ? (
                    copied ? (
                      <span className="text-[#2FE0FF]">Copied</span>
                    ) : (
                      <CopyGlyph />
                    )
                  ) : item.isExternal ? (
                    <ExternalGlyph />
                  ) : (
                    'GO'
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

