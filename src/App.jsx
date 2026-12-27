import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import CommandPalette from './components/common/CommandPalette';
import TopologyFallback from './components/canvas/TopologyFallback';
import TopNav from './components/layout/TopNav';
import AiArchitectureSection from './components/sections/AiArchitectureSection';
import HeroSection from './components/sections/HeroSection';
import MetroTimelineSection from './components/sections/MetroTimelineSection';
import PhilosophySection from './components/sections/PhilosophySection';
import SystemsMatrixSection from './components/sections/SystemsMatrixSection';
import StarburstThanksFooter from './components/ui/starburst-thanks-footer';
import { LaunchBadge } from './components/ui/launch-badge';
import { IDENTITY } from './data/portfolioData';
import { useLenis } from './hooks/useLenis';
import { useScrollProgress } from './hooks/useScrollProgress';
import { useDeviceProfile } from './hooks/useWebGLSupport';

const InfrastructureScene = lazy(() => import('./components/canvas/InfrastructureScene'));

export default function App() {
  const [sceneReady, setSceneReady] = useState(false);
  const [activeSection, setActiveSection] = useState('hero');
  const [activeSystemIndex, setActiveSystemIndex] = useState(0);
  const [stanceFocus, setStanceFocus] = useState(0);
  const [surgeTrigger, setSurgeTrigger] = useState(0);
  const [timelineFocus, setTimelineFocus] = useState({ index: 0, accent: '#D9822B' });
  const [commandOpen, setCommandOpen] = useState(false);

  const handleSectionChange = useCallback((sectionId) => {
    setActiveSection(sectionId);
  }, []);

  const scrollRef = useScrollProgress(handleSectionChange);
  const { isMobile, qualityTier } = useDeviceProfile();
  const { scrollToSection } = useLenis();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let idleId;
    let innerTimeoutId;

    const triggerMount = () => setSceneReady(true);

    const scheduleIdle = () => {
      if ('requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(triggerMount, { timeout: 1500 });
      } else {
        innerTimeoutId = window.setTimeout(triggerMount, 1500);
      }
    };

    const outerTimeoutId = window.setTimeout(scheduleIdle, 1500);

    return () => {
      window.clearTimeout(outerTimeoutId);
      if (innerTimeoutId !== undefined) window.clearTimeout(innerTimeoutId);
      if (idleId !== undefined && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="relative min-h-screen w-full bg-[#050506] text-[#F7F5F0]">
      {sceneReady ? (
        <Suspense fallback={<TopologyFallback />}>
          <InfrastructureScene
            scrollRef={scrollRef}
            activeSystemIndex={activeSystemIndex}
            stanceFocus={stanceFocus}
            timelineFocus={timelineFocus}
            surgeTrigger={surgeTrigger}
            isMobile={isMobile}
            qualityTier={qualityTier}
          />
        </Suspense>
      ) : (
        <TopologyFallback />
      )}

      <TopNav
        activeSection={activeSection}
        onNavigate={scrollToSection}
        onOpenCommand={() => setCommandOpen(true)}
      />

      <main className="relative z-10 w-full">
        <HeroSection
          onNavigate={scrollToSection}
          onSurge={() => setSurgeTrigger((n) => n + 1)}
        />
        <PhilosophySection stanceFocus={stanceFocus} onSelectStance={setStanceFocus} />
        <SystemsMatrixSection
          activeSystemIndex={activeSystemIndex}
          onSelectSystem={setActiveSystemIndex}
        />
        <AiArchitectureSection />
        <MetroTimelineSection onStationFocus={setTimelineFocus} />
      </main>

      <footer
        id="dispatch"
        className="relative z-20 scroll-mt-16 px-4 pt-64 pb-10 sm:px-6 sm:pt-72 sm:pb-14 lg:px-12"
      >
        <div
          data-dispatch-card=""
          className="relative mx-auto max-w-[1000px] overflow-hidden rounded-2xl border border-[#2B2620] bg-[#090A0D]/78 shadow-[0_-20px_80px_rgba(217,130,43,0.14)] backdrop-blur-md"
        >
          {/* Subtle top #D9822B / #F5C982 orbital horizon border-beam highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
            style={{
              background:
                'linear-gradient(90deg, transparent 4%, rgba(217, 130, 43, 0.55) 28%, rgba(245, 201, 130, 0.98) 50%, rgba(217, 130, 43, 0.55) 72%, transparent 96%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 h-14 w-2/3 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-45 blur-2xl"
            style={{
              background:
                'radial-gradient(ellipse at center, #F5C982 0%, #D9822B 45%, transparent 75%)',
            }}
          />

          <div className="relative z-10 flex items-center justify-between border-b border-[#2B2620]/70 px-6 py-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F5C982]">
              DISPATCH
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C8F7E]">
              HORIZON · TAMIL NADU, IN
            </span>
          </div>

          <StarburstThanksFooter
            name={IDENTITY.name}
            thanks={['Thank you', 'Nandri', 'Gracias', 'Merci', 'Danke', 'Arigato']}
            tagline="For your time"
            signoff="systems outlast hype cycles."
            links={[
              {
                caption: 'More of my code',
                label: `github.com/${IDENTITY.githubHandle}`,
                href: IDENTITY.githubUrl,
              },
              {
                caption: 'Connect directly',
                label: 'linkedin.com/in/heyitsnaveen',
                href: IDENTITY.linkedinUrl,
              },
              {
                caption: 'Write me an email',
                label: IDENTITY.email,
                href: `mailto:${IDENTITY.email}`,
              },
            ]}
            email=""
            phone=""
            background="transparent"
            ink="#F7F5F0"
            accent="#D9822B"
            fontDisplay="'Bebas Neue', sans-serif"
            fontSans="'IBM Plex Sans', sans-serif"
            height="auto"
            grain={0.07}
            starPoints={10}
          />

          <div className="relative z-10 flex flex-col items-center justify-between gap-4 border-t border-[#2B2620]/70 px-6 py-4 sm:flex-row">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9C8F7E]">
              &copy; 2026 {IDENTITY.name} &middot; ALL SYSTEMS OPERATIONAL
            </p>
            <LaunchBadge />
          </div>
        </div>
      </footer>

      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={scrollToSection}
        onSelectSystem={setActiveSystemIndex}
      />
    </div>
  );
}
