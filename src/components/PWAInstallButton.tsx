import React, { useState } from 'react';
import { CheckCircle2, Download, Smartphone, X } from 'lucide-react';
import { Translations } from '../data/translations';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  t: Translations;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const isInIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  if (isInstalled) {
    if (compact) return null;
    return (
      <div className="flex items-center gap-2 text-xs font-medium text-[#1f6e43]">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Installed as standalone app · Offline ready</span>
      </div>
    );
  }

  if (isInstallable && !isInIframe) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#173b32] text-white font-semibold hover:bg-[#112c25] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[46px] px-5 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4" />
        {t.installApp}
      </button>
    );
  }

  if (isIOS && !isInIframe) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#dfe5e0] bg-white text-[#14221d] font-medium hover:bg-[#f5f6f2] transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
          }`}
        >
          <Smartphone className="w-4 h-4 text-[#173b32]" />
          {t.installOnIOS}
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-4 no-print"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-[#dfe5e0] p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#14221d]">{t.installOnIOS}</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#5b6962]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#5b6962] list-decimal list-inside">
                <li>
                  Tap the <strong className="text-[#14221d]">Share</strong> button in Safari.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#14221d]">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-[#14221d]">Add</strong> to launch Hotel Aries offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#173b32] text-white text-sm font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (compact) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="min-h-[44px] px-4 py-2 rounded-xl border border-[#dfe5e0] bg-[#f5f6f2] text-sm font-semibold text-[#14221d] hover:bg-[#edf3ef] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
      >
        <Smartphone className="w-4 h-4 text-[#173b32]" />
        {t.installApp}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#dfe5e0] p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#14221d]">{t.installApp}</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#5b6962]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="mt-3 space-y-2 text-sm text-[#5b6962] list-decimal list-inside">
              <li>
                Open this app&rsquo;s <strong className="text-[#14221d]">deployed HTTPS URL</strong> directly in <strong className="text-[#14221d]">Chrome</strong> on your Android phone (not inside a preview frame).
              </li>
              <li>
                Tap the <strong className="text-[#14221d]">⋮ menu</strong> in the top-right corner of Chrome.
              </li>
              <li>
                Tap <strong className="text-[#14221d]">Install app</strong> (or <strong className="text-[#14221d]">Add to Home screen</strong>) to install <strong className="text-[#14221d]">Hotel Aries Food Billing</strong> independently.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#173b32] text-white text-sm font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
