import { useEffect, useRef } from 'react';

const SECTION_IDS = ['hero', 'philosophy', 'systems', 'architecture', 'trajectory', 'dispatch'];

/**
 * Tracks normalized scroll progress [0..1] and active section index in a mutable ref
 * so Three.js useFrame loops can sample scroll state at 60fps without React re-renders.
 */
export function useScrollProgress(onSectionChange) {
  const scrollRef = useRef({
    progress: 0,
    introProgress: 0,
    introEndProgress: 0.35,
    heroOutProgress: 0,
    stanceWeight: 0,
    dispatchProgress: 0,
    activeSection: 'hero',
    sectionIndex: 0,
  });

  useEffect(() => {
    let rafId = null;

    const update = () => {
      rafId = null;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollY = window.scrollY;
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;
      scrollRef.current.progress = progress;

      const heroEl = document.getElementById('hero');
      const stanceEl = document.getElementById('philosophy');
      if (heroEl && stanceEl) {
        const heroHeight = Math.max(1, heroEl.offsetHeight);
        scrollRef.current.heroOutProgress = Math.min(1, Math.max(0, scrollY / heroHeight));
        const heroEnd = Math.max(1, stanceEl.offsetTop);
        const stanceEnd = Math.max(
          heroEnd + 1,
          stanceEl.offsetTop + stanceEl.offsetHeight - window.innerHeight * 0.45
        );
        // State A (Hero): 0.0 -> 0.35 ; State B (Engineering Stance): 0.35 -> 1.0
        let introProgress = 0;
        if (scrollY <= heroEnd) {
          introProgress = (scrollY / heroEnd) * 0.35;
        } else {
          introProgress = 0.35 + ((scrollY - heroEnd) / (stanceEnd - heroEnd)) * 0.65;
        }
        scrollRef.current.introProgress = Math.min(1, Math.max(0, introProgress));
        scrollRef.current.introEndProgress = docHeight > 0 ? Math.min(0.95, stanceEnd / docHeight) : 0.35;
      } else {
        scrollRef.current.introProgress = Math.min(1, progress * 2.6);
      }

      const stanceBoxEl = document.getElementById('stance');
      if (stanceBoxEl) {
        const sRect = stanceBoxEl.getBoundingClientRect();
        const vh = window.innerHeight || 1;
        const visiblePx = Math.max(0, Math.min(sRect.bottom, vh) - Math.max(sRect.top, 0));
        scrollRef.current.stanceWeight = Math.min(
          1,
          visiblePx / Math.max(1, Math.min(sRect.height, vh * 0.65))
        );
      } else {
        scrollRef.current.stanceWeight = 0;
      }

      const dispatchEl = document.getElementById('dispatch');
      if (dispatchEl) {
        const rect = dispatchEl.getBoundingClientRect();
        const span = Math.max(240, Math.min(rect.height, window.innerHeight * 0.92));
        const rawDispatch = (window.innerHeight - rect.top) / span;
        scrollRef.current.dispatchProgress = Math.min(1, Math.max(0, rawDispatch));
      } else {
        scrollRef.current.dispatchProgress = progress > 0.88 ? Math.min(1, (progress - 0.88) / 0.12) : 0;
      }

      const midY = window.scrollY + window.innerHeight * 0.42;
      let currentId = SECTION_IDS[0];
      let currentIdx = 0;

      for (let i = 0; i < SECTION_IDS.length; i += 1) {
        const el = document.getElementById(SECTION_IDS[i]);
        if (el && el.offsetTop <= midY) {
          currentId = SECTION_IDS[i];
          currentIdx = i;
        }
      }

      if (scrollRef.current.activeSection !== currentId) {
        scrollRef.current.activeSection = currentId;
        scrollRef.current.sectionIndex = currentIdx;
        if (onSectionChange) {
          onSectionChange(currentId, currentIdx);
        }
      }
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    // Defer initial DOM geometry reads to the first animation frame to avoid forced mount reflow
    rafId = window.requestAnimationFrame(update);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [onSectionChange]);

  return scrollRef;
}

