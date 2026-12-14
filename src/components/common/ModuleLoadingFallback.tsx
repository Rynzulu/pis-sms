import React, { Suspense, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import { isChunkLoadError, isNetworkOrTimeoutError } from '../../utils/lazyWithRetry';

interface ModuleLoadingFallbackProps {
  label?: string;
  compact?: boolean;
  modal?: boolean;
}

export const ModuleLoadingFallback: React.FC<ModuleLoadingFallbackProps> = ({
  label = 'module',
  compact = false,
  modal = false,
}) => {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 4500);
    return () => clearTimeout(timer);
  }, []);

  if (modal) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
        <div className="w-full max-w-xs bg-white rounded-2xl border border-slate-200 shadow-xl p-6 flex flex-col items-center gap-3 text-center">
          <div className="w-8 h-8 border-[3px] border-slate-200 border-t-[#198A00] rounded-full animate-spin" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-800">Opening {label}...</p>
            <p className="text-xs text-slate-500">
              {isSlow ? 'Still downloading on a slower connection...' : 'Please wait a moment'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center justify-center gap-2.5 py-6 px-4 text-white/90">
        <div className="w-5 h-5 border-2 border-white/30 border-t-[#4ade80] rounded-full animate-spin shrink-0" />
        <span className="text-xs font-medium drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
          {isSlow
            ? `Still downloading ${label} on a slower connection...`
            : `Loading ${label}...`}
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-[38vh] w-full flex flex-col items-center justify-center gap-3 px-4 py-10 text-center bg-white/10 backdrop-blur-md rounded-2xl border border-white/30 shadow-2xl">
      <div className="w-9 h-9 border-[3px] border-white/30 border-t-[#4ade80] rounded-full animate-spin" />
      <div className="space-y-1 max-w-sm">
        <p className="text-sm font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">Loading {label}...</p>
        <p className="text-xs text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
          {isSlow
            ? 'Downloading module assets on a slower connection — please wait a moment.'
            : 'Preparing module components on demand'}
        </p>
      </div>
    </div>
  );
};

interface ModuleErrorBoundaryProps {
  moduleName?: string;
  children: React.ReactNode;
  onRetry?: () => void;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  retryKey: number;
}

export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      retryKey: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ModuleErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error): void {
    // Keep console diagnostic concise for debugging failed chunk loads
    console.error(`[RYN SMS] Module failed to load (${this.props.moduleName || 'module'}):`, error);
  }

  private handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryKey: prev.retryKey + 1,
    }));
    this.props.onRetry?.();
  };

  private handleHardReload = (): void => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('_cb', String(Date.now()));
      window.location.replace(url.toString());
    } catch {
      window.location.reload();
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const errMsg = this.state.error?.message || 'An unexpected error occurred while loading this module.';
      const likelyNetworkOrStale =
        isOffline || isChunkLoadError(this.state.error) || isNetworkOrTimeoutError(this.state.error);

      return (
        <div className="w-full max-w-lg mx-auto my-6 p-5 bg-white border border-rose-200 rounded-2xl shadow-xs text-left">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600 shrink-0">
              {isOffline ? <WifiOff className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                Unable to open {this.props.moduleName || 'this module'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed break-words">
                {isOffline
                  ? 'Your device appears to be offline. Reconnect to mobile data or Wi-Fi, then click Retry.'
                  : likelyNetworkOrStale
                  ? errMsg
                  : `Module error: ${errMsg}`}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={this.handleRetry}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#198A00] hover:bg-[#136800] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Module</span>
                </button>
                <button
                  type="button"
                  onClick={this.handleHardReload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer transition-colors"
                >
                  <span>Refresh Application</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}

interface LazyModuleBoundaryProps {
  name?: string;
  compact?: boolean;
  modal?: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const LazyModuleBoundary: React.FC<LazyModuleBoundaryProps> = ({
  name,
  compact = false,
  modal = false,
  fallback,
  children,
}) => {
  return (
    <ModuleErrorBoundary moduleName={name}>
      <Suspense fallback={fallback ?? <ModuleLoadingFallback label={name} compact={compact} modal={modal} />}>
        {children}
      </Suspense>
    </ModuleErrorBoundary>
  );
};
