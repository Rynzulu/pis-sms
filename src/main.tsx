import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { triggerSingleShotChunkReload } from './utils/lazyWithRetry.ts';

interface ErrorBoundaryState {
  error: Error | null;
}

class RootErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    const msg = String(error?.message || error || '');
    const isChunkErr =
      /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk .* failed|error loading dynamically imported module|Outdated Optimize Dep/i.test(
        msg
      );
    if (isChunkErr) {
      triggerSingleShotChunkReload();
    }
  }

  private handleResetAndReload = () => {
    try {
      localStorage.removeItem('school_sms_clean_zambia_v13_official');
      localStorage.removeItem('school_sms_clean_production_v12_no_demo');
      localStorage.removeItem('ryn_auth_user_id');
      localStorage.removeItem('ryn_node_token');
      localStorage.removeItem('ryn_php_token');
      localStorage.removeItem('educore_auth_user_id');
      sessionStorage.clear();
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-rose-200 rounded-2xl shadow-lg p-6 space-y-4 text-slate-800">
            <h1 className="text-base font-bold text-rose-700">Application Recovery Needed</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              RYN School Management System hit an unexpected browser state error while rendering:
            </p>
            <pre className="p-3 bg-slate-900 text-rose-200 rounded-xl text-[11px] overflow-x-auto whitespace-pre-wrap">
              {this.state.error.message || String(this.state.error)}
            </pre>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="px-4 py-2 bg-rose-600 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Reset Local Cache &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    triggerSingleShotChunkReload();
  });
  if (import.meta.env.DEV && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
        if (scriptUrl.includes('dev-sw')) {
          void reg.unregister();
        }
      });
    }).catch(() => {});
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('_cb')) {
      url.searchParams.delete('_cb');
      window.history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash);
    }
  } catch {
    // Ignore history API restrictions
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);

(window as unknown as { __RYN_APP_MOUNTED__?: boolean }).__RYN_APP_MOUNTED__ = true;
