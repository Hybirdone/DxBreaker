import { useCallback, useEffect, useState } from 'react';

export interface ViewportLayoutState {
  isTouchDevice: boolean;
  isLandscapeShort: boolean;
  isFullscreen: boolean;
  canFullscreen: boolean;
  toggleFullscreen: () => Promise<void>;
}

function measureViewport() {
  if (typeof window === 'undefined') {
    return {
      isTouchDevice: false,
      isLandscapeShort: false,
      isFullscreen: false,
      canFullscreen: false,
    };
  }

  const isTouchDevice =
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;

  const isLandscapeShort =
    window.innerWidth > window.innerHeight && window.innerHeight <= 560;

  const isFullscreen = Boolean(document.fullscreenElement);
  const canFullscreen = Boolean(document.fullscreenEnabled);

  return {
    isTouchDevice,
    isLandscapeShort,
    isFullscreen,
    canFullscreen,
  };
}

export function useViewportLayout(): ViewportLayoutState {
  const [state, setState] = useState(measureViewport);

  useEffect(() => {
    const update = () => setState(measureViewport());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    document.addEventListener('fullscreenchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      document.removeEventListener('fullscreenchange', update);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection on restricted browsers/iframes
    }
  }, []);

  return {
    ...state,
    toggleFullscreen,
  };
}
