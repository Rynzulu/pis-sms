import React, { lazy } from 'react';

const RELOAD_COOLDOWN_MS = 15000;
const RELOAD_STORAGE_KEY = 'ryn_chunk_reload_at';
const DEFAULT_MODULE_TIMEOUT_MS = 15000;

export interface LazyRetryOptions {
  retries?: number;
  timeoutMs?: number;
  moduleName?: string;
}

export class ModuleLoadTimeoutError extends Error {
  constructor(moduleName: string, timeoutMs: number) {
    const secs = Math.round(timeoutMs / 1000);
    super(
      `Loading "${moduleName}" timed out after ${secs}s. Your connection may be slow or interrupted.`
    );
    this.name = 'ModuleLoadTimeoutError';
  }
}

export function isChunkLoadError(err: unknown): boolean {
  const msg = String((err as { message?: string } | null)?.message || err || '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk .* failed|error loading dynamically imported module|Outdated Optimize Dep|Unable to preload CSS/i.test(
    msg
  );
}

export function isNetworkOrTimeoutError(err: unknown): boolean {
  if (err instanceof ModuleLoadTimeoutError) return true;
  const msg = String((err as { message?: string } | null)?.message || err || '');
  return /NetworkError|Failed to fetch|Load failed|timeout|timed out|aborted/i.test(msg);
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, moduleName: string): Promise<T> {
  if (!timeoutMs || timeoutMs <= 0) return promise;
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new ModuleLoadTimeoutError(moduleName, timeoutMs));
    }, timeoutMs);

    promise.then(
      (val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function triggerSingleShotChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    const lastReload = Number(sessionStorage.getItem(RELOAD_STORAGE_KEY) || '0');
    if (!Number.isFinite(lastReload) || now - lastReload > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // Ignore storage restrictions
  }
  return false;
}

/**
 * Wraps React.lazy with automatic retry, backoff, and per-module timeout protection
 * for slower connections or stale deploy hashes.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  optionsOrRetries: LazyRetryOptions | number = 3
): React.LazyExoticComponent<T> {
  const opts: LazyRetryOptions =
    typeof optionsOrRetries === 'number'
      ? { retries: optionsOrRetries }
      : optionsOrRetries || {};

  const retries = opts.retries ?? 3;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_MODULE_TIMEOUT_MS;
  const moduleName = opts.moduleName || 'Application Module';

  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await withTimeout(importer(), timeoutMs, moduleName);
      } catch (err) {
        lastError = err;
        const retryable = isChunkLoadError(err) || isNetworkOrTimeoutError(err);
        if (!retryable || attempt === retries) {
          break;
        }
        const backoffMs = Math.min(2000, 300 * Math.pow(2, attempt));
        await waitMs(backoffMs);
      }
    }

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    // Only auto-reload when online and a stale hashed asset likely changed on server
    if (!isOffline && isChunkLoadError(lastError) && !(lastError instanceof ModuleLoadTimeoutError)) {
      if (triggerSingleShotChunkReload()) {
        return await new Promise<{ default: T }>(() => {});
      }
    }

    if (isOffline) {
      throw new Error(
        `Unable to load "${moduleName}" while offline. Please reconnect to the internet and retry.`
      );
    }

    throw lastError;
  });
}

/**
 * Gently warm an async module chunk when the browser is idle.
 */
export function preloadModule(importer: () => Promise<unknown>): void {
  if (typeof window === 'undefined') return;
  const run = () => {
    void importer().catch(() => {});
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 2500 });
  } else {
    setTimeout(run, 1200);
  }
}
