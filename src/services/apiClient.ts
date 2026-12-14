/**
 * RYN Backend & MySQL Sync Client
 * Communicates with PHP/MySQL hosting (cPanel/iPanel/Imbra/XAMPP) when deployed on PHP,
 * and seamlessly uses Node server persistence (/api/node-sync) when running on Node/Express.
 */

import { RecoverableClassCandidate } from '../types';

export interface MysqlStatus {
  connected: boolean;
  is_mysql?: boolean;
  server?: string;
  storage_engine?: string;
  mysql_version?: string;
  database_name?: string;
  table_counts?: Record<string, number | string>;
  error?: string;
  hint?: string;
  lastChecked?: string;
}

export interface MysqlQueryResult {
  success: boolean;
  is_select?: boolean;
  columns?: string[];
  rows?: Record<string, any>[];
  affected_rows?: number;
  message?: string;
}

export type ActiveBackendMode = 'php' | 'node' | 'offline';

const LEGACY_TOKEN_KEYS = ['educore_node_token', 'educore_php_token'];
const NODE_TOKEN_KEY = 'ryn_node_token';
const PHP_TOKEN_KEY = 'ryn_php_token';
const REMEMBER_ME_KEY = 'ryn_remember_me';

function readPersistedToken(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(key) || localStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

function writePersistedToken(key: string, token: string | null, rememberMe: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (!token) {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
      return;
    }
    if (rememberMe) {
      localStorage.setItem(key, token);
      sessionStorage.setItem(key, token);
    } else {
      sessionStorage.setItem(key, token);
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota restrictions; in-memory token + HttpOnly cookie still remain active
  }
}

class ApiClient {
  private customBaseUrl: string = '';
  private detectedBackend: ActiveBackendMode | null = null;
  private resolvedPhpBaseUrl: string | null = null;
  private lastMysqlStatus: MysqlStatus | null = null;
  private statusListeners: Set<(status: MysqlStatus | null) => void> = new Set();

  // Keep session Bearer tokens in memory AND browser session/local storage so reloads (Ctrl+Shift+R)
  // and cross-origin iframes where third-party cookies are blocked stay authenticated.
  private nodeToken: string | null = null;
  private phpToken: string | null = null;
  private rememberSession: boolean = true;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.customBaseUrl = localStorage.getItem('mysql_api_base_url') || '';
        this.rememberSession = localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
        this.nodeToken = readPersistedToken(NODE_TOKEN_KEY);
        this.phpToken = readPersistedToken(PHP_TOKEN_KEY);
        // Purge only legacy EduCore token keys
        LEGACY_TOKEN_KEYS.forEach((key) => {
          localStorage.removeItem(key);
          sessionStorage.removeItem(key);
        });
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  private getTokenForUrl(isNode: boolean): string | null {
    return isNode
      ? (this.nodeToken || readPersistedToken(NODE_TOKEN_KEY))
      : (this.phpToken || readPersistedToken(PHP_TOKEN_KEY));
  }

  public hasStoredToken(): boolean {
    return Boolean(this.getTokenForUrl(true) || this.getTokenForUrl(false));
  }

  public getRealtimeToken(): string | null {
    return this.getTokenForUrl(true);
  }

  public async ensureLiveConnectionContext(forceRefresh = false): Promise<{
    nodeAvailable: boolean;
    authenticated: boolean;
    token: string | null;
  }> {
    const existing = this.getRealtimeToken();
    if (!forceRefresh && existing && this.detectedBackend === 'node') {
      // Quick verify/refresh against /api/node-auth/me so stale tokens never cause a silent 401 WS 1006
      const meRes = await this.tryJsonFetch('/api/node-auth/me', { method: 'GET' });
      if (meRes.reachable) {
        this.detectedBackend = 'node';
        if (meRes.ok && meRes.data?.success && meRes.data?.token) {
          this.setNodeToken(String(meRes.data.token));
          return { nodeAvailable: true, authenticated: true, token: String(meRes.data.token) };
        }
        if (meRes.status === 401) {
          this.setNodeToken(null);
          // Retry once using cookie only in case localStorage held an expired token
          const cookieMe = await this.tryJsonFetch('/api/node-auth/me', { method: 'GET' });
          if (cookieMe.reachable && cookieMe.ok && cookieMe.data?.success && cookieMe.data?.token) {
            this.setNodeToken(String(cookieMe.data.token));
            return { nodeAvailable: true, authenticated: true, token: String(cookieMe.data.token) };
          }
          return { nodeAvailable: true, authenticated: false, token: null };
        }
      }
    }

    const probeNode = await this.tryJsonFetch('/api/node-auth/me', { method: 'GET' });
    if (probeNode.reachable) {
      this.detectedBackend = 'node';
      if (probeNode.ok && probeNode.data?.success) {
        const tok = probeNode.data.token ? String(probeNode.data.token) : this.getRealtimeToken();
        if (tok) this.setNodeToken(tok);
        return { nodeAvailable: true, authenticated: true, token: tok };
      }
      if (probeNode.status === 401 && existing) {
        this.setNodeToken(null);
        const cookieRetry = await this.tryJsonFetch('/api/node-auth/me', { method: 'GET' });
        if (cookieRetry.reachable && cookieRetry.ok && cookieRetry.data?.success && cookieRetry.data?.token) {
          this.setNodeToken(String(cookieRetry.data.token));
          return { nodeAvailable: true, authenticated: true, token: String(cookieRetry.data.token) };
        }
      }
      return { nodeAvailable: true, authenticated: false, token: null };
    }

    return { nodeAvailable: false, authenticated: false, token: null };
  }

  public async ensureRealtimeToken(forceRefresh = false): Promise<string | null> {
    const ctx = await this.ensureLiveConnectionContext(forceRefresh);
    return ctx.token;
  }

  public async sendLiveSignal(
    connId: string,
    payload: Record<string, unknown>
  ): Promise<{ reachable: boolean; ok: boolean; status: number; events: any[]; error?: string }> {
    const res = await this.tryJsonFetch('/api/node-live/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connId, ...payload }),
    });
    return {
      reachable: res.reachable,
      ok: res.ok && Boolean(res.data?.success),
      status: res.status,
      events: Array.isArray(res.data?.events) ? res.data.events : [],
      error: res.data?.message || res.rawError,
    };
  }

  public async pollLiveEvents(
    connId: string
  ): Promise<{ reachable: boolean; ok: boolean; status: number; events: any[]; error?: string }> {
    const res = await this.tryJsonFetch(`/api/node-live/events?connId=${encodeURIComponent(connId)}`, {
      method: 'GET',
    });
    return {
      reachable: res.reachable,
      ok: res.ok && Boolean(res.data?.success),
      status: res.status,
      events: Array.isArray(res.data?.events) ? res.data.events : [],
      error: res.data?.message || res.rawError,
    };
  }

  public clearTokens(): void {
    this.nodeToken = null;
    this.phpToken = null;
    writePersistedToken(NODE_TOKEN_KEY, null, false);
    writePersistedToken(PHP_TOKEN_KEY, null, false);
  }

  private setNodeToken(token: string | null, rememberMe?: boolean): void {
    const clean = token ? String(token).trim() : null;
    const persistLong = rememberMe !== undefined ? rememberMe : this.rememberSession;
    if (rememberMe !== undefined) {
      this.rememberSession = rememberMe;
      try {
        localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
      } catch {
        // Ignore storage restrictions
      }
    }
    this.nodeToken = clean;
    writePersistedToken(NODE_TOKEN_KEY, clean, persistLong);
  }

  private setPhpToken(token: string | null, rememberMe?: boolean): void {
    const clean = token ? String(token).trim() : null;
    const persistLong = rememberMe !== undefined ? rememberMe : this.rememberSession;
    if (rememberMe !== undefined) {
      this.rememberSession = rememberMe;
      try {
        localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');
      } catch {
        // Ignore storage restrictions
      }
    }
    this.phpToken = clean;
    writePersistedToken(PHP_TOKEN_KEY, clean, persistLong);
  }

  public getBaseUrl(): string {
    if (this.customBaseUrl) {
      return this.customBaseUrl.replace(/\/+$/, '');
    }
    if (this.resolvedPhpBaseUrl) {
      return this.resolvedPhpBaseUrl;
    }
    return '/backend-php/api';
  }

  public hasCustomBaseUrl(): boolean {
    return Boolean(this.customBaseUrl);
  }

  private getPhpBaseCandidates(): string[] {
    if (this.customBaseUrl) {
      return [this.customBaseUrl.replace(/\/+$/, '')];
    }
    if (this.resolvedPhpBaseUrl) {
      return [this.resolvedPhpBaseUrl];
    }
    const candidates = ['/backend-php/api', '/api'];
    if (typeof window !== 'undefined') {
      const path = window.location.pathname || '/';
      const dir = path.endsWith('/') ? path.slice(0, -1) : path.replace(/\/[^/]*$/, '');
      if (dir && dir !== '') {
        candidates.unshift(`${dir}/backend-php/api`, `${dir}/api`);
      }
    }
    return Array.from(new Set(candidates));
  }

  public getActiveBackendMode(): ActiveBackendMode {
    return this.detectedBackend || 'offline';
  }

  public getLastMysqlStatus(): MysqlStatus | null {
    return this.lastMysqlStatus;
  }

  public subscribeMysqlStatus(listener: (status: MysqlStatus | null) => void): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private emitMysqlStatus(status: MysqlStatus): MysqlStatus {
    this.lastMysqlStatus = status;
    this.statusListeners.forEach((fn) => {
      try {
        fn(status);
      } catch {
        // Ignore listener errors
      }
    });
    return status;
  }

  public setBaseUrl(url: string) {
    this.customBaseUrl = url.trim();
    this.detectedBackend = null;
    this.resolvedPhpBaseUrl = null;
    if (typeof window !== 'undefined') {
      try {
        if (this.customBaseUrl) {
          localStorage.setItem('mysql_api_base_url', this.customBaseUrl);
        } else {
          localStorage.removeItem('mysql_api_base_url');
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  private async tryJsonFetch(
    url: string,
    options: RequestInit = {}
  ): Promise<{ reachable: boolean; ok: boolean; status: number; data: any; rawError?: string }> {
    try {
      const isNode = url.startsWith('/api/node-');
      const authToken = this.getTokenForUrl(isNode);
      const res = await fetch(url, {
        credentials: 'include',
        cache: 'no-store',
        ...options,
        headers: {
          Accept: 'application/json',
          ...(authToken
            ? {
                Authorization: `Bearer ${authToken}`,
                'X-Ryn-Token': authToken,
              }
            : {}),
          ...(options.headers || {}),
        },
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = await res.text();
      const trimmed = rawText.replace(/^\uFEFF/, '').trim();

      // Detect SPA HTML fallback or raw HTML error pages
      if (trimmed.startsWith('<!') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML')) {
        return {
          reachable: false,
          ok: false,
          status: res.status,
          data: null,
          rawError: res.status >= 500 ? `Server returned HTTP ${res.status} HTML error.` : undefined,
        };
      }

      if (contentType.includes('application/json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          const data = JSON.parse(trimmed);
          return { reachable: true, ok: res.ok, status: res.status, data };
        } catch {
          return {
            reachable: false,
            ok: false,
            status: res.status,
            data: null,
            rawError: 'Backend returned malformed JSON.',
          };
        }
      }

      // PHP source returned unexecuted (e.g. Vite static dev server serving .php text)
      if (trimmed.startsWith('<?php')) {
        return { reachable: false, ok: false, status: res.status, data: null };
      }

      return { reachable: false, ok: false, status: res.status, data: null };
    } catch (err: any) {
      return {
        reachable: false,
        ok: false,
        status: 0,
        data: null,
        rawError: err?.message || 'Network request failed',
      };
    }
  }

  private async tryPhpJsonFetch(
    relativeEndpoint: string,
    options: RequestInit = {}
  ): Promise<{ reachable: boolean; ok: boolean; status: number; data: any; rawError?: string }> {
    const candidates = this.getPhpBaseCandidates();
    let lastRawError: string | undefined;
    for (const base of candidates) {
      const res = await this.tryJsonFetch(`${base}/${relativeEndpoint}`, options);
      // A 404 JSON response (e.g. Node Express production /api/* catch-all) means PHP is NOT hosted at this path
      if (res.reachable && res.status !== 404) {
        this.resolvedPhpBaseUrl = base;
        return res;
      }
      if (
        res.reachable &&
        res.status === 404 &&
        !this.hasCustomBaseUrl() &&
        typeof res.data?.message === 'string' &&
        res.data.message.includes('PHP backend endpoints are not available on the Node runtime')
      ) {
        this.detectedBackend = 'node';
        return { reachable: false, ok: false, status: 404, data: null };
      }
      if (res.rawError) {
        lastRawError = res.rawError;
      }
    }
    return { reachable: false, ok: false, status: 0, data: null, rawError: lastRawError };
  }

  /**
   * Fetch minimal public school branding (name, motto, logo) and tenant directory for the login screen
   */
  public async fetchPublicBranding(campusId?: string): Promise<{
    backend: ActiveBackendMode;
    system_info: any | null;
    tenants?: Array<{
      campus_id: string;
      name: string;
      code: string;
      motto?: string;
      logo_url?: string;
      logo_removed?: boolean;
      academic_year?: string;
    }>;
  }> {
    const cleanCampus = campusId && campusId.toLowerCase() !== 'all' ? campusId.trim() : '';
    const phpQuery = cleanCampus ? `sync.php?action=branding&campus_id=${encodeURIComponent(cleanCampus)}` : 'sync.php?action=branding';
    const nodeQuery = cleanCampus ? `/api/node-sync/branding?campus_id=${encodeURIComponent(cleanCampus)}` : '/api/node-sync/branding';

    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch(phpQuery, { method: 'GET' });
      if (phpRes.reachable && phpRes.data && typeof phpRes.data.success === 'boolean') {
        this.detectedBackend = 'php';
        return {
          backend: 'php',
          system_info: phpRes.data.system_info || null,
          tenants: Array.isArray(phpRes.data.tenants) ? phpRes.data.tenants : undefined,
        };
      }
    }

    const nodeRes = await this.tryJsonFetch(nodeQuery, { method: 'GET' });
    if (nodeRes.reachable && nodeRes.ok && nodeRes.data?.success) {
      this.detectedBackend = 'node';
      return {
        backend: 'node',
        system_info: nodeRes.data.system_info || null,
        tenants: Array.isArray(nodeRes.data.tenants) ? nodeRes.data.tenants : undefined,
      };
    }

    if (!this.detectedBackend) {
      this.detectedBackend = 'offline';
    }
    return { backend: this.detectedBackend || 'offline', system_info: null };
  }

  /**
   * Attempt authentication against PHP/MySQL first, then Node server backend.
   */
  public async loginBackend(
    username: string,
    password: string,
    rememberMe = false,
    campusId?: string
  ): Promise<{
    reachable: boolean;
    backend: ActiveBackendMode;
    success: boolean;
    user?: any;
    profile?: any;
    initialized?: boolean;
    databaseError?: boolean;
    error?: string;
  }> {
    const cleanCampus = campusId && campusId.trim() && campusId.trim().toUpperCase() !== 'ALL' ? campusId.trim() : undefined;
    const body = JSON.stringify({ username, password, rememberMe, ...(cleanCampus ? { campus_id: cleanCampus } : {}) });
    const headers = { 'Content-Type': 'application/json' };

    // 1. Try PHP/MySQL backend unless explicitly detected as Node
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=login', {
        method: 'POST',
        headers,
        body,
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        if (phpRes.ok && phpRes.data?.success) {
          if (phpRes.data.token) {
            this.setPhpToken(String(phpRes.data.token), rememberMe);
          }
          return {
            reachable: true,
            backend: 'php',
            success: true,
            user: phpRes.data.user,
            profile: phpRes.data.profile,
            initialized: phpRes.data.initialized !== false,
          };
        }
        const errHint = phpRes.data?.hint ? ` ${phpRes.data.hint}` : '';
        return {
          reachable: true,
          backend: 'php',
          success: false,
          databaseError: Boolean(phpRes.data?.database_error),
          error: (phpRes.data?.message || 'Invalid username or password.') + errHint,
        };
      }
    }

    // 2. Try Node server persistence backend (preview / Node server deployment)
    const nodeRes = await this.tryJsonFetch('/api/node-auth/login', {
      method: 'POST',
      headers,
      body,
    });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      if (nodeRes.ok && nodeRes.data?.success) {
        if (nodeRes.data.token) {
          this.setNodeToken(String(nodeRes.data.token), rememberMe);
        }
        return {
          reachable: true,
          backend: 'node',
          success: true,
          user: nodeRes.data.user,
          initialized: Boolean(nodeRes.data.initialized),
        };
      }
      return {
        reachable: true,
        backend: 'node',
        success: false,
        error: nodeRes.data?.message || 'Invalid username or password.',
      };
    }

    this.detectedBackend = 'offline';
    return { reachable: false, backend: 'offline', success: false };
  }

  public async loginWithFirebaseIdToken(
    idToken: string,
    rememberMe = true
  ): Promise<{
    reachable: boolean;
    success: boolean;
    user?: any;
    initialized?: boolean;
    error?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-auth/firebase-login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ rememberMe }),
    });
    if (res.reachable) {
      this.detectedBackend = 'node';
      if (res.ok && res.data?.success) {
        if (res.data.token) {
          this.setNodeToken(String(res.data.token), rememberMe);
        }
        return {
          reachable: true,
          success: true,
          user: res.data.user,
          initialized: Boolean(res.data.initialized),
        };
      }
      return {
        reachable: true,
        success: false,
        error: res.data?.message || 'Google Sign-In failed.',
      };
    }
    return { reachable: false, success: false, error: 'Authentication server is unreachable.' };
  }

  public async logoutBackend(): Promise<void> {
    const phpTok = this.getTokenForUrl(false);
    const nodeTok = this.getTokenForUrl(true);
    const shouldCallPhp = this.detectedBackend === 'php' || this.detectedBackend === null || this.hasCustomBaseUrl();
    const shouldCallNode = this.detectedBackend === 'node' || this.detectedBackend === null;

    // Clear stored tokens synchronously BEFORE awaiting network requests so a rapid re-login never gets wiped
    this.clearTokens();

    if (shouldCallPhp) {
      await this.tryPhpJsonFetch('auth.php?action=logout', {
        method: 'POST',
        headers: phpTok ? { Authorization: `Bearer ${phpTok}`, 'X-Ryn-Token': phpTok } : undefined,
      });
    }
    if (shouldCallNode) {
      await this.tryJsonFetch('/api/node-auth/logout', {
        method: 'POST',
        headers: nodeTok ? { Authorization: `Bearer ${nodeTok}`, 'X-Ryn-Token': nodeTok } : undefined,
      });
    }
  }

  public async changePasswordBackend(
    currentPassword: string,
    newPassword: string
  ): Promise<{ reachable: boolean; success: boolean; message?: string }> {
    const body = JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    });
    const headers = { 'Content-Type': 'application/json' };

    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=change_password', {
        method: 'POST',
        headers,
        body,
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.data?.success),
          message: phpRes.data?.message,
        };
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-auth/change-password', {
      method: 'POST',
      headers,
      body,
    });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.data?.success),
        message: nodeRes.data?.message,
      };
    }

    return { reachable: false, success: false };
  }

  public async verifyPasswordBackend(
    username: string,
    password: string
  ): Promise<{ reachable: boolean; valid: boolean; message?: string }> {
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend === 'node' || !this.hasCustomBaseUrl()) {
      const nodeRes = await this.tryJsonFetch('/api/node-auth/verify-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({ password }),
      });
      if (nodeRes.reachable && nodeRes.status !== 404) {
        this.detectedBackend = 'node';
        return {
          reachable: true,
          valid: Boolean(nodeRes.ok && nodeRes.data?.success),
          message: nodeRes.data?.message,
        };
      }
    }

    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=login', {
        method: 'POST',
        headers,
        body: JSON.stringify({ username, password }),
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        if (phpRes.ok && phpRes.data?.success && phpRes.data?.token) {
          this.setPhpToken(String(phpRes.data.token));
        }
        return {
          reachable: true,
          valid: Boolean(phpRes.ok && phpRes.data?.success),
          message: phpRes.data?.message || 'Incorrect password. Please try again.',
        };
      }
    }

    return { reachable: false, valid: false };
  }

  public async acknowledgeFirstLoginBackend(): Promise<{ reachable: boolean; success: boolean }> {
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=acknowledge_first_login', {
        method: 'POST',
        headers,
        body: '{}',
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return { reachable: true, success: Boolean(phpRes.data?.success) };
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-auth/acknowledge-first-login', {
      method: 'POST',
      headers,
      body: '{}',
    });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return { reachable: true, success: Boolean(nodeRes.data?.success) };
    }

    return { reachable: false, success: false };
  }

  public async checkBackendSession(): Promise<{
    reachable: boolean;
    backend: ActiveBackendMode;
    authenticated: boolean;
    user?: any;
    profile?: any;
    initialized?: boolean;
  }> {
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=me', { method: 'GET' });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        if (phpRes.ok && phpRes.data?.success && phpRes.data?.user) {
          if (phpRes.data.token) {
            this.setPhpToken(String(phpRes.data.token));
          }
          return {
            reachable: true,
            backend: 'php',
            authenticated: true,
            user: phpRes.data.user,
            profile: phpRes.data.profile,
            initialized: phpRes.data.initialized !== false,
          };
        }
        return { reachable: true, backend: 'php', authenticated: false };
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-auth/me', { method: 'GET' });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      if (nodeRes.ok && nodeRes.data?.success && nodeRes.data?.user) {
        if (nodeRes.data.token) {
          this.setNodeToken(String(nodeRes.data.token));
        }
        return {
          reachable: true,
          backend: 'node',
          authenticated: true,
          user: nodeRes.data.user,
          initialized: Boolean(nodeRes.data.initialized),
        };
      }
      return { reachable: true, backend: 'node', authenticated: false };
    }

    this.detectedBackend = 'offline';
    return { reachable: false, backend: 'offline', authenticated: false };
  }

  /**
   * Test connection to active server database (MySQL on PHP or Node server store)
   */
  public async checkMysqlHealth(): Promise<MysqlStatus> {
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=ping', { method: 'GET' });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        const data = phpRes.data || {};
        return this.emitMysqlStatus({
          connected: Boolean(phpRes.ok && data.connected),
          is_mysql: data.is_mysql !== false,
          server: data.server || 'MySQL (PHP PDO)',
          mysql_version: data.mysql_version,
          database_name: data.database_name,
          table_counts: data.table_counts,
          error: (phpRes.ok && data.connected)
            ? undefined
            : (data.error || data.message || `HTTP ${phpRes.status}`),
          hint: data.hint,
          lastChecked: new Date().toLocaleTimeString(),
        });
      }

      if (this.hasCustomBaseUrl()) {
        return this.emitMysqlStatus({
          connected: false,
          is_mysql: true,
          server: 'MySQL (PHP PDO)',
          error: phpRes.rawError || `Could not reach PHP API at ${this.getBaseUrl()}/sync.php?action=ping`,
          hint: 'Verify the API URL points to your PHP backend folder containing sync.php, and that Apache/Nginx executes PHP files.',
          lastChecked: new Date().toLocaleTimeString(),
        });
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-sync/ping', { method: 'GET' });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      if (nodeRes.ok && nodeRes.data?.connected) {
        const data = nodeRes.data;
        return this.emitMysqlStatus({
          connected: true,
          is_mysql: false,
          server: data.server || 'Node Persistent Storage',
          storage_engine: data.storage_engine || 'JSON File Store',
          database_name: data.database_name || '.ryn-data/school-state.json',
          table_counts: data.table_counts,
          lastChecked: new Date().toLocaleTimeString(),
        });
      }
      return this.emitMysqlStatus({
        connected: false,
        is_mysql: false,
        server: 'Node Persistent Storage',
        error: nodeRes.data?.message || `HTTP ${nodeRes.status}`,
        hint: nodeRes.status === 401
          ? 'Sign in with a live staff or administrator account to synchronize with the server store.'
          : undefined,
        lastChecked: new Date().toLocaleTimeString(),
      });
    }

    return this.emitMysqlStatus({
      connected: false,
      error:
        nodeRes.rawError ||
        (typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'Browser is offline (no internet/network connection).'
          : 'Could not reach backend server (offline / local cache mode).'),
      hint: 'Live database sync requires either the Node backend ("npm start" / "npm run dev", not static vite preview or GitHub Pages) or PHP/MySQL hosting with backend-php/ uploaded and Database.php configured.',
      lastChecked: new Date().toLocaleTimeString(),
    });
  }

  /**
   * Push updated school state into live server storage (MySQL on PHP or Node store)
   */
  public async pushStateToMysql(state: any): Promise<{
    success: boolean;
    message: string;
    updated_at?: string;
    unauthorized?: boolean;
  }> {
    const body = JSON.stringify(state);
    const headers = { 'Content-Type': 'application/json' };

    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=push', {
        method: 'POST',
        headers,
        body,
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        const hint = phpRes.data?.hint ? ` (${phpRes.data.hint})` : '';
        return {
          success: Boolean(phpRes.ok && phpRes.data?.success),
          message: (phpRes.data?.message || (phpRes.data?.success ? 'Synced to MySQL' : 'Sync failed')) + hint,
          updated_at: phpRes.data?.updated_at,
          unauthorized: phpRes.status === 401,
        };
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-sync/push', {
      method: 'POST',
      headers,
      body,
    });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        message: nodeRes.data?.message || (nodeRes.data?.success ? 'Saved on server' : 'Sync failed'),
        updated_at: nodeRes.data?.updated_at,
        unauthorized: nodeRes.status === 401,
      };
    }

    return {
      success: false,
      message: 'Backend server is not reachable right now.',
    };
  }

  /**
   * Push student-owned submissions (homework, CBT exam answers, syllabus study progress)
   */
  public async pushStudentActivity(payload: {
    homework_submissions?: any[];
    online_exam_submissions?: any[];
    student_topic_progress?: any[];
    jolly_phonics_plans?: any[];
    live_lesson_attendance?: any[];
    live_lesson_join_requests?: any[];
    passport_photo_url?: string | null;
  }): Promise<{ success: boolean; updated_at?: string; unauthorized?: boolean; message?: string }> {
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=student_activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          success: Boolean(phpRes.ok && phpRes.data?.success),
          updated_at: phpRes.data?.updated_at,
          unauthorized: phpRes.status === 401,
        };
      }
    }
    const res = await this.tryJsonFetch('/api/node-sync/student-activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      success: Boolean(res.reachable && res.ok && res.data?.success),
      updated_at: res.data?.updated_at,
      unauthorized: res.reachable && res.status === 401,
      message: res.data?.message,
    };
  }

  public async sendBulkSms(payload: {
    title: string;
    message: string;
    audience: string;
    target_class_id?: number;
    target_class_name?: string;
    recipients: Array<{ name: string; phone: string; role?: string }>;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    campaign?: any;
    gateway_configured?: boolean;
    updated_at?: string;
    message: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-communication/send-sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        campaign: res.data?.campaign,
        gateway_configured: Boolean(res.data?.gateway_configured),
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'SMS campaign recorded.' : 'Failed to process SMS campaign.'),
      };
    }
    return {
      reachable: false,
      success: false,
      gateway_configured: false,
      message: 'Backend server unreachable; campaign logged locally in browser.',
    };
  }

  public async sendEmailAlert(payload: {
    subject: string;
    body: string;
    category: string;
    audience: string;
    target_class_id?: number;
    target_class_name?: string;
    recipients: Array<{ name: string; email: string; role?: string }>;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    alert?: any;
    gateway_configured?: boolean;
    updated_at?: string;
    message: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-communication/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        alert: res.data?.alert,
        gateway_configured: Boolean(res.data?.gateway_configured),
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'Email alert recorded.' : 'Failed to process email alert.'),
      };
    }
    return {
      reachable: false,
      success: false,
      gateway_configured: false,
      message: 'Backend server unreachable; email alert logged locally in browser.',
    };
  }

  public async pushCommunicationActivity(payload: {
    internal_messages?: any[];
    parent_teacher_messages?: any[];
    discussion_posts?: any[];
    polls?: any[];
    event_reminders?: any[];
    school_tasks?: any[];
  }): Promise<{ success: boolean; updated_at?: string; unauthorized?: boolean; message?: string }> {
    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      return { success: true };
    }
    const res = await this.tryJsonFetch('/api/node-communication/activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.reachable || res.status === 404) {
      return { success: true };
    }
    return {
      success: Boolean(res.ok && res.data?.success),
      updated_at: res.data?.updated_at,
      unauthorized: res.status === 401,
      message: res.data?.message,
    };
  }

  public async submitHrLeaveAction(payload: {
    action: 'submit' | 'cancel' | 'approved' | 'rejected';
    leave_id?: string;
    employee_id?: string;
    leave_type?: string;
    start_date?: string;
    end_date?: string;
    reason?: string;
    notes?: string;
  }): Promise<{ success: boolean; leave?: any; updated_at?: string; message?: string }> {
    const res = await this.tryJsonFetch('/api/node-hr/leave-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      success: Boolean(res.reachable && res.ok && res.data?.success),
      leave: res.data?.leave,
      updated_at: res.data?.updated_at,
      message: res.data?.message,
    };
  }

  public async requestEmailPasswordReset(identifier: string): Promise<{
    reachable: boolean;
    success: boolean;
    email_delivery?: 'sent' | 'unconfigured' | 'failed';
    message: string;
  }> {
    const body = JSON.stringify({ identifier });
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=request_email_reset', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.data?.success),
          email_delivery: phpRes.data?.email_delivery,
          message: phpRes.data?.message || 'Request processed.',
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-auth/request-email-reset', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.data?.success),
        email_delivery: nodeRes.data?.email_delivery,
        message: nodeRes.data?.message || 'Request processed.',
      };
    }
    return {
      reachable: false,
      success: false,
      message: 'Server unreachable. You can submit an offline reset request or contact your School Admin.',
    };
  }

  public async confirmEmailPasswordReset(
    identifier: string,
    code: string,
    newPassword: string
  ): Promise<{ reachable: boolean; success: boolean; message: string }> {
    const body = JSON.stringify({ identifier, code, new_password: newPassword });
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=confirm_email_reset', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          message: phpRes.data?.message || (phpRes.ok ? 'Password reset.' : 'Verification failed.'),
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-auth/confirm-email-reset', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        message: nodeRes.data?.message || (nodeRes.ok ? 'Password reset.' : 'Verification failed.'),
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  public async requestAdminPasswordReset(
    identifier: string,
    reason?: string,
    campusId?: string
  ): Promise<{ reachable: boolean; success: boolean; message: string }> {
    const cleanCampus = campusId && campusId.trim() && campusId.trim().toUpperCase() !== 'ALL' ? campusId.trim() : undefined;
    const body = JSON.stringify({ identifier, reason, ...(cleanCampus ? { campus_id: cleanCampus } : {}) });
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=request_admin_reset', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          message: phpRes.data?.message || 'Reset request submitted.',
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-auth/request-admin-reset', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        message: nodeRes.data?.message || 'Reset request submitted.',
      };
    }
    return { reachable: false, success: false, message: 'Saved locally (offline mode).' };
  }

  public async resolvePasswordResetRequest(params: {
    request_id: string;
    action: 'approve' | 'reject';
    new_password?: string;
    admin_note?: string;
  }): Promise<{ reachable: boolean; success: boolean; request?: any; message: string; updated_at?: string }> {
    const body = JSON.stringify(params);
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=resolve_reset_request', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          request: phpRes.data?.request,
          updated_at: phpRes.data?.updated_at,
          message: phpRes.data?.message || 'Updated.',
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-auth/resolve-reset-request', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        request: nodeRes.data?.request,
        updated_at: nodeRes.data?.updated_at,
        message: nodeRes.data?.message || 'Updated.',
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  public async adminSetUserPassword(
    targetUserId: number,
    newPassword: string
  ): Promise<{ reachable: boolean; success: boolean; message: string; updated_at?: string }> {
    const body = JSON.stringify({ target_user_id: targetUserId, new_password: newPassword });
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=admin_set_password', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          updated_at: phpRes.data?.updated_at,
          message: phpRes.data?.message || 'Password updated.',
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-auth/admin-set-password', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        updated_at: nodeRes.data?.updated_at,
        message: nodeRes.data?.message || 'Password updated.',
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  public async parentResetChildPassword(
    studentId: number,
    newPassword: string
  ): Promise<{ reachable: boolean; success: boolean; message: string; updated_at?: string }> {
    const body = JSON.stringify({ student_id: studentId, new_password: newPassword });
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=parent_reset_child_password', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          updated_at: phpRes.data?.updated_at,
          message: phpRes.data?.message || 'Child password updated.',
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-auth/parent-reset-child-password', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        updated_at: nodeRes.data?.updated_at,
        message: nodeRes.data?.message || 'Child password updated.',
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  public async parentRequestAdminReset(params: {
    target_scope: 'self' | 'student';
    student_id?: number;
    reason?: string;
  }): Promise<{ reachable: boolean; success: boolean; request?: any; message: string; updated_at?: string }> {
    const body = JSON.stringify(params);
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('auth.php?action=parent_request_admin_reset', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          request: phpRes.data?.request,
          updated_at: phpRes.data?.updated_at,
          message: phpRes.data?.message || 'Reset request sent to Admin.',
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-auth/parent-request-admin-reset', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        request: nodeRes.data?.request,
        updated_at: nodeRes.data?.updated_at,
        message: nodeRes.data?.message || 'Reset request sent to Admin.',
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  /**
   * Authenticated student creates & links a guardian/parent user account on the backend
   */
  public async createParentAccountAsStudent(payload: {
    full_name: string;
    username: string;
    email?: string;
    password: string;
  }): Promise<{
    success: boolean;
    reachable: boolean;
    user?: any;
    student?: any;
    updated_at?: string;
    message: string;
  }> {
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=student_create_parent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          success: Boolean(phpRes.ok && phpRes.data?.success),
          reachable: true,
          user: phpRes.data?.user,
          student: phpRes.data?.student,
          updated_at: phpRes.data?.updated_at,
          message: phpRes.data?.message || (phpRes.ok ? 'Parent account created.' : 'Failed to create parent account.'),
        };
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-auth/student-create-parent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return {
        success: Boolean(nodeRes.ok && nodeRes.data?.success),
        reachable: true,
        user: nodeRes.data?.user,
        student: nodeRes.data?.student,
        updated_at: nodeRes.data?.updated_at,
        message: nodeRes.data?.message || (nodeRes.ok ? 'Parent account created.' : 'Failed to create parent account.'),
      };
    }

    return {
      success: false,
      reachable: false,
      message: 'Backend server unreachable; saving in local cache mode.',
    };
  }

  /**
   * Pull latest data from live backend (MySQL on PHP or Node server store)
   */
  public async pullStateFromMysql(since?: string, campusId?: string): Promise<{
    success: boolean;
    initialized?: boolean;
    unchanged?: boolean;
    unauthorized?: boolean;
    updated_at?: string;
    data?: any;
    message?: string;
  }> {
    const params: string[] = [];
    if (since) params.push(`since=${encodeURIComponent(since)}`);
    if (campusId && campusId.trim()) {
      const normCampus = campusId.trim().toUpperCase() === 'ALL' ? 'ALL' : campusId.trim();
      params.push(`campus_id=${encodeURIComponent(normCampus)}`);
    }
    const qsSuffix = params.length > 0 ? `&${params.join('&')}` : '';
    const nodeQs = params.length > 0 ? `?${params.join('&')}` : '';

    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch(`sync.php?action=pull${qsSuffix}`, { method: 'GET' });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        if (!phpRes.ok || !phpRes.data?.success) {
          return {
            success: false,
            unauthorized: phpRes.status === 401,
            message: phpRes.data?.message || 'Failed to pull data from MySQL.',
          };
        }
        return {
          success: true,
          initialized: phpRes.data.initialized !== false,
          unchanged: Boolean(phpRes.data.unchanged),
          updated_at: phpRes.data.updated_at,
          data: phpRes.data.data,
        };
      }
    }

    const nodeRes = await this.tryJsonFetch(`/api/node-sync/pull${nodeQs}`, { method: 'GET' });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      if (!nodeRes.ok || !nodeRes.data?.success) {
        return {
          success: false,
          unauthorized: nodeRes.status === 401,
          message: nodeRes.data?.message || 'Failed to pull data from server.',
        };
      }
      return {
        success: true,
        initialized: Boolean(nodeRes.data.initialized),
        unchanged: Boolean(nodeRes.data.unchanged),
        updated_at: nodeRes.data.updated_at,
        data: nodeRes.data.data,
      };
    }

    return {
      success: false,
      message: 'Network error during server sync.',
    };
  }

  /**
   * Execute SQL query against live MySQL host (PHP) or read-only inspection against Node store
   */
  public async executeMysqlQuery(sql: string): Promise<MysqlQueryResult> {
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: sql }),
      });
      if (phpRes.reachable) {
        if (!phpRes.ok || !phpRes.data?.success) {
          return {
            success: false,
            message: phpRes.data?.message || `HTTP ${phpRes.status}`,
          };
        }
        return phpRes.data;
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-sync/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    if (nodeRes.reachable) {
      if (!nodeRes.ok || !nodeRes.data?.success) {
        return {
          success: false,
          message: nodeRes.data?.message || `HTTP ${nodeRes.status}`,
        };
      }
      return nodeRes.data;
    }

    return {
      success: false,
      message: 'Live SQL console requires a reachable PHP/MySQL or Node backend server.',
    };
  }

  public async logResultDownload(payload: {
    action_type: string;
    target_student_id?: number;
    target_student_name?: string;
    target_admission_no?: string;
    target_class_name?: string;
    student_count?: number;
    term: string;
    details?: string;
  }): Promise<{ success: boolean; entry?: any }> {
    const body = JSON.stringify(payload);
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=log_download', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return { success: Boolean(phpRes.ok && phpRes.data?.success), entry: phpRes.data?.entry };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-audit/download', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      return { success: Boolean(nodeRes.ok && nodeRes.data?.success), entry: nodeRes.data?.entry };
    }
    return { success: false };
  }

  public async fetchAuditLogs(): Promise<{
    success: boolean;
    login_audit_logs: any[];
    result_download_logs: any[];
    message?: string;
  }> {
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=audit_logs', { method: 'GET' });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        if (phpRes.ok && phpRes.data?.success) {
          return {
            success: true,
            login_audit_logs: Array.isArray(phpRes.data.login_audit_logs) ? phpRes.data.login_audit_logs : [],
            result_download_logs: Array.isArray(phpRes.data.result_download_logs) ? phpRes.data.result_download_logs : [],
          };
        }
        return {
          success: false,
          login_audit_logs: [],
          result_download_logs: [],
          message: phpRes.data?.message || 'Unable to load audit logs.',
        };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-audit/logs', { method: 'GET' });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      if (nodeRes.ok && nodeRes.data?.success) {
        return {
          success: true,
          login_audit_logs: Array.isArray(nodeRes.data.login_audit_logs) ? nodeRes.data.login_audit_logs : [],
          result_download_logs: Array.isArray(nodeRes.data.result_download_logs) ? nodeRes.data.result_download_logs : [],
        };
      }
      return {
        success: false,
        login_audit_logs: [],
        result_download_logs: [],
        message: nodeRes.data?.message || 'Unable to load audit logs.',
      };
    }
    return { success: false, login_audit_logs: [], result_download_logs: [], message: 'Server unreachable.' };
  }

  public async clearAuditLogs(scope: 'login' | 'download' | 'all' = 'all'): Promise<{ success: boolean }> {
    const body = JSON.stringify({ scope });
    const headers = { 'Content-Type': 'application/json' };
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=clear_audit_logs', { method: 'POST', headers, body });
      if (phpRes.reachable) {
        return { success: Boolean(phpRes.ok && phpRes.data?.success) };
      }
    }
    const nodeRes = await this.tryJsonFetch('/api/node-audit/clear', { method: 'POST', headers, body });
    if (nodeRes.reachable) {
      return { success: Boolean(nodeRes.ok && nodeRes.data?.success) };
    }
    return { success: false };
  }

  public async verifyMobileMoneyPayment(payload: {
    fee_id: number;
    channel: 'MTN Mobile Money' | 'Airtel Money' | 'Zamtel Kwacha';
    reference_no: string;
    payer_phone: string;
    amount: number;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    pending_verification?: boolean;
    fee?: any;
    transaction?: any;
    verification?: any;
    auto_unlocked_results?: boolean;
    updated_at?: string;
    message: string;
  }> {
    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=verify_mobile_money', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          pending_verification: Boolean(phpRes.data?.pending_verification),
          fee: phpRes.data?.fee,
          transaction: phpRes.data?.transaction,
          verification: phpRes.data?.verification,
          auto_unlocked_results: Boolean(phpRes.data?.auto_unlocked_results),
          updated_at: phpRes.data?.updated_at,
          message: phpRes.data?.message || (phpRes.ok ? 'Mobile money payment processed.' : 'Verification failed.'),
        };
      }
    }

    const res = await this.tryJsonFetch('/api/node-finance/verify-mobile-money', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      this.detectedBackend = 'node';
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        pending_verification: Boolean(res.data?.pending_verification),
        fee: res.data?.fee,
        transaction: res.data?.transaction,
        verification: res.data?.verification,
        auto_unlocked_results: Boolean(res.data?.auto_unlocked_results),
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'Mobile money payment verified.' : 'Verification failed.'),
      };
    }
    return {
      reachable: false,
      success: false,
      message: 'Backend server unreachable; unable to verify mobile money payment online.',
    };
  }

  public async confirmPendingMobileMoney(
    verificationId: string,
    decision: 'approve' | 'reject'
  ): Promise<{
    reachable: boolean;
    success: boolean;
    fee?: any;
    transaction?: any;
    verification?: any;
    auto_unlocked_results?: boolean;
    updated_at?: string;
    message: string;
  }> {
    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=confirm_pending_momo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verification_id: verificationId, decision }),
      });
      if (phpRes.reachable) {
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          fee: phpRes.data?.fee,
          transaction: phpRes.data?.transaction,
          verification: phpRes.data?.verification,
          auto_unlocked_results: Boolean(phpRes.data?.auto_unlocked_results),
          updated_at: phpRes.data?.updated_at,
          message: phpRes.data?.message || (phpRes.ok ? 'Processed.' : 'Action failed.'),
        };
      }
    }

    const res = await this.tryJsonFetch('/api/node-finance/confirm-pending-momo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verification_id: verificationId, decision }),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        fee: res.data?.fee,
        transaction: res.data?.transaction,
        verification: res.data?.verification,
        auto_unlocked_results: Boolean(res.data?.auto_unlocked_results),
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'Processed.' : 'Action failed.'),
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  public async fetchQuickBooksStatus(): Promise<{
    reachable: boolean;
    configured: boolean;
    mode: 'oauth2_api_ready' | 'journal_export_mode';
    realm_id_masked?: string | null;
  }> {
    const res = await this.tryJsonFetch('/api/node-finance/quickbooks-status', { method: 'GET' });
    if (res.reachable && res.ok && res.data?.success) {
      return {
        reachable: true,
        configured: Boolean(res.data.configured),
        mode: res.data.mode === 'oauth2_api_ready' ? 'oauth2_api_ready' : 'journal_export_mode',
        realm_id_masked: res.data.realm_id_masked || null,
      };
    }
    return { reachable: res.reachable, configured: false, mode: 'journal_export_mode' };
  }

  public async startCbtExamSession(examId: string): Promise<{
    reachable: boolean;
    success: boolean;
    started_at?: string;
    expires_at?: string;
    remaining_seconds?: number;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-exam/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exam_id: examId }),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        started_at: res.data?.started_at,
        expires_at: res.data?.expires_at,
        remaining_seconds: typeof res.data?.remaining_seconds === 'number' ? res.data.remaining_seconds : undefined,
        message: res.data?.message,
      };
    }
    return { reachable: false, success: false };
  }

  public async submitCbtExamServer(payload: {
    exam_id: string;
    submission_id?: string;
    answers: Array<{ question_id: string; answer: string }> | Record<string, string>;
    time_spent_seconds?: number;
    tab_switch_count?: number;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    submission?: any;
    updated_at?: string;
    message?: string;
  }> {
    const normalizedAnswers = Array.isArray(payload.answers)
      ? payload.answers
      : Object.entries(payload.answers || {}).map(([question_id, answer]) => ({ question_id, answer: String(answer ?? '') }));
    const res = await this.tryJsonFetch('/api/node-exam/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exam_id: payload.exam_id,
        submission_id: payload.submission_id,
        answers: normalizedAnswers,
        time_spent_seconds: payload.time_spent_seconds,
        tab_switch_count: payload.tab_switch_count,
      }),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        submission: res.data?.submission,
        updated_at: res.data?.updated_at,
        message: res.data?.message,
      };
    }
    return { reachable: false, success: false };
  }

  public async uploadServerFile(payload: {
    filename: string;
    data_base64: string;
    mime_type: string;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    url?: string;
    file_name?: string;
    mime_type?: string;
    size_bytes?: number;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success && res.data?.url),
        url: res.data?.url,
        file_name: res.data?.file_name,
        mime_type: res.data?.mime_type,
        size_bytes: res.data?.size_bytes,
        message: res.data?.message,
      };
    }
    return { reachable: false, success: false, message: 'Upload server unreachable.' };
  }

  public async fetchLiveIceConfig(): Promise<{
    reachable: boolean;
    iceServers: RTCIceServer[];
    turnConfigured: boolean;
    recommendedMaxP2pParticipants: number;
  }> {
    const res = await this.tryJsonFetch('/api/node-live/ice-config', { method: 'GET' });
    if (res.reachable && res.ok && res.data?.success && Array.isArray(res.data.iceServers)) {
      return {
        reachable: true,
        iceServers: res.data.iceServers,
        turnConfigured: Boolean(res.data.turnConfigured),
        recommendedMaxP2pParticipants: Number(res.data.recommendedMaxP2pParticipants || 8),
      };
    }
    return {
      reachable: res.reachable,
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }],
      turnConfigured: false,
      recommendedMaxP2pParticipants: 8,
    };
  }

  public async fetchLessonRecordings(): Promise<{ reachable: boolean; recordings: any[] }> {
    const res = await this.tryJsonFetch('/api/node-live/recordings', { method: 'GET' });
    if (res.reachable && res.ok && res.data?.success) {
      return {
        reachable: true,
        recordings: Array.isArray(res.data.recordings) ? res.data.recordings : [],
      };
    }
    return { reachable: res.reachable, recordings: [] };
  }

  public async saveLessonRecording(payload: {
    recording_id?: string;
    lesson_id: string;
    title: string;
    subject: string;
    class_id?: number;
    class_name?: string;
    video_url: string;
    duration_seconds: number;
    whiteboard_snapshot?: any[];
  }): Promise<{ reachable: boolean; success: boolean; recording?: any }> {
    const res = await this.tryJsonFetch('/api/node-live/recordings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      recording: res.data?.recording,
    };
  }

  public async retrySmsCampaign(campaignId: string): Promise<{
    reachable: boolean;
    success: boolean;
    campaign?: any;
    gateway_configured?: boolean;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-communication/retry-sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaign_id: campaignId }),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      campaign: res.data?.campaign,
      gateway_configured: Boolean(res.data?.gateway_configured),
      message: res.data?.message,
    };
  }

  public async retryEmailAlert(alertId: string): Promise<{
    reachable: boolean;
    success: boolean;
    alert?: any;
    gateway_configured?: boolean;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-communication/retry-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alert_id: alertId }),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      alert: res.data?.alert,
      gateway_configured: Boolean(res.data?.gateway_configured),
      message: res.data?.message,
    };
  }

  public async linkParentSibling(payload: {
    admission_no: string;
    dob: string;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    student?: any;
    updated_at?: string;
    message: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-parent/link-child', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        student: res.data?.student,
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'Child linked.' : 'Unable to link child.'),
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  public async fetchPublicAdmissionsOptions(campusId?: string): Promise<{
    reachable: boolean;
    campuses: Array<{ campus_id: string; name: string; code?: string }>;
    classes: Array<{ class_id: number; class_name: string; section: string; campus_id?: string }>;
  }> {
    const cleanCampus = campusId && campusId.toLowerCase() !== 'all' ? campusId.trim() : '';
    const phpPath = cleanCampus
      ? `sync.php?action=admission_options&campus_id=${encodeURIComponent(cleanCampus)}`
      : 'sync.php?action=admission_options';
    const nodePath = cleanCampus
      ? `/api/node-public/admissions-options?campus_id=${encodeURIComponent(cleanCampus)}`
      : '/api/node-public/admissions-options';

    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch(phpPath, { method: 'GET' });
      if (phpRes.reachable && phpRes.ok && phpRes.data?.success) {
        return {
          reachable: true,
          campuses: Array.isArray(phpRes.data.campuses) ? phpRes.data.campuses : [],
          classes: Array.isArray(phpRes.data.classes) ? phpRes.data.classes : [],
        };
      }
    }
    const res = await this.tryJsonFetch(nodePath, { method: 'GET' });
    if (res.reachable && res.ok && res.data?.success) {
      return {
        reachable: true,
        campuses: Array.isArray(res.data.campuses) ? res.data.campuses : [],
        classes: Array.isArray(res.data.classes) ? res.data.classes : [],
      };
    }
    return { reachable: res.reachable, campuses: [], classes: [] };
  }

  public async fetchTenants(): Promise<{
    reachable: boolean;
    success: boolean;
    is_superadmin?: boolean;
    tenants: any[];
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-tenants', { method: 'GET' });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        is_superadmin: Boolean(res.data?.is_superadmin),
        tenants: Array.isArray(res.data?.tenants) ? res.data.tenants : [],
        message: res.data?.message,
      };
    }
    return { reachable: false, success: false, tenants: [] };
  }

  public async onboardSchoolTenant(payload: {
    name: string;
    code: string;
    campus_type?: string;
    motto?: string;
    center_no?: string;
    description?: string;
    total_capacity?: number;
    address?: string;
    phone?: string;
    email?: string;
    principal_name?: string;
    curriculum_system?: string;
    academic_year?: string;
    current_term?: string;
    currency_symbol?: string;
    currency_code?: string;
    subscription_plan?: 'starter' | 'standard' | 'pro' | 'enterprise';
    has_transport_service?: boolean;
    has_meal_card_service?: boolean;
    has_boarding_service?: boolean;
    admin_full_name?: string;
    admin_username: string;
    admin_email?: string;
    admin_password: string;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    campus?: any;
    admin_user?: any;
    updated_at?: string;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-tenants/onboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        campus: res.data?.campus,
        admin_user: res.data?.admin_user,
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'School tenant onboarded.' : 'Failed to onboard school.'),
      };
    }
    return {
      reachable: false,
      success: false,
      message: 'Backend server unreachable; onboarding locally.',
    };
  }

  public async updateSchoolTenant(
    campusId: string,
    payload: Record<string, any>
  ): Promise<{
    reachable: boolean;
    success: boolean;
    campus?: any;
    updated_at?: string;
    message?: string;
  }> {
    const res = await this.tryJsonFetch(`/api/node-tenants/${encodeURIComponent(campusId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        campus: res.data?.campus,
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'School profile updated.' : 'Failed to update school tenant.'),
      };
    }
    return {
      reachable: false,
      success: false,
      message: 'Backend server unreachable; updating locally.',
    };
  }

  public async deleteSchoolTenant(campusId: string): Promise<{
    reachable: boolean;
    success: boolean;
    campus_id?: string;
    updated_at?: string;
    message?: string;
  }> {
    const res = await this.tryJsonFetch(`/api/node-tenants/${encodeURIComponent(campusId)}`, {
      method: 'DELETE',
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        campus_id: res.data?.campus_id,
        updated_at: res.data?.updated_at,
        message: res.data?.message || (res.ok ? 'School tenant deleted.' : 'Failed to remove school tenant.'),
      };
    }
    return {
      reachable: false,
      success: false,
      message: 'Backend server unreachable; deleting locally.',
    };
  }

  public async submitPublicAdmissionInquiry(payload: {
    first_name: string;
    last_name: string;
    gender: 'Male' | 'Female' | 'Other';
    dob: string;
    applying_class_id: number;
    applying_class_name?: string;
    guardian_name: string;
    guardian_phone: string;
    guardian_email?: string;
    previous_school?: string;
    campus_id?: string;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    application_no?: string;
    status?: string;
    applying_class_name?: string;
    entrance_exam_status?: string;
    entrance_exam_band?: string;
    message: string;
  }> {
    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=admission_inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (phpRes.reachable) {
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          application_no: phpRes.data?.application_no,
          status: phpRes.data?.status,
          applying_class_name: phpRes.data?.applying_class_name,
          entrance_exam_status: phpRes.data?.entrance_exam_status,
          entrance_exam_band: phpRes.data?.entrance_exam_band,
          message: phpRes.data?.message || 'Submitted.',
        };
      }
    }
    const res = await this.tryJsonFetch('/api/node-public/admission-inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        application_no: res.data?.application_no,
        status: res.data?.status,
        applying_class_name: res.data?.applying_class_name,
        entrance_exam_status: res.data?.entrance_exam_status,
        entrance_exam_band: res.data?.entrance_exam_band,
        message: res.data?.message || (res.ok ? 'Application submitted.' : 'Submission failed.'),
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable; unable to submit inquiry online.' };
  }

  public async checkPublicAdmissionStatus(
    applicationNo: string,
    phoneLastDigits: string
  ): Promise<{
    reachable: boolean;
    success: boolean;
    found?: boolean;
    application_no?: string;
    applicant_name?: string;
    applying_class_name?: string;
    status?: string;
    application_date?: string;
    review_notes?: string | null;
    enrolled_admission_no?: string | null;
    entrance_exam_status?: 'pending' | 'completed';
    entrance_exam_band?: string;
    entrance_exam_band_label?: string | null;
    entrance_exam_score?: number | null;
    entrance_exam_total?: number | null;
    entrance_exam_percentage?: number | null;
    entrance_exam_reading_score?: number | null;
    entrance_exam_reading_total?: number | null;
    entrance_exam_reading_percentage?: number | null;
    entrance_exam_calculation_score?: number | null;
    entrance_exam_calculation_total?: number | null;
    entrance_exam_calculation_percentage?: number | null;
    entrance_exam_passed?: boolean | null;
    entrance_exam_recommendation?: string | null;
    entrance_exam_completed_at?: string | null;
    message?: string;
  }> {
    const qs = `application_no=${encodeURIComponent(applicationNo)}&phone=${encodeURIComponent(phoneLastDigits)}`;
    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch(`sync.php?action=admission_status&${qs}`, { method: 'GET' });
      if (phpRes.reachable) {
        const adm = phpRes.data?.admission || phpRes.data;
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          found: Boolean(phpRes.data?.found ?? Boolean(phpRes.data?.admission)),
          application_no: adm?.application_no,
          applicant_name: adm?.applicant_name,
          applying_class_name: adm?.applying_class_name,
          status: adm?.status,
          application_date: adm?.application_date,
          review_notes: adm?.review_notes,
          enrolled_admission_no: adm?.enrolled_admission_no,
          entrance_exam_status: adm?.entrance_exam_status,
          entrance_exam_band: adm?.entrance_exam_band,
          entrance_exam_band_label: adm?.entrance_exam_band_label,
          entrance_exam_score: adm?.entrance_exam_score,
          entrance_exam_total: adm?.entrance_exam_total,
          entrance_exam_percentage: adm?.entrance_exam_percentage,
          entrance_exam_reading_score: adm?.entrance_exam_reading_score,
          entrance_exam_reading_total: adm?.entrance_exam_reading_total,
          entrance_exam_reading_percentage: adm?.entrance_exam_reading_percentage,
          entrance_exam_calculation_score: adm?.entrance_exam_calculation_score,
          entrance_exam_calculation_total: adm?.entrance_exam_calculation_total,
          entrance_exam_calculation_percentage: adm?.entrance_exam_calculation_percentage,
          entrance_exam_passed: adm?.entrance_exam_passed,
          entrance_exam_recommendation: adm?.entrance_exam_recommendation,
          entrance_exam_completed_at: adm?.entrance_exam_completed_at,
          message: phpRes.data?.message,
        };
      }
    }
    const res = await this.tryJsonFetch(`/api/node-public/admission-status?${qs}`, { method: 'GET' });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        found: Boolean(res.data?.found),
        application_no: res.data?.application_no,
        applicant_name: res.data?.applicant_name,
        applying_class_name: res.data?.applying_class_name,
        status: res.data?.status,
        application_date: res.data?.application_date,
        review_notes: res.data?.review_notes,
        enrolled_admission_no: res.data?.enrolled_admission_no,
        entrance_exam_status: res.data?.entrance_exam_status,
        entrance_exam_band: res.data?.entrance_exam_band,
        entrance_exam_band_label: res.data?.entrance_exam_band_label,
        entrance_exam_score: res.data?.entrance_exam_score,
        entrance_exam_total: res.data?.entrance_exam_total,
        entrance_exam_percentage: res.data?.entrance_exam_percentage,
        entrance_exam_reading_score: res.data?.entrance_exam_reading_score,
        entrance_exam_reading_total: res.data?.entrance_exam_reading_total,
        entrance_exam_reading_percentage: res.data?.entrance_exam_reading_percentage,
        entrance_exam_calculation_score: res.data?.entrance_exam_calculation_score,
        entrance_exam_calculation_total: res.data?.entrance_exam_calculation_total,
        entrance_exam_calculation_percentage: res.data?.entrance_exam_calculation_percentage,
        entrance_exam_passed: res.data?.entrance_exam_passed,
        entrance_exam_recommendation: res.data?.entrance_exam_recommendation,
        entrance_exam_completed_at: res.data?.entrance_exam_completed_at,
        message: res.data?.message,
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable.' };
  }

  public async fetchPublicEntranceExam(
    applicationNo: string,
    phoneLastDigits: string
  ): Promise<{
    reachable: boolean;
    success: boolean;
    application_no?: string;
    applicant_name?: string;
    applying_class_name?: string;
    entrance_exam_status?: 'pending' | 'completed';
    exam?: any;
    result?: any;
    message?: string;
  }> {
    const qs = `application_no=${encodeURIComponent(applicationNo)}&phone=${encodeURIComponent(phoneLastDigits)}`;
    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch(`sync.php?action=entrance_exam_paper&${qs}`, { method: 'GET' });
      if (phpRes.reachable) {
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          application_no: phpRes.data?.application_no,
          applicant_name: phpRes.data?.applicant_name,
          applying_class_name: phpRes.data?.applying_class_name,
          entrance_exam_status: phpRes.data?.entrance_exam_status,
          exam: phpRes.data?.exam,
          result: phpRes.data?.result,
          message: phpRes.data?.message,
        };
      }
    }
    const res = await this.tryJsonFetch(`/api/node-public/entrance-exam?${qs}`, { method: 'GET' });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        application_no: res.data?.application_no,
        applicant_name: res.data?.applicant_name,
        applying_class_name: res.data?.applying_class_name,
        entrance_exam_status: res.data?.entrance_exam_status,
        exam: res.data?.exam,
        result: res.data?.result,
        message: res.data?.message,
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable; unable to load entrance exam.' };
  }

  public async submitPublicEntranceExam(payload: {
    application_no: string;
    phone: string;
    answers: Array<{ question_id: string; answer: string }> | Record<string, string>;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    already_completed?: boolean;
    application_no?: string;
    entrance_exam_status?: string;
    result?: any;
    message: string;
  }> {
    if (this.detectedBackend === 'php' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=entrance_exam_submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (phpRes.reachable) {
        return {
          reachable: true,
          success: Boolean(phpRes.ok && phpRes.data?.success),
          already_completed: Boolean(phpRes.data?.already_completed),
          application_no: phpRes.data?.application_no,
          entrance_exam_status: phpRes.data?.entrance_exam_status,
          result: phpRes.data?.result,
          message: phpRes.data?.message || 'Submitted.',
        };
      }
    }
    const res = await this.tryJsonFetch('/api/node-public/entrance-exam/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.reachable) {
      return {
        reachable: true,
        success: Boolean(res.ok && res.data?.success),
        already_completed: Boolean(res.data?.already_completed),
        application_no: res.data?.application_no,
        entrance_exam_status: res.data?.entrance_exam_status,
        result: res.data?.result,
        message: res.data?.message || (res.ok ? 'Entrance exam submitted.' : 'Submission failed.'),
      };
    }
    return { reachable: false, success: false, message: 'Server unreachable; unable to submit entrance exam.' };
  }

  public getRealtimeStreamUrl(): string | null {
    if (this.detectedBackend === 'php') return null;
    const tok = this.getRealtimeToken();
    return tok ? `/api/node-events/stream?token=${encodeURIComponent(tok)}` : '/api/node-events/stream';
  }

  public async logTermRollover(payload: any): Promise<{ success: boolean }> {
    const res = await this.tryJsonFetch('/api/node-finance/rollover-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return { success: Boolean(res.reachable && res.ok && res.data?.success) };
  }

  public async generatePhonicsSpeech(payload: {
    kind: 'phoneme' | 'word' | 'cue';
    grapheme?: string;
    text?: string;
    anchorWord?: string;
    voiceName?: 'Kore' | 'Zephyr';
  }): Promise<{
    reachable: boolean;
    success: boolean;
    audioBase64?: string;
    mimeType?: string;
    message?: string;
  }> {
    if (this.detectedBackend !== 'php' && !this.hasCustomBaseUrl()) {
      const res = await this.tryJsonFetch('/api/node-phonics/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.reachable) {
        return {
          reachable: true,
          success: Boolean(res.ok && res.data?.success && res.data?.audioBase64),
          audioBase64: res.data?.audioBase64,
          mimeType: res.data?.mimeType || 'audio/wav',
          message: res.data?.message,
        };
      }
    }

    const phpRes = await this.tryPhpJsonFetch('phonics_audio.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (phpRes.reachable) {
      return {
        reachable: true,
        success: Boolean(phpRes.ok && phpRes.data?.success && phpRes.data?.audioBase64),
        audioBase64: phpRes.data?.audioBase64,
        mimeType: phpRes.data?.mimeType || 'audio/wav',
        message: phpRes.data?.message,
      };
    }

    return {
      reachable: false,
      success: false,
      message: 'Voice server unreachable.',
    };
  }

  public async fetchRecoverableClassesFromDatabase(): Promise<{
    reachable: boolean;
    success: boolean;
    source?: string;
    updated_at?: string;
    archives: RecoverableClassCandidate[];
    forensicCandidates: RecoverableClassCandidate[];
    unassignedStudents: Array<{
      student_id: number;
      first_name: string;
      last_name: string;
      admission_no: string;
      clues: string[];
      suggested_class_name?: string;
      suggested_section?: string;
    }>;
    message?: string;
  }> {
    if (this.detectedBackend !== 'node' || this.hasCustomBaseUrl()) {
      const phpRes = await this.tryPhpJsonFetch('sync.php?action=recoverable_classes', { method: 'GET' });
      if (phpRes.reachable) {
        this.detectedBackend = 'php';
        if (phpRes.ok && phpRes.data?.success) {
          return {
            reachable: true,
            success: true,
            source: phpRes.data.source || 'mysql',
            updated_at: phpRes.data.updated_at,
            archives: Array.isArray(phpRes.data.archives) ? phpRes.data.archives : [],
            forensicCandidates: Array.isArray(phpRes.data.forensicCandidates) ? phpRes.data.forensicCandidates : [],
            unassignedStudents: Array.isArray(phpRes.data.unassignedStudents) ? phpRes.data.unassignedStudents : [],
          };
        }
      }
    }

    const nodeRes = await this.tryJsonFetch('/api/node-classes/recoverable', { method: 'GET' });
    if (nodeRes.reachable) {
      this.detectedBackend = 'node';
      if (nodeRes.ok && nodeRes.data?.success) {
        return {
          reachable: true,
          success: true,
          source: nodeRes.data.source || 'node_json',
          updated_at: nodeRes.data.updated_at,
          archives: Array.isArray(nodeRes.data.archives) ? nodeRes.data.archives : [],
          forensicCandidates: Array.isArray(nodeRes.data.forensicCandidates) ? nodeRes.data.forensicCandidates : [],
          unassignedStudents: Array.isArray(nodeRes.data.unassignedStudents) ? nodeRes.data.unassignedStudents : [],
        };
      }
      return {
        reachable: true,
        success: false,
        archives: [],
        forensicCandidates: [],
        unassignedStudents: [],
        message: nodeRes.data?.message || 'Unable to scan server database for deleted classes.',
      };
    }

    return {
      reachable: false,
      success: false,
      archives: [],
      forensicCandidates: [],
      unassignedStudents: [],
      message: 'Backend database server is currently offline; showing local browser scan.',
    };
  }

  public async fetchZraStatus(): Promise<{
    reachable: boolean;
    configured: boolean;
    tpin: string;
    branch_id: string;
    device_serial: string;
    mode: 'live_vsdc' | 'sandbox_preview';
  }> {
    const res = await this.tryJsonFetch('/api/node-finance/zra-status', { method: 'GET' });
    if (res.reachable && res.ok && res.data?.success) {
      return {
        reachable: true,
        configured: Boolean(res.data.configured),
        tpin: String(res.data.tpin || ''),
        branch_id: String(res.data.branch_id || '000'),
        device_serial: String(res.data.device_serial || 'VSDC-RYN-001'),
        mode: res.data.configured ? 'live_vsdc' : 'sandbox_preview',
      };
    }
    return {
      reachable: res.reachable,
      configured: false,
      tpin: '',
      branch_id: '000',
      device_serial: 'VSDC-RYN-001',
      mode: 'sandbox_preview',
    };
  }

  public async fiscalizeZraInvoice(payload: {
    source_type: 'fee_transaction' | 'pos_sale' | 'manual_invoice';
    source_id: string;
    customer_name: string;
    customer_tpin?: string;
    tpin?: string;
    branch_id?: string;
    device_serial?: string;
    lines: Array<{ description: string; amount_zmw: number; tax_category?: 'exempt' | 'standard_vat' | 'zero_rated' }>;
  }): Promise<{ reachable: boolean; success: boolean; invoice?: any; message?: string }> {
    const res = await this.tryJsonFetch('/api/node-finance/zra-fiscalize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      invoice: res.data?.invoice,
      message: res.data?.message,
    };
  }

  public async initQuickBooksConnect(): Promise<{
    reachable: boolean;
    success: boolean;
    configured: boolean;
    authorize_url?: string;
    connected?: boolean;
    realm_id?: string;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-finance/quickbooks/connect', { method: 'GET' });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      configured: Boolean(res.data?.configured),
      authorize_url: res.data?.authorize_url,
      connected: Boolean(res.data?.connected),
      realm_id: res.data?.realm_id,
      message: res.data?.message,
    };
  }

  public async pushQuickBooksJournal(payload: {
    lines: Array<{
      description: string;
      amount: number;
      posting_type: 'Debit' | 'Credit';
      account_name: string;
    }>;
    txn_date?: string;
    private_note?: string;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    mode?: string;
    qb_doc_id?: string;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-finance/quickbooks/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      mode: res.data?.mode,
      qb_doc_id: res.data?.qb_doc_id,
      message: res.data?.message,
    };
  }

  public async initiateMomoStkPush(payload: {
    channel: 'MTN Mobile Money' | 'Airtel Money' | 'Zamtel Kwacha';
    phone_number: string;
    amount: number;
    fee_id?: number;
    student_id?: number;
    student_name?: string;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    status?: string;
    reference_no?: string;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-finance/momo-stk-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      status: res.data?.status,
      reference_no: res.data?.reference_no,
      message: res.data?.message,
    };
  }

  public async sendWhatsAppCampaign(payload: {
    title: string;
    recipient_group: string;
    recipient_phones: string[];
    message_body: string;
    template_name?: string;
  }): Promise<{
    reachable: boolean;
    success: boolean;
    campaign?: any;
    provider_mode?: string;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-communication/send-whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      campaign: res.data?.campaign,
      provider_mode: res.data?.provider_mode,
      message: res.data?.message,
    };
  }

  public async postHardwareAttendanceTap(payload: {
    identifier: string;
    source?: string;
    device_id?: string;
    status?: 'present' | 'late';
  }): Promise<{
    reachable: boolean;
    success: boolean;
    matched?: boolean;
    event?: any;
    message?: string;
  }> {
    const res = await this.tryJsonFetch('/api/node-gate/hardware-attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      matched: Boolean(res.data?.matched),
      event: res.data?.event,
      message: res.data?.message,
    };
  }

  public async postTransportGpsPing(payload: {
    vehicle_id: string;
    latitude: number;
    longitude: number;
    speed_kmh: number;
    status: string;
    driver_note?: string;
  }): Promise<{ reachable: boolean; success: boolean; ping?: any; message?: string }> {
    const res = await this.tryJsonFetch('/api/node-transport/gps-ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      ping: res.data?.ping,
      message: res.data?.message,
    };
  }

  public async simulateUssdRequest(payload: {
    phoneNumber: string;
    text: string;
    sessionId?: string;
  }): Promise<{ reachable: boolean; success: boolean; responseText?: string; matchedAdmissionNo?: string }> {
    const res = await this.tryJsonFetch('/api/node-ussd/preview-simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return {
      reachable: res.reachable,
      success: Boolean(res.reachable && res.ok && res.data?.success),
      responseText: res.data?.responseText,
      matchedAdmissionNo: res.data?.matchedAdmissionNo,
    };
  }
}

export const apiClient = new ApiClient();
