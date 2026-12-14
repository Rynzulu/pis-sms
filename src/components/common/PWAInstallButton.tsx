import React, { useState } from 'react';
import { Download, ExternalLink, Laptop, Share, Smartphone, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
  iconOnly?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  fullWidth = false,
  iconOnly = false,
  className = '',
}) => {
  const { canPromptInstall, isInstalled, isIos, isAndroid, isInIframe, promptInstall } = usePWAInstall();
  const [showInstallModal, setShowInstallModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const standaloneUrl = typeof window !== 'undefined' ? window.location.origin + '/' : '/';

  const handleClick = async () => {
    if (canPromptInstall) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowInstallModal(true);
      }
      return;
    }
    setShowInstallModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        data-testid="pwa-install-btn"
        title="Download / Install App"
        aria-label="Download App"
        className={`inline-flex items-center justify-center rounded-lg bg-[#0F234E] hover:bg-[#1D4ED8] text-blue-100 hover:text-white border border-blue-400/30 font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          iconOnly
            ? 'p-2'
            : fullWidth
            ? 'w-full gap-1.5 px-3 py-2 text-xs bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs'
            : compact
            ? 'gap-1.5 px-2.5 py-1.5 text-xs bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs'
            : 'gap-1.5 px-3 py-1.5 text-xs sm:text-sm bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-xs'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {!iconOnly && <span>{compact ? 'Download App' : 'Download / Install App'}</span>}
      </button>

      {showInstallModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-modal-title"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-800">
            <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
            <div className="bg-[#0B1938] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1D4ED8] border border-blue-400/40 flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 id="pwa-install-modal-title" className="font-bold text-sm leading-tight">
                    Download RYN SMS App
                  </h3>
                  <p className="text-[11px] text-blue-200 mt-0.5">
                    Install on phone, tablet, or desktop with offline access
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-blue-200 hover:text-white cursor-pointer transition-colors"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              {isInIframe && (
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-2.5">
                  <div className="font-bold text-[#0F234E] text-xs">
                    Embedded Preview Detected
                  </div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    Browsers block one-click app installation inside embedded frames. Open the portal in a standalone browser tab to install it directly to your home screen or desktop.
                  </p>
                  <a
                    href={standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold shadow-xs transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Standalone Window to Install</span>
                  </a>
                </div>
              )}

              <div className="space-y-3">
                {isIos ? (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-[#0F234E]">
                      <Smartphone className="w-4 h-4 text-[#1D4ED8]" />
                      <span>iPhone &amp; iPad (Safari)</span>
                    </div>
                    <ol className="text-[11px] text-slate-700 space-y-1.5 list-decimal list-inside">
                      <li>
                        Tap the <Share className="w-3.5 h-3.5 inline text-[#1D4ED8] mx-0.5" /> <strong>Share</strong> icon in Safari&apos;s toolbar.
                      </li>
                      <li>
                        Scroll down and tap <strong>Add to Home Screen</strong>.
                      </li>
                      <li>
                        Tap <strong>Add</strong> in the top-right corner to install RYN SMS.
                      </li>
                    </ol>
                  </div>
                ) : isAndroid ? (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-[#0F234E]">
                      <Smartphone className="w-4 h-4 text-[#1D4ED8]" />
                      <span>Android (Chrome / Edge)</span>
                    </div>
                    <ol className="text-[11px] text-slate-700 space-y-1.5 list-decimal list-inside">
                      <li>
                        Open the browser menu (<strong>&vellip;</strong> top-right corner).
                      </li>
                      <li>
                        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                      </li>
                      <li>
                        Confirm <strong>Install</strong> to add the RYN SMS app icon.
                      </li>
                    </ol>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-[#0F234E]">
                      <Laptop className="w-4 h-4 text-[#1D4ED8]" />
                      <span>Windows, Mac &amp; Chromebook (Chrome / Edge)</span>
                    </div>
                    <ol className="text-[11px] text-slate-700 space-y-1.5 list-decimal list-inside">
                      <li>
                        Click the <strong>Install App</strong> icon on the right side of the browser address bar.
                      </li>
                      <li>
                        Or open the browser menu (<strong>&vellip;</strong>) &rarr; <strong>Cast, save, and share</strong> &rarr; <strong>Install RYN School Management System</strong>.
                      </li>
                      <li>
                        Launch RYN SMS anytime from your desktop, Start Menu, or Dock.
                      </li>
                    </ol>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {!isAndroid && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="font-semibold text-[#0F234E]">Android Phone / Tablet</div>
                      <div className="text-slate-600 mt-0.5">Chrome &rarr; Menu (&vellip;) &rarr; Install app</div>
                    </div>
                  )}
                  {!isIos && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <div className="font-semibold text-[#0F234E]">iPhone / iPad</div>
                      <div className="text-slate-600 mt-0.5">Safari &rarr; Share &rarr; Add to Home Screen</div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                  <CheckCircle2 className="w-4 h-4 text-[#198A00] shrink-0" />
                  <span>Works full-screen with cached timetables, phonics audio, and offline workspace sync.</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowInstallModal(false)}
                className="w-full rounded-xl bg-[#0F234E] hover:bg-[#1E3A8A] py-2.5 text-xs font-semibold text-white cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
