import { useEffect, useState } from 'react';

/**
 * Checks whether the browser runtime supports WebGL rendering without throwing.
 * @returns {boolean}
 */
export function detectWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function useWebGLSupport() {
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    setSupported(detectWebGLSupport());
  }, []);

  return supported;
}

/**
 * Computes responsive device capabilities (viewport class, GPU cores, memory, Data-Saver)
 * so 3D scenes automatically select mobile/desktop LOD assets, DPR caps, and postprocessing fidelity.
 */
export function useDeviceProfile() {
  const [profile, setProfile] = useState({
    isMobile: false,
    qualityTier: 'high',
    saveData: false,
  });

  useEffect(() => {
    const evaluate = () => {
      if (typeof window === 'undefined') return;
      const width = window.innerWidth;
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const isMobile = width < 768 || coarse;

      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      const saveData = Boolean(conn?.saveData);
      const slowNet = conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g';
      const cores = navigator.hardwareConcurrency || 4;
      const mem = navigator.deviceMemory || 4;

      let qualityTier = 'high';
      if (saveData || slowNet || cores <= 2 || mem <= 2) {
        qualityTier = 'low';
      } else if (isMobile || cores <= 4 || mem <= 4) {
        qualityTier = 'medium';
      }

      setProfile({ isMobile, qualityTier, saveData });
    };

    let rafId = null;
    const scheduleEvaluate = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          evaluate();
        });
      }
    };

    scheduleEvaluate();
    window.addEventListener('resize', scheduleEvaluate, { passive: true });
    return () => {
      window.removeEventListener('resize', scheduleEvaluate);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return profile;
}
