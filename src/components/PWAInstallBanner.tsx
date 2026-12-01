import React, { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallControlsProps {
  onOpenGuideModal?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallControlsProps> = ({ onOpenGuideModal }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Uygulamayı Cihaza Yükle"
        className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        <span className="hidden sm:inline">Yükle</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (onOpenGuideModal) {
              onOpenGuideModal();
            } else {
              setShowIOSGuide(true);
            }
          }}
          title="iPhone / iPad Ana Ekrana Ekle"
          className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">iPhone&apos;a Kur</span>
        </button>

        {showIOSGuide && (
          <IOSInstallModal onClose={() => setShowIOSGuide(false)} />
        )}
      </>
    );
  }

  return null;
};

const IOSInstallModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-pwa-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-lg border border-slate-700 bg-[#0d1526] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/apple-touch-icon.png"
              alt="DX-Kırıcı"
              className="w-11 h-11 rounded-lg border border-slate-700 shrink-0"
            />
            <div>
              <h3 id="ios-pwa-title" className="font-display text-base font-bold text-white">
                iPhone / iPad Ana Ekrana Ekle
              </h3>
              <p className="text-xs text-slate-400">
                Tam ekran ve çevrimdışı oyun deneyimi için kur
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="space-y-3 text-xs sm:text-sm text-slate-200 bg-slate-900/80 border border-slate-800 rounded-md p-3.5">
          <li className="flex items-start gap-2.5">
            <span className="font-mono font-bold text-amber-400 shrink-0">1.</span>
            <span className="flex items-center gap-1.5 flex-wrap">
              Safari araç çubuğundaki
              <strong className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-semibold">
                <Share className="w-3.5 h-3.5" aria-hidden="true" />
                Paylaş
              </strong>
              simgesine dokun.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="font-mono font-bold text-amber-400 shrink-0">2.</span>
            <span className="flex items-center gap-1.5 flex-wrap">
              Açılan menüyü aşağı kaydır ve
              <strong className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-semibold">
                <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                Ana Ekrana Ekle
              </strong>
              seçeneğine dokun.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="font-mono font-bold text-amber-400 shrink-0">3.</span>
            <span>
              Sağ üst köşedeki <strong className="text-white">Ekle</strong> butonuna bas; oyun ana ekranına uygulama olarak eklenecektir.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          Anladım
        </button>
      </div>
    </div>
  );
};

interface PWAAutoPromptProps {
  forceShowIOSGuide?: boolean;
  onCloseForcedIOSGuide?: () => void;
}

export const PWAAutoPrompt: React.FC<PWAAutoPromptProps> = ({
  forceShowIOSGuide = false,
  onCloseForcedIOSGuide,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    autoDismissed,
    dismissAutoPrompt,
    install,
  } = usePWAInstall();
  const [androidPromptTriggeredOnce, setAndroidPromptTriggeredOnce] = useState(false);

  // On Android Chrome, trigger the native install sheet automatically on the very first tap/gesture
  // (ignoring clicks on dismiss buttons) so Android users get an immediate install prompt.
  useEffect(() => {
    if (!isAndroid || !isInstallable || isInstalled || autoDismissed || androidPromptTriggeredOnce) {
      return;
    }

    const handleFirstGesture = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-pwa-dismiss]')) {
        return;
      }
      setAndroidPromptTriggeredOnce(true);
      void install();
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture, { capture: true });
    };
  }, [isAndroid, isInstallable, isInstalled, autoDismissed, androidPromptTriggeredOnce, install]);

  if (isInstalled) {
    return null;
  }

  // Automatic on-screen instruction popup on iPhone / iPad Safari
  if (isIOS && (forceShowIOSGuide || !autoDismissed)) {
    return (
      <IOSInstallModal
        onClose={() => {
          dismissAutoPrompt();
          onCloseForcedIOSGuide?.();
        }}
      />
    );
  }

  // Automatic install banner on Android & Desktop Chromium when installable
  if (isInstallable && !autoDismissed) {
    return (
      <div
        className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-4 sm:w-[380px] z-50 rounded-lg border border-amber-500/50 bg-[#0d1526]/95 p-4 shadow-2xl backdrop-blur-sm"
        role="region"
        aria-label="Uygulama Yükleme Önerisi"
      >
        <div className="flex items-start gap-3">
          <img
            src="/pwa-192x192.png"
            alt="DX-Kırıcı"
            className="w-11 h-11 rounded-lg border border-slate-700 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white">
                DX-Kırıcı&apos;yı Cihazına Yükle
              </h3>
              <button
                type="button"
                data-pwa-dismiss="true"
                onClick={dismissAutoPrompt}
                aria-label="Kapat"
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Tam ekran açılış, hızlı başlatma ve çevrimdışı oynama için hemen kur.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void install()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Otomatik Yükle</span>
              </button>
              <button
                type="button"
                data-pwa-dismiss="true"
                onClick={dismissAutoPrompt}
                className="px-3 py-1.5 rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                Sonra
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-md border border-amber-500/40 bg-[#0d1526]/95 px-3 py-1.5 text-xs font-medium text-amber-300 shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Çevrimdışı Mod — Oyun yerel önbellekten çalışıyor</span>
    </div>
  );
};
