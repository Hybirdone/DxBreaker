import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'dx_kirici_pwa_prompt_dismissed_v1';

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  autoDismissed: boolean;
}

const listeners = new Set<() => void>();
let initialized = false;

function detectInitialState(): PWAStoreState {
  if (typeof window === 'undefined') {
    return {
      deferredPrompt: null,
      isInstalled: false,
      isIOS: false,
      isAndroid: false,
      autoDismissed: false,
    };
  }

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  const ua = window.navigator.userAgent.toLowerCase();
  const isIPadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(ua) || isIPadOS;
  const isAndroid = /android/.test(ua);

  let autoDismissed = false;
  try {
    autoDismissed = window.sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    autoDismissed = false;
  }

  return {
    deferredPrompt: null,
    isInstalled: isStandalone,
    isIOS,
    isAndroid,
    autoDismissed,
  };
}

let storeState: PWAStoreState = detectInitialState();

function notifyListeners() {
  for (const l of listeners) l();
}

function initGlobalPWAListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    storeState = { ...storeState, deferredPrompt: e as BeforeInstallPromptEvent };
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    storeState = { ...storeState, isInstalled: true, deferredPrompt: null };
    notifyListeners();
  });
}

export function usePWAInstall() {
  const [state, setState] = useState<PWAStoreState>(() => {
    initGlobalPWAListeners();
    return storeState;
  });

  useEffect(() => {
    initGlobalPWAListeners();
    const sync = () => setState({ ...storeState });
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const dismissAutoPrompt = useCallback(() => {
    storeState = { ...storeState, autoDismissed: true };
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    notifyListeners();
  }, []);

  const install = useCallback(async () => {
    const promptEvent = storeState.deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        storeState = { ...storeState, isInstalled: true, deferredPrompt: null };
        notifyListeners();
        return true;
      }
      storeState = { ...storeState, deferredPrompt: null, autoDismissed: true };
      try {
        window.sessionStorage.setItem(DISMISS_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      notifyListeners();
      return false;
    } catch {
      return false;
    }
  }, []);

  return {
    isInstallable: !!state.deferredPrompt,
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isAndroid: state.isAndroid,
    autoDismissed: state.autoDismissed,
    dismissAutoPrompt,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
