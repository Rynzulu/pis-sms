import express from 'express';
import compression from 'compression';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { isPostgresConfigured } from './src/db/index.ts';
import {
  getOrCreateSqlUser,
  loadPrimarySchoolSnapshot,
  savePrimarySchoolSnapshot,
  recordSqlMobileMoneyPayment,
  recordSqlTermRolloverLog,
} from './src/db/repository.ts';
import {
  hashPasswordScrypt as hashScryptUtil,
  verifyPasswordCrossCompatible,
  isScryptHash,
  isPhpBcryptHash,
} from './src/utils/passwordHash.ts';
import {
  DEFAULT_CAMPUS_ID,
  normalizeTenantId,
  getRecordTenantId,
  isPlatformSuperadmin,
  hasCrossCampusAuthority,
  resolveEffectiveCampusId,
  assertTenantAccess,
  isRecordVisibleInCampus,
  filterRecordsByCampus,
  filterRecordsStrictlyByTenant,
  enforceCampusPayloadStamp,
  filterIncomingPayloadByTenant,
  stampTenantOwnership,
} from './src/utils/campusScope.ts';
import {
  mergeCollectionByKey,
  SYNC_COLLECTION_KEYS,
} from './src/utils/syncMerge.ts';
import {
  stripExamAnswersForStudent,
  gradeCbtSubmissionServerSide,
  isExamSubmissionWithinWindow,
} from './src/utils/cbtServerGrading.ts';
import {
  resolveApplicantGradeBand,
  getFullEntranceExamPaper,
  stripEntranceExamPaper,
  validateCompulsoryExamAnswers,
  gradeEntranceExamSubmission,
} from './src/utils/entranceExam.ts';
import {
  computeZraTaxBreakdown,
  matchStudentByIdentifier,
  processUssdParentMenu,
} from './src/utils/zraAndUssd.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
function resolveListenPort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = parseInt(args[i + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (arg.startsWith('--port=')) {
      const parsed = parseInt(arg.slice('--port='.length), 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  const envPort = parseInt(process.env.PORT || '3000', 10);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}
const port = resolveListenPort();

app.use(compression({
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false }));

// ---------------------------------------------------------------------------
// Cross-Device / Cross-Browser Persistent State & Auth (Node Runtime Store)
// ---------------------------------------------------------------------------
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '.ryn-data');
const STATE_FILE = path.join(DATA_DIR, 'school-state.json');
const SECRET_FILE = path.join(DATA_DIR, 'session.secret');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  ensureDataDir();
  if (fs.existsSync(SECRET_FILE)) {
    const saved = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (saved.length >= 32) return saved;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

const SESSION_SECRET = getSessionSecret();
const STAFF_ROLES = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher', 'senior_teacher', 'teacher'];
const LEADERSHIP_RESET_ROLES = ['superadmin', 'admin', 'headteacher', 'deputy_headteacher'];

function hashResetOtp(identifier: string, code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`reset:${identifier.toLowerCase()}:${code}`)
    .digest('hex');
}

function findUserByLoginIdentifier(users: any[], students: any[], rawIdentifier: string): any | null {
  const clean = String(rawIdentifier || '').trim().toLowerCase();
  if (!clean) return null;
  const direct = users.find(
    (u) => String(u.username || '').toLowerCase() === clean || String(u.email || '').toLowerCase() === clean
  );
  if (direct) return direct;
  const stu = students.find((s) => s.admission_no && String(s.admission_no).toLowerCase() === clean);
  if (stu?.user_id) {
    return users.find((u) => Number(u.id) === Number(stu.user_id) && u.role === 'student') || null;
  }
  return null;
}

async function sendPasswordResetEmailViaNode(
  toEmail: string,
  recipientName: string,
  code: string,
  schoolName: string
): Promise<'sent' | 'unconfigured' | 'failed'> {
  const resendKey = process.env.RESEND_API_KEY;
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL;
  const fromAddr = process.env.EMAIL_FROM || 'noreply@rynsms.local';
  const subject = `${schoolName} Password Reset Verification Code`;
  const textBody = `Hello ${recipientName},\n\nYour password reset verification code for ${schoolName} is: ${code}\n\nThis code expires in 15 minutes. If you did not request a password reset, please ignore this email.`;

  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddr,
          to: [toEmail],
          subject,
          text: textBody,
        }),
      });
      return resp.ok ? 'sent' : 'failed';
    } catch {
      return 'failed';
    }
  }

  if (webhookUrl && isSafeExternalWebhookUrl(webhookUrl)) {
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: toEmail, subject, text: textBody, code, schoolName }),
      });
      return resp.ok ? 'sent' : 'failed';
    } catch {
      return 'failed';
    }
  }

  return 'unconfigured';
}

function isSafeExternalWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('169.254.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isAudienceVisibleForNonStaff(
  audience: string | undefined,
  targetClassId: any,
  role: string,
  myClassIds: Set<number>
): boolean {
  const scope = String(audience || 'everyone');
  if (scope === 'everyone') return true;
  if (scope === 'parents') return role === 'parent';
  if (scope === 'students') return role === 'student';
  if (scope === 'class') return Boolean(targetClassId) && myClassIds.has(Number(targetClassId));
  return false;
}

function hashPasswordScrypt(plain: string): string {
  return hashScryptUtil(plain);
}

function verifyPasswordStored(plain: string, storedHash: string): boolean {
  return verifyPasswordCrossCompatible(plain, storedHash).valid;
}

function sanitizeUsersForStorage(users: any[], previousUsers: any[] = []): any[] {
  const prevById = new Map(previousUsers.map((u) => [Number(u.id), u]));
  return (users || []).map((u) => {
    const prev = prevById.get(Number(u.id));
    const rawPass = typeof u.password_hash === 'string' ? u.password_hash.trim() : '';
    let finalHash = prev?.password_hash || '';
    if (!finalHash) {
      if (rawPass) {
        if (isScryptHash(rawPass) || isPhpBcryptHash(rawPass)) {
          finalHash = rawPass;
        } else {
          finalHash = hashPasswordScrypt(rawPass);
        }
      } else {
        finalHash = hashPasswordScrypt('password123');
      }
    }
    const prevPrivs = (prev?.privileges && typeof prev.privileges === 'object') ? prev.privileges : {};
    const nextPrivs = (u.privileges && typeof u.privileges === 'object') ? { ...u.privileges } : {};
    if (prevPrivs.password_changed) nextPrivs.password_changed = true;
    if (prevPrivs.first_login_acknowledged) nextPrivs.first_login_acknowledged = true;
    return {
      ...u,
      id: Number(u.id),
      password_hash: finalHash,
      ...(Object.keys(nextPrivs).length > 0 ? { privileges: nextPrivs } : {}),
    };
  });
}

const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
function ensureUploadsDir() {
  ensureDataDir();
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

interface SseClientEntry {
  clientId: string;
  userId: number;
  role: string;
  campusId: string | 'ALL';
  res: express.Response;
}
const sseClients = new Set<SseClientEntry>();

function broadcastSchoolEvent(
  eventType:
    | 'state_updated'
    | 'notice'
    | 'message'
    | 'fee_receipt'
    | 'discipline_alert'
    | 'admission_inquiry'
    | 'attendance_tap',
  payload: Record<string, any> = {},
  filterFn?: (client: SseClientEntry) => boolean
) {
  const data = JSON.stringify({ type: eventType, timestamp: new Date().toISOString(), ...payload });
  const targetCampus = payload?.campus_id ? normalizeTenantId(String(payload.campus_id)) : '';
  for (const client of sseClients) {
    if (targetCampus && targetCampus !== 'ALL' && client.campusId !== 'ALL' && client.campusId !== targetCampus) {
      continue;
    }
    if (filterFn && !filterFn(client)) continue;
    try {
      client.res.write(`event: ${eventType}\ndata: ${data}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

function attachFirstLoginFlags(user: any): any {
  const { password_hash: rawHash, ...rest } = user || {};
  const privs = (rest.privileges && typeof rest.privileges === 'object') ? rest.privileges : {};
  const pwdChanged = Boolean(privs.password_changed);
  const firstAck = Boolean(privs.first_login_acknowledged);
  const isDefault = typeof rawHash === 'string' && rawHash !== '' && verifyPasswordStored('password123', rawHash);
  const firstLogin = (!pwdChanged && !firstAck) && (isDefault || privs.password_changed === false);
  return {
    ...rest,
    password_changed: pwdChanged,
    first_login: firstLogin,
  };
}

const DEFAULT_SEED_USERS = [
  { id: 100, username: 'superadmin', password_hash: hashPasswordScrypt('password123'), role: 'superadmin', email: 'superadmin@rynsms.edu' },
  { id: 1, username: 'admin', password_hash: hashPasswordScrypt('password123'), role: 'admin', email: 'admin@rynsms.edu' },
  { id: 101, username: 'headteacher', password_hash: hashPasswordScrypt('password123'), role: 'headteacher', email: 'headteacher@rynsms.edu' },
  { id: 102, username: 'deputy', password_hash: hashPasswordScrypt('password123'), role: 'deputy_headteacher', email: 'deputy.academic@rynsms.edu' },
  { id: 103, username: 'senior_teacher', password_hash: hashPasswordScrypt('password123'), role: 'senior_teacher', email: 'hod.science@rynsms.edu' },
  { id: 2, username: 'teacher_lead', password_hash: hashPasswordScrypt('password123'), role: 'teacher', email: 'teacher.lead@rynsms.edu' },
  { id: 3, username: 'teacher', password_hash: hashPasswordScrypt('password123'), role: 'teacher', email: 'faculty@rynsms.edu' },
  { id: 4, username: 'ece_teacher', password_hash: hashPasswordScrypt('password123'), role: 'teacher', email: 'ece@rynsms.edu' },
];

interface PersistedEnvelope {
  initialized: boolean;
  updated_at: string;
  state: Record<string, any>;
}

function sanitizeLegacyKateteServerState(state: Record<string, any>): Record<string, any> {
  if (!state || typeof state !== 'object') return state;
  const next = { ...state };
  if (Array.isArray(next.users)) {
    next.users = next.users.map((u: any) => {
      if (!u || typeof u !== 'object') return u;
      let username = u.username;
      if (username === 'elena' || username === 'dr_morrison') username = 'teacher_lead';
      let email = String(u.email || '');
      if (/morrison@katetems\.edu/i.test(email)) email = 'teacher.lead@rynsms.edu';
      else if (/principal@katetems\.edu/i.test(email)) email = 'headteacher@rynsms.edu';
      else if (/katete(ms|sms|secondary)?\.edu/i.test(email)) email = email.replace(/katete(ms|sms|secondary)?\.edu/gi, 'rynsms.edu');
      return username === u.username && email === u.email ? u : { ...u, username, email };
    });
  }
  if (next.system_info && typeof next.system_info === 'object') {
    const si = next.system_info;
    const isLegacySchool = /^(katete boarding secondary school|katete secondary school|katete senior secondary campus)$/i.test(String(si.school_name || '').trim());
    next.system_info = {
      ...si,
      school_name: isLegacySchool ? 'RYN ACADEMY' : si.school_name,
      address: /katete/i.test(String(si.address || '')) ? 'P.O. Box 30001, Lusaka, Zambia' : si.address,
      email: /katete(ms|sms|secondary)?\.edu/i.test(String(si.email || '')) ? 'admin@rynsms.edu' : si.email,
      website: /katete(ms|sms|secondary)?\.edu/i.test(String(si.website || '')) ? 'www.rynsms.edu' : si.website,
      center_no: /^(CENTRE NO:\s*2049\s*\/\s*REG:\s*4481|ECZ-KAT-0942|ECZ EXAMINATION CENTER NO:\s*2049)$/i.test(String(si.center_no || '').trim())
        ? 'CENTRE NO: RYN-001'
        : si.center_no,
      principal_name: /^dr\.?\s*a\.?\s*vance/i.test(String(si.principal_name || '').trim()) ? '' : (si.principal_name || ''),
    };
  }
  if (Array.isArray(next.campuses)) {
    next.campuses = next.campuses.map((c: any) => {
      if (!c || typeof c !== 'object') return c;
      return {
        ...c,
        name: /^(katete senior secondary campus|katete boarding secondary school|katete secondary school)$/i.test(String(c.name || '').trim())
          ? 'RYN Academy Main Campus'
          : c.name,
        code: /^(KSS-SEC|KBSS)$/i.test(String(c.code || '').trim()) ? 'RYN-MAIN' : c.code,
        address: /katete/i.test(String(c.address || '')) ? 'P.O. Box 30001, Lusaka, Zambia' : c.address,
        email: /katete(ms|sms|secondary)?\.edu/i.test(String(c.email || '')) ? 'admin@rynsms.edu' : c.email,
        center_no: /^(ECZ-KAT-0942|CENTRE NO:\s*2049\s*\/\s*REG:\s*4481|ECZ EXAMINATION CENTER NO:\s*2049)$/i.test(String(c.center_no || '').trim())
          ? 'CENTRE NO: RYN-001'
          : c.center_no,
        principal_name: /^dr\.?\s*a\.?\s*vance/i.test(String(c.principal_name || '').trim()) ? '' : (c.principal_name || ''),
        exam_officer_name: c.exam_officer_name === 'Dr. Elena Morrison' ? 'Chanda Mulenga' : c.exam_officer_name,
      };
    });
  }
  return next;
}

function readPersistedEnvelope(): PersistedEnvelope {
  ensureDataDir();
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.state) {
        return {
          ...parsed,
          state: sanitizeLegacyKateteServerState(parsed.state),
        } as PersistedEnvelope;
      }
    } catch (err) {
      console.error('Failed to read school-state.json:', err);
    }
  }
  return {
    initialized: false,
    updated_at: new Date().toISOString(),
    state: {
      users: DEFAULT_SEED_USERS,
    },
  };
}

let cachedEnvelope: PersistedEnvelope = readPersistedEnvelope();
let sqlHydratedOnce = false;
let sqlHydrationPromise: Promise<void> | null = null;
let lastSqlFailureAt = 0;
const SQL_FAILURE_COOLDOWN_MS = 15000;

async function ensureSqlHydrated(): Promise<void> {
  if (sqlHydratedOnce || !isPostgresConfigured()) return;
  if (lastSqlFailureAt > 0 && Date.now() - lastSqlFailureAt < SQL_FAILURE_COOLDOWN_MS) return;
  if (sqlHydrationPromise) return sqlHydrationPromise;
  sqlHydrationPromise = (async () => {
    try {
      const snap = await loadPrimarySchoolSnapshot();
      if (snap && snap.initialized && snap.state) {
        const cleanSnap: PersistedEnvelope = {
          initialized: snap.initialized,
          updated_at: snap.updated_at,
          state: sanitizeLegacyKateteServerState(snap.state),
        };
        cachedEnvelope = cleanSnap;
        ensureDataDir();
        const tmpFile = `${STATE_FILE}.tmp`;
        fs.writeFileSync(tmpFile, JSON.stringify(cleanSnap), 'utf8');
        fs.renameSync(tmpFile, STATE_FILE);
      } else if (cachedEnvelope.initialized) {
        await savePrimarySchoolSnapshot({
          initialized: cachedEnvelope.initialized,
          updated_at: cachedEnvelope.updated_at,
          state: cachedEnvelope.state,
        });
      }
      sqlHydratedOnce = true;
      lastSqlFailureAt = 0;
    } catch (err) {
      lastSqlFailureAt = Date.now();
      console.error('SQL hydration deferred/skipped:', err);
    } finally {
      sqlHydrationPromise = null;
    }
  })();
  return sqlHydrationPromise;
}

function writePersistedEnvelope(nextEnvelope: PersistedEnvelope) {
  ensureDataDir();
  cachedEnvelope = nextEnvelope;
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(nextEnvelope), 'utf8');
  fs.renameSync(tmpFile, STATE_FILE);
  if (isPostgresConfigured()) {
    void savePrimarySchoolSnapshot({
      initialized: nextEnvelope.initialized,
      updated_at: nextEnvelope.updated_at,
      state: nextEnvelope.state,
    }).catch((err) => {
      console.error('Background PostgreSQL sync error:', err);
    });
  }
}

function parseCookies(req: express.Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const out: Record<string, string> = {};
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function signSessionToken(userId: number, role: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, role, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): { uid: number; role: string } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.uid !== 'number' || (parsed.exp && parsed.exp < Date.now())) {
      return null;
    }
    return { uid: parsed.uid, role: parsed.role };
  } catch {
    return null;
  }
}

function getAuthenticatedNodeUser(req: express.Request): any | null {
  const customToken = (req.headers['x-ryn-token'] || req.headers['x-educore-token'])
    ? String(req.headers['x-ryn-token'] || req.headers['x-educore-token']).trim()
    : undefined;
  const authHeader = String(req.headers.authorization || '');
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearerToken = bearerMatch ? bearerMatch[1].trim() : undefined;
  const cookies = parseCookies(req);
  const verified = verifySessionToken(
    customToken || bearerToken || cookies['ryn_node_sid'] || cookies['educore_node_sid']
  );
  if (!verified) return null;
  const users: any[] = (cachedEnvelope.state.users && cachedEnvelope.state.users.length > 0)
    ? cachedEnvelope.state.users
    : DEFAULT_SEED_USERS;
  return users.find((u) => Number(u.id) === Number(verified.uid)) || null;
}

function isNodeUserAuthorizedForAi(user: any): boolean {
  if (!user) return false;
  const role = String(user.role || '').toLowerCase();
  const privs =
    user.privileges && typeof user.privileges === 'object' ? user.privileges : {};
  if (role === 'superadmin') {
    if (privs.can_use_ai === false) return false;
    return true;
  }
  if (privs.can_use_ai !== undefined) {
    return Boolean(privs.can_use_ai);
  }
  const rolePerms =
    cachedEnvelope?.state?.role_permissions &&
    typeof cachedEnvelope.state.role_permissions === 'object'
      ? cachedEnvelope.state.role_permissions[role]
      : undefined;
  if (
    rolePerms &&
    typeof rolePerms === 'object' &&
    rolePerms.can_use_ai !== undefined
  ) {
    return Boolean(rolePerms.can_use_ai);
  }
  return role === 'admin';
}

function hasServerStaffPrivilege(user: any, permKey: string): boolean {
  if (!user) return false;
  const role = String(user.role || '').toLowerCase();
  if (role === 'superadmin' || role === 'admin') return true;
  const privs = user.privileges && typeof user.privileges === 'object' ? user.privileges : {};
  if (privs[permKey] !== undefined) return Boolean(privs[permKey]);
  const rolePerms =
    cachedEnvelope?.state?.role_permissions &&
    typeof cachedEnvelope.state.role_permissions === 'object'
      ? cachedEnvelope.state.role_permissions[role]
      : undefined;
  if (rolePerms && typeof rolePerms === 'object' && rolePerms[permKey] !== undefined) {
    return Boolean(rolePerms[permKey]);
  }
  return false;
}

function assertServerAiAuthorized(
  req: express.Request,
  res: express.Response
): any | null {
  const authedUser = getAuthenticatedNodeUser(req);
  if (!authedUser) {
    res.status(401).json({
      success: false,
      code: 'UNAUTHORIZED',
      error: 'Authentication is required to access AI features.',
    });
    return null;
  }
  if (!isNodeUserAuthorizedForAi(authedUser)) {
    res.status(403).json({
      success: false,
      code: 'AI_ACCESS_DENIED',
      error:
        'AI feature access denied. Only Administrators or staff explicitly authorized by Admin can use AI tools.',
    });
    return null;
  }
  return authedUser;
}

function stripPasswordHashes(users: any[]): any[] {
  return (users || []).map(({ password_hash: _ph, ...rest }) => rest);
}

function isHttpsRequest(req: express.Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

function setSessionCookie(req: express.Request, res: express.Response, token: string, rememberMe = true) {
  const https = isHttpsRequest(req);
  const parts = [
    `ryn_node_sid=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${7 * 24 * 60 * 60}`);
  }
  if (https) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const https = isHttpsRequest(req);
  const parts = [
    'ryn_node_sid=',
    'Path=/',
    'HttpOnly',
    https ? 'SameSite=None' : 'SameSite=Lax',
    'Max-Age=0',
  ];
  if (https) {
    parts.push('Secure');
    parts.push('Partitioned');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  next();
});

function getClientBrowserSummary(req: express.Request): string {
  const ua = String(req.headers['user-agent'] || '').trim();
  if (!ua) return 'Browser';
  return ua.slice(0, 140);
}

function appendNodeLoginAudit(
  req: express.Request,
  params: {
    user_id?: number;
    username: string;
    display_name?: string;
    role: string;
    status: 'success' | 'failed';
    campus_id?: string;
  }
) {
  const existingLogs: any[] = Array.isArray(cachedEnvelope.state.login_audit_logs)
    ? [...cachedEnvelope.state.login_audit_logs]
    : [];
  const primaryCampus = cachedEnvelope.state?.campuses?.[0]?.campus_id || DEFAULT_CAMPUS_ID;
  const entry = {
    log_id: `lgn_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    ...(params.user_id !== undefined ? { user_id: Number(params.user_id) } : {}),
    username: String(params.username || '').slice(0, 80),
    display_name: params.display_name ? String(params.display_name).slice(0, 100) : String(params.username || '').slice(0, 80),
    role: String(params.role || 'unknown'),
    status: params.status,
    campus_id: normalizeTenantId(params.campus_id) || primaryCampus,
    portal: 'node',
    ip_address: String(req.ip || req.socket?.remoteAddress || '').slice(0, 64),
    user_agent: getClientBrowserSummary(req),
    timestamp: new Date().toISOString(),
  };
  existingLogs.unshift(entry);
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: new Date().toISOString(),
    state: {
      ...cachedEnvelope.state,
      login_audit_logs: existingLogs.slice(0, 500),
    },
  });
}

// Node Auth Endpoints (for Vite/Node preview & Node deployments)
app.post('/api/node-auth/login', async (req, res) => {
  await ensureSqlHydrated();
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '').trim();
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password are required.' });
  }

  const requestedCampusRaw = typeof req.body?.campus_id === 'string' ? normalizeTenantId(req.body.campus_id) : '';
  const requestedCampus = requestedCampusRaw && requestedCampusRaw !== 'ALL' ? requestedCampusRaw : '';

  const users: any[] = (cachedEnvelope.state.users && cachedEnvelope.state.users.length > 0)
    ? cachedEnvelope.state.users
    : DEFAULT_SEED_USERS;
  const students: any[] = cachedEnvelope.state.students || [];
  const lower = username.toLowerCase();

  const matchesCampusOrSuper = (u: any) =>
    !requestedCampus ||
    hasCrossCampusAuthority(u) ||
    String(u.campus_id || '').trim() === requestedCampus;

  let candidates = users.filter(
    (u) => String(u.username || '').toLowerCase() === lower || String(u.email || '').toLowerCase() === lower
  );
  let user = candidates.find(matchesCampusOrSuper) || (!requestedCampus ? candidates[0] : undefined);
  if (!user) {
    const admStudents = students.filter(
      (s) => s.admission_no && String(s.admission_no).toLowerCase() === lower
    );
    const matchingAdmStudent =
      admStudents.find((s) => !requestedCampus || String(s.campus_id || '').trim() === requestedCampus) ||
      (!requestedCampus ? admStudents[0] : undefined);
    if (matchingAdmStudent && matchingAdmStudent.user_id) {
      user = users.find(
        (u) => Number(u.id) === Number(matchingAdmStudent.user_id) && u.role === 'student' && matchesCampusOrSuper(u)
      );
    }
  }

  const pwdCheck = user ? verifyPasswordCrossCompatible(password, String(user.password_hash || '')) : { valid: false, needsUpgradeToScrypt: false };
  if (!user || !pwdCheck.valid) {
    appendNodeLoginAudit(req, {
      user_id: user ? Number(user.id) : undefined,
      username: user ? String(user.username) : username,
      display_name: user?.privileges?.full_name || user?.username || username,
      role: user ? String(user.role) : 'unknown',
      status: 'failed',
      campus_id: user?.campus_id || requestedCampus || undefined,
    });
    return res.status(401).json({
      success: false,
      message: requestedCampus && candidates.length > 0
        ? 'Account is not registered under the selected school.'
        : 'Invalid username, admission number, or password.',
    });
  }

  // Seamlessly migrate PHP $2y$/$2a$ bcrypt hashes or legacy seed hashes to scrypt on first Node login
  if (pwdCheck.needsUpgradeToScrypt) {
    const upgradedUsers = users.map((u) =>
      Number(u.id) === Number(user.id) ? { ...u, password_hash: hashPasswordScrypt(password) } : u
    );
    user = upgradedUsers.find((u) => Number(u.id) === Number(user.id)) || user;
    writePersistedEnvelope({
      initialized: cachedEnvelope.initialized,
      updated_at: new Date().toISOString(),
      state: { ...cachedEnvelope.state, users: upgradedUsers },
    });
  }

  appendNodeLoginAudit(req, {
    user_id: Number(user.id),
    username: String(user.username),
    display_name: user.privileges?.full_name || String(user.username),
    role: String(user.role),
    status: 'success',
    campus_id: user.campus_id || requestedCampus || undefined,
  });

  if (isPostgresConfigured() && user.email) {
    void getOrCreateSqlUser({
      uid: String(user.firebase_uid || `local_${user.id}`),
      email: String(user.email),
      username: String(user.username),
      role: String(user.role),
      appUserId: Number(user.id),
    }).catch(() => {});
  }

  const token = signSessionToken(Number(user.id), String(user.role));
  setSessionCookie(req, res, token, req.body?.rememberMe !== false);

  return res.json({
    success: true,
    user: attachFirstLoginFlags(user),
    token,
    initialized: cachedEnvelope.initialized,
  });
});

// Firebase Google Sign-In Verification Endpoint
app.post('/api/node-auth/firebase-login', async (req, res) => {
  await ensureSqlHydrated();
  const authHeader = String(req.headers.authorization || '');
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = bearerMatch ? bearerMatch[1].trim() : String(req.body?.id_token || '').trim();
  if (!idToken) {
    return res.status(401).json({ success: false, message: 'Firebase ID token is required.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const verifiedEmail = String(decoded.email || '').trim().toLowerCase();
    if (!verifiedEmail || decoded.email_verified === false) {
      return res.status(403).json({
        success: false,
        message: 'A verified email address is required for Google Sign-In.',
      });
    }

    const users: any[] = (cachedEnvelope.state.users && cachedEnvelope.state.users.length > 0)
      ? [...cachedEnvelope.state.users]
      : [...DEFAULT_SEED_USERS];

    const matchedIdx = users.findIndex(
      (u) =>
        (u.firebase_uid && String(u.firebase_uid) === decoded.uid) ||
        (u.email && String(u.email).trim().toLowerCase() === verifiedEmail)
    );

    if (matchedIdx === -1) {
      appendNodeLoginAudit(req, {
        username: verifiedEmail,
        display_name: decoded.name || verifiedEmail,
        role: 'unknown',
        status: 'failed',
      });
      return res.status(403).json({
        success: false,
        message: `No school account matches "${verifiedEmail}". Sign in with your assigned username/admission number, or ask Administration to update your account email.`,
      });
    }

    const matchedUser = {
      ...users[matchedIdx],
      firebase_uid: decoded.uid,
    };
    users[matchedIdx] = matchedUser;
    writePersistedEnvelope({
      initialized: cachedEnvelope.initialized,
      updated_at: new Date().toISOString(),
      state: { ...cachedEnvelope.state, users },
    });

    if (isPostgresConfigured()) {
      await getOrCreateSqlUser({
        uid: decoded.uid,
        email: verifiedEmail,
        username: String(matchedUser.username),
        role: String(matchedUser.role),
        appUserId: Number(matchedUser.id),
      }).catch(() => {});
    }

    appendNodeLoginAudit(req, {
      user_id: Number(matchedUser.id),
      username: String(matchedUser.username),
      display_name: matchedUser.privileges?.full_name || String(matchedUser.username),
      role: String(matchedUser.role),
      status: 'success',
      campus_id: matchedUser.campus_id,
    });

    const token = signSessionToken(Number(matchedUser.id), String(matchedUser.role));
    setSessionCookie(req, res, token, req.body?.rememberMe !== false);

    return res.json({
      success: true,
      user: attachFirstLoginFlags(matchedUser),
      token,
      initialized: cachedEnvelope.initialized,
    });
  } catch (error) {
    console.error('Firebase token verification error:', error);
    return res.status(401).json({ success: false, message: 'Invalid or expired Google authentication token.' });
  }
});

app.post('/api/node-auth/verify-password', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const password = String(req.body?.password || '').trim();
  if (!password) {
    return res.status(400).json({ success: false, message: 'Please enter your password.' });
  }
  if (!verifyPasswordStored(password, String(user.password_hash || ''))) {
    return res.status(403).json({ success: false, message: 'Incorrect password. Please try again.' });
  }
  return res.json({ success: true });
});

app.post('/api/node-auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ success: true });
});

app.get('/api/node-auth/me', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }
  const refreshedToken = signSessionToken(Number(user.id), String(user.role));
  return res.json({
    success: true,
    user: attachFirstLoginFlags(user),
    token: refreshedToken,
    initialized: cachedEnvelope.initialized,
  });
});

app.post('/api/node-auth/change-password', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const currentPassword = String(req.body?.current_password || '').trim();
  const newPassword = String(req.body?.new_password || '').trim();
  if (newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
  }
  if (!verifyPasswordStored(currentPassword, String(user.password_hash || ''))) {
    return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
  }
  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const idx = users.findIndex((u) => Number(u.id) === Number(user.id));
  if (idx !== -1) {
    const existingPrivs = (users[idx].privileges && typeof users[idx].privileges === 'object') ? users[idx].privileges : {};
    users[idx] = {
      ...users[idx],
      password_hash: hashPasswordScrypt(newPassword),
      privileges: { ...existingPrivs, password_changed: true, first_login_acknowledged: true },
    };
    writePersistedEnvelope({
      initialized: cachedEnvelope.initialized,
      updated_at: new Date().toISOString(),
      state: { ...cachedEnvelope.state, users },
    });
  }
  return res.json({ success: true, message: 'Password updated successfully on server.' });
});

app.post('/api/node-auth/acknowledge-first-login', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const idx = users.findIndex((u) => Number(u.id) === Number(user.id));
  if (idx !== -1) {
    const existingPrivs = (users[idx].privileges && typeof users[idx].privileges === 'object') ? users[idx].privileges : {};
    users[idx] = {
      ...users[idx],
      privileges: { ...existingPrivs, first_login_acknowledged: true },
    };
    writePersistedEnvelope({
      initialized: cachedEnvelope.initialized,
      updated_at: new Date().toISOString(),
      state: { ...cachedEnvelope.state, users },
    });
  }
  return res.json({ success: true, message: 'First-login option acknowledged.' });
});

app.post('/api/node-auth/student-create-parent', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || user.role !== 'student') {
    return res.status(user ? 403 : 401).json({
      success: false,
      message: 'You must be signed in as a student to create a linked parent account.',
    });
  }

  const fullName = String(req.body?.full_name || '').trim();
  const username = String(req.body?.username || '').trim();
  const rawEmail = String(req.body?.email || '').trim();
  const password = String(req.body?.password || '').trim();

  if (fullName.length < 2 || fullName.length > 80) {
    return res.status(400).json({ success: false, message: 'Please provide the parent/guardian full name (2-80 characters).' });
  }
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
    return res.status(400).json({ success: false, message: 'Username must be 3-40 characters (letters, numbers, dot, underscore, or hyphen).' });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
  }

  const email = rawEmail || `${username.toLowerCase().replace(/[^a-z0-9._-]/g, '')}@parent.ryn.edu`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
  }

  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const students: any[] = cachedEnvelope.state.students ? [...cachedEnvelope.state.students] : [];
  const stuIdx = students.findIndex((s) => Number(s.user_id) === Number(user.id));
  if (stuIdx === -1) {
    return res.status(404).json({ success: false, message: 'No student profile is linked to this login.' });
  }

  if (users.some((u) => String(u.username || '').toLowerCase() === username.toLowerCase())) {
    return res.status(409).json({ success: false, message: 'That username is already taken. Please choose another.' });
  }
  if (users.some((u) => u.email && String(u.email).toLowerCase() === email.toLowerCase())) {
    return res.status(409).json({ success: false, message: 'That email address is already registered to another user.' });
  }

  const nextUserId = Math.max(0, ...users.map((u) => Number(u.id) || 0)) + 1;
  const newParentUser = {
    id: nextUserId,
    username,
    password_hash: hashPasswordScrypt(password),
    role: 'parent',
    email,
    campus_id: students[stuIdx].campus_id || user.campus_id || undefined,
    privileges: {
      can_take_online_exams: false,
      can_view_grades: true,
      can_view_attendance: true,
      can_view_timetable: true,
      can_view_materials: true,
      can_view_notices: true,
      can_view_fees: true,
      can_print_reports: true,
      password_changed: true,
      first_login_acknowledged: true,
      full_name: fullName,
      created_by_student_id: Number(students[stuIdx].student_id),
    },
  };

  users.push(newParentUser);
  students[stuIdx] = {
    ...students[stuIdx],
    parent_id: nextUserId,
    parent_name: fullName,
  };

  const updatedAt = new Date().toISOString();
  writePersistedEnvelope({
    initialized: true,
    updated_at: updatedAt,
    state: {
      ...cachedEnvelope.state,
      users,
      students,
    },
  });

  const { password_hash: _ph, ...safeParentUser } = newParentUser;
  return res.json({
    success: true,
    message: `Parent account "${username}" created and linked to ${students[stuIdx].first_name} ${students[stuIdx].last_name}.`,
    user: safeParentUser,
    student: students[stuIdx],
    updated_at: updatedAt,
  });
});

// Password Reset via Email Code (Public, non-enumerating, rate/attempt limited)
app.post('/api/node-auth/request-email-reset', async (req, res) => {
  await ensureSqlHydrated();
  const identifier = String(req.body?.identifier || '').trim();
  if (!identifier) {
    return res.status(400).json({ success: false, message: 'Please enter your email address, username, or admission number.' });
  }

  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const students: any[] = cachedEnvelope.state.students || [];
  const targetUser = findUserByLoginIdentifier(users, students, identifier);
  const schoolName = String(cachedEnvelope.state.system_info?.school_name || 'RYN School Management System');

  const emailConfigured = Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_WEBHOOK_URL);
  if (!emailConfigured) {
    return res.json({
      success: true,
      email_delivery: 'unconfigured',
      message:
        'Automated email delivery is not configured on this server. Please submit a Password Reset Request to your School Admin below, or ask your Parent/Guardian to reset your password in the Parents Portal.',
    });
  }

  if (targetUser && targetUser.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(targetUser.email))) {
    const code = String(crypto.randomInt(100000, 1000000));
    const tokenKey = String(targetUser.id);
    const existingTokens: Record<string, any> = {
      ...(cachedEnvelope.state.password_reset_tokens || {}),
    };
    const now = Date.now();
    // Prune expired tokens
    Object.keys(existingTokens).forEach((k) => {
      if (!existingTokens[k]?.expires_at || Number(existingTokens[k].expires_at) < now) {
        delete existingTokens[k];
      }
    });
    existingTokens[tokenKey] = {
      user_id: Number(targetUser.id),
      username: String(targetUser.username),
      email: String(targetUser.email),
      otp_digest: hashResetOtp(String(targetUser.username), code),
      expires_at: now + 15 * 60 * 1000,
      attempts: 0,
      created_at: new Date().toISOString(),
    };

    const status = await sendPasswordResetEmailViaNode(
      String(targetUser.email),
      String(targetUser.privileges?.full_name || targetUser.username),
      code,
      schoolName
    );
    if (status === 'sent') {
      writePersistedEnvelope({
        initialized: cachedEnvelope.initialized,
        updated_at: new Date().toISOString(),
        state: {
          ...cachedEnvelope.state,
          password_reset_tokens: existingTokens,
        },
      });
    } else if (status === 'failed') {
      return res.json({
        success: true,
        email_delivery: 'failed',
        message: 'Could not dispatch reset email right now. You can request a reset from School Admin instead.',
      });
    }
  }

  return res.json({
    success: true,
    email_delivery: 'sent',
    message: 'If a matching account with a valid email exists, a 6-digit reset verification code has been sent (valid for 15 minutes).',
  });
});

app.post('/api/node-auth/confirm-email-reset', async (req, res) => {
  await ensureSqlHydrated();
  const identifier = String(req.body?.identifier || '').trim();
  const code = String(req.body?.code || '').trim();
  const newPassword = String(req.body?.new_password || '').trim();

  if (!identifier || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ success: false, message: 'Enter your username/email and the 6-digit verification code.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
  }

  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const students: any[] = cachedEnvelope.state.students || [];
  const targetUser = findUserByLoginIdentifier(users, students, identifier);
  const tokens: Record<string, any> = { ...(cachedEnvelope.state.password_reset_tokens || {}) };

  if (!targetUser) {
    return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
  }
  const tokenRec = tokens[String(targetUser.id)];
  if (!tokenRec || Number(tokenRec.expires_at) < Date.now()) {
    delete tokens[String(targetUser.id)];
    writePersistedEnvelope({
      initialized: cachedEnvelope.initialized,
      updated_at: new Date().toISOString(),
      state: { ...cachedEnvelope.state, password_reset_tokens: tokens },
    });
    return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
  }
  if (Number(tokenRec.attempts || 0) >= 5) {
    delete tokens[String(targetUser.id)];
    writePersistedEnvelope({
      initialized: cachedEnvelope.initialized,
      updated_at: new Date().toISOString(),
      state: { ...cachedEnvelope.state, password_reset_tokens: tokens },
    });
    return res.status(429).json({ success: false, message: 'Too many invalid attempts. Please request a new code.' });
  }

  const expectedHex = String(tokenRec.otp_digest || '');
  const actualHex = hashResetOtp(String(targetUser.username), code);
  const aBuf = Buffer.from(expectedHex, 'hex');
  const bBuf = Buffer.from(actualHex, 'hex');
  const matches = aBuf.length === bBuf.length && aBuf.length > 0 && crypto.timingSafeEqual(aBuf, bBuf);

  if (!matches) {
    tokens[String(targetUser.id)] = { ...tokenRec, attempts: Number(tokenRec.attempts || 0) + 1 };
    writePersistedEnvelope({
      initialized: cachedEnvelope.initialized,
      updated_at: new Date().toISOString(),
      state: { ...cachedEnvelope.state, password_reset_tokens: tokens },
    });
    return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
  }

  delete tokens[String(targetUser.id)];
  const uIdx = users.findIndex((u) => Number(u.id) === Number(targetUser.id));
  if (uIdx !== -1) {
    const existingPrivs = (users[uIdx].privileges && typeof users[uIdx].privileges === 'object') ? users[uIdx].privileges : {};
    users[uIdx] = {
      ...users[uIdx],
      password_hash: hashPasswordScrypt(newPassword),
      privileges: { ...existingPrivs, password_changed: true, first_login_acknowledged: true },
      updated_at: new Date().toISOString().split('T')[0],
    };
  }
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: new Date().toISOString(),
    state: {
      ...cachedEnvelope.state,
      users,
      password_reset_tokens: tokens,
    },
  });

  return res.json({ success: true, message: 'Password reset successfully! You can now sign in with your new password.' });
});

// Request Password Reset from School Admin (Login Screen)
app.post('/api/node-auth/request-admin-reset', async (req, res) => {
  await ensureSqlHydrated();
  const identifier = String(req.body?.identifier || '').trim();
  const reason = String(req.body?.reason || '').trim().slice(0, 300);
  const requestedCampusRaw = typeof req.body?.campus_id === 'string' ? normalizeTenantId(req.body.campus_id) : '';
  const requestedCampus = requestedCampusRaw && requestedCampusRaw !== 'ALL' ? requestedCampusRaw : '';
  if (identifier.length < 2) {
    return res.status(400).json({ success: false, message: 'Please enter your username, email, or admission number.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const users: any[] = st.users ? [...st.users] : [...DEFAULT_SEED_USERS];
  const students: any[] = st.students || [];
  const scopedUsers = requestedCampus
    ? users.filter((u) => !u.campus_id ? !isMultiTenantState(st) : String(u.campus_id) === requestedCampus || hasCrossCampusAuthority(u))
    : users;
  const scopedStudents = requestedCampus
    ? students.filter((s) => !s.campus_id ? !isMultiTenantState(st) : String(s.campus_id) === requestedCampus)
    : students;
  const targetUser = findUserByLoginIdentifier(scopedUsers, scopedStudents, identifier);

  const existingRequests: any[] = Array.isArray(st.password_reset_requests)
    ? [...st.password_reset_requests]
    : [];

  const linkedStudent = targetUser
    ? students.find((s) => Number(s.user_id) === Number(targetUser.id))
    : scopedStudents.find((s) => s.admission_no && String(s.admission_no).toLowerCase() === identifier.toLowerCase());

  const resolvedCampusId =
    (targetUser?.campus_id && String(targetUser.campus_id).toLowerCase() !== 'all' ? String(targetUser.campus_id) : '') ||
    (linkedStudent?.campus_id ? String(linkedStudent.campus_id) : '') ||
    requestedCampus ||
    primaryId;

  const duplicatePending = existingRequests.some(
    (r) =>
      r.status === 'pending' &&
      (!r.campus_id || String(r.campus_id) === resolvedCampusId) &&
      ((targetUser && Number(r.user_id) === Number(targetUser.id)) ||
        String(r.username || '').toLowerCase() === identifier.toLowerCase())
  );

  if (duplicatePending) {
    return res.json({
      success: true,
      message: 'Your password reset request is already queued for School Admin review.',
    });
  }

  const newRequest = {
    request_id: `pwr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    user_id: targetUser ? Number(targetUser.id) : undefined,
    username: targetUser ? String(targetUser.username) : identifier,
    email: targetUser ? String(targetUser.email || '') : (identifier.includes('@') ? identifier : ''),
    role: targetUser ? String(targetUser.role) : 'unknown',
    campus_id: resolvedCampusId,
    source: 'login_portal',
    target_student_id: linkedStudent ? Number(linkedStudent.student_id) : undefined,
    target_student_name: linkedStudent ? `${linkedStudent.first_name} ${linkedStudent.last_name}`.trim() : undefined,
    reason: reason || 'Forgot password — requested assistance via Login Portal',
    status: 'pending',
    requested_at: new Date().toISOString(),
  };

  existingRequests.unshift(newRequest);
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: new Date().toISOString(),
    state: {
      ...st,
      password_reset_requests: existingRequests.slice(0, 250),
    },
  });

  return res.json({
    success: true,
    message: 'Password reset request submitted to School Administration. An administrator will assign a temporary password shortly.',
  });
});

// Admin resolves a pending password reset request
app.post('/api/node-auth/resolve-reset-request', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !LEADERSHIP_RESET_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Administrator authorization required.' });
  }

  const requestId = String(req.body?.request_id || '').trim();
  const action = req.body?.action === 'reject' ? 'reject' : 'approve';
  const newPassword = String(req.body?.new_password || '').trim();
  const adminNote = String(req.body?.admin_note || '').trim().slice(0, 300);

  if (!requestId) {
    return res.status(400).json({ success: false, message: 'Missing request_id.' });
  }

  const requests: any[] = Array.isArray(cachedEnvelope.state.password_reset_requests)
    ? [...cachedEnvelope.state.password_reset_requests]
    : [];
  const rIdx = requests.findIndex((r) => String(r.request_id) === requestId);
  if (rIdx === -1) {
    return res.status(404).json({ success: false, message: 'Password reset request not found.' });
  }

  const reqItem = requests[rIdx];
  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const students: any[] = cachedEnvelope.state.students || [];
  const primaryCid = cachedEnvelope.state?.campuses?.[0]?.campus_id || DEFAULT_CAMPUS_ID;
  const matchedReqUser = reqItem.user_id
    ? users.find((u) => Number(u.id) === Number(reqItem.user_id))
    : findUserByLoginIdentifier(
        users.filter((u) => !reqItem.campus_id || !u.campus_id || String(u.campus_id) === String(reqItem.campus_id)),
        students,
        String(reqItem.username || reqItem.email || '')
      );
  const targetCampusId = getRecordTenantId(reqItem) || getRecordTenantId(matchedReqUser) || primaryCid;
  if (!assertTenantAccess(user, targetCampusId)) {
    return res.status(403).json({ success: false, message: 'Cross-school password reset management is forbidden.' });
  }
  if (matchedReqUser && !assertTenantAccess(user, getRecordTenantId(matchedReqUser) || primaryCid)) {
    return res.status(403).json({ success: false, message: 'Cross-school user account modification is forbidden.' });
  }
  if (matchedReqUser && String(matchedReqUser.role || '').toLowerCase() === 'superadmin' && !isPlatformSuperadmin(user)) {
    return res.status(403).json({ success: false, message: 'Only a platform superadmin may reset a superadmin account.' });
  }

  if (action === 'approve') {
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }
    const targetUser = matchedReqUser;
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user account could not be matched.' });
    }
    const uIdx = users.findIndex((u) => Number(u.id) === Number(targetUser.id));
    const existingPrivs = (users[uIdx].privileges && typeof users[uIdx].privileges === 'object') ? users[uIdx].privileges : {};
    users[uIdx] = {
      ...users[uIdx],
      password_hash: hashPasswordScrypt(newPassword),
      privileges: { ...existingPrivs, password_changed: false, first_login_acknowledged: false },
      updated_at: new Date().toISOString().split('T')[0],
    };
  }

  const nowIso = new Date().toISOString();
  requests[rIdx] = {
    ...reqItem,
    status: action === 'approve' ? 'approved' : 'rejected',
    resolved_at: nowIso,
    resolved_by: String(user.privileges?.full_name || user.username),
    ...(adminNote ? { admin_note: adminNote } : {}),
  };

  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: {
      ...cachedEnvelope.state,
      users,
      password_reset_requests: requests,
    },
  });

  return res.json({
    success: true,
    request: requests[rIdx],
    message: action === 'approve' ? 'Password updated and reset request marked approved.' : 'Password reset request declined.',
    updated_at: nowIso,
  });
});

// Admin directly sets a user password (e.g. from EditUserModal)
app.post('/api/node-auth/admin-set-password', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !LEADERSHIP_RESET_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Administrator authorization required.' });
  }
  const targetUserId = Number(req.body?.target_user_id);
  const newPassword = String(req.body?.new_password || '').trim();
  if (!targetUserId || newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'Valid target user and password (min 6 chars) required.' });
  }

  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const idx = users.findIndex((u) => Number(u.id) === targetUserId);
  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'User account not found.' });
  }
  const targetUser = users[idx];
  const primaryCid = cachedEnvelope.state?.campuses?.[0]?.campus_id || DEFAULT_CAMPUS_ID;
  if (String(targetUser.role || '').toLowerCase() === 'superadmin' && !isPlatformSuperadmin(user)) {
    return res.status(403).json({ success: false, message: 'Only a platform superadmin may update a superadmin password.' });
  }
  if (!assertTenantAccess(user, getRecordTenantId(targetUser) || primaryCid)) {
    return res.status(403).json({ success: false, message: 'Cannot modify passwords for users in another school.' });
  }
  const existingPrivs = (targetUser.privileges && typeof targetUser.privileges === 'object') ? targetUser.privileges : {};
  users[idx] = {
    ...targetUser,
    password_hash: hashPasswordScrypt(newPassword),
    privileges: { ...existingPrivs, password_changed: true, first_login_acknowledged: true },
    updated_at: new Date().toISOString().split('T')[0],
  };

  const nowIso = new Date().toISOString();
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: { ...cachedEnvelope.state, users },
  });

  return res.json({ success: true, message: 'User password updated on server.', updated_at: nowIso });
});

// Parent resets linked child's password directly through Parents Portal
app.post('/api/node-auth/parent-reset-child-password', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || user.role !== 'parent') {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Parent authentication required.' });
  }
  const studentId = Number(req.body?.student_id);
  const newPassword = String(req.body?.new_password || '').trim();
  if (!studentId || newPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'New child password must be at least 6 characters.' });
  }

  const students: any[] = cachedEnvelope.state.students || [];
  const child = students.find(
    (s) => Number(s.student_id) === studentId && Number(s.parent_id) === Number(user.id)
  );
  if (!child) {
    return res.status(403).json({ success: false, message: 'You can only reset passwords for pupils linked to your parent account.' });
  }

  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const uIdx = users.findIndex((u) => Number(u.id) === Number(child.user_id) && u.role === 'student');
  if (uIdx === -1) {
    return res.status(404).json({ success: false, message: 'Linked student login account was not found.' });
  }

  const existingPrivs = (users[uIdx].privileges && typeof users[uIdx].privileges === 'object') ? users[uIdx].privileges : {};
  users[uIdx] = {
    ...users[uIdx],
    password_hash: hashPasswordScrypt(newPassword),
    privileges: { ...existingPrivs, password_changed: true, first_login_acknowledged: true },
    updated_at: new Date().toISOString().split('T')[0],
  };

  const nowIso = new Date().toISOString();
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: { ...cachedEnvelope.state, users },
  });

  return res.json({
    success: true,
    message: `Password updated for ${child.first_name} ${child.last_name} (${users[uIdx].username}).`,
    updated_at: nowIso,
  });
});

// Parent submits a password reset request to Admin through Parents Portal
app.post('/api/node-auth/parent-request-admin-reset', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || user.role !== 'parent') {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Parent authentication required.' });
  }
  const targetScope = req.body?.target_scope === 'student' ? 'student' : 'self';
  const studentId = req.body?.student_id ? Number(req.body.student_id) : undefined;
  const reason = String(req.body?.reason || '').trim().slice(0, 300);

  const users: any[] = cachedEnvelope.state.users ? [...cachedEnvelope.state.users] : [...DEFAULT_SEED_USERS];
  const students: any[] = cachedEnvelope.state.students || [];

  let targetUser = user;
  let linkedChild: any = undefined;
  if (targetScope === 'student') {
    linkedChild = students.find(
      (s) => Number(s.student_id) === studentId && Number(s.parent_id) === Number(user.id)
    );
    if (!linkedChild) {
      return res.status(403).json({ success: false, message: 'Selected pupil is not linked to your parent account.' });
    }
    const childUser = users.find((u) => Number(u.id) === Number(linkedChild.user_id) && u.role === 'student');
    if (childUser) {
      targetUser = childUser;
    }
  }

  const existingRequests: any[] = Array.isArray(cachedEnvelope.state.password_reset_requests)
    ? [...cachedEnvelope.state.password_reset_requests]
    : [];

  const primaryCid = getPrimaryCampusId(cachedEnvelope.state);
  const resolvedCampusId =
    (linkedChild?.campus_id ? String(linkedChild.campus_id) : '') ||
    (targetUser.campus_id && String(targetUser.campus_id).toLowerCase() !== 'all' ? String(targetUser.campus_id) : '') ||
    (user.campus_id && String(user.campus_id).toLowerCase() !== 'all' ? String(user.campus_id) : '') ||
    primaryCid;

  const duplicatePending = existingRequests.some(
    (r) =>
      r.status === 'pending' &&
      (!r.campus_id || String(r.campus_id) === resolvedCampusId) &&
      Number(r.user_id) === Number(targetUser.id)
  );
  if (duplicatePending) {
    return res.json({
      success: true,
      message: 'A password reset request for this account is already queued for School Admin.',
    });
  }

  const nowIso = new Date().toISOString();
  const newRequest = {
    request_id: `pwr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    user_id: Number(targetUser.id),
    username: String(targetUser.username),
    email: String(targetUser.email || ''),
    role: String(targetUser.role),
    campus_id: resolvedCampusId,
    source: 'parent_portal',
    requested_by_user_id: Number(user.id),
    requested_by_name: String(user.privileges?.full_name || user.username),
    target_student_id: linkedChild ? Number(linkedChild.student_id) : undefined,
    target_student_name: linkedChild ? `${linkedChild.first_name} ${linkedChild.last_name}`.trim() : undefined,
    reason: reason || (targetScope === 'student' ? 'Requested by parent via Parents Portal' : 'Parent requested account reset via Parents Portal'),
    status: 'pending',
    requested_at: nowIso,
  };

  existingRequests.unshift(newRequest);
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: {
      ...cachedEnvelope.state,
      password_reset_requests: existingRequests.slice(0, 250),
    },
  });

  return res.json({
    success: true,
    request: newRequest,
    message: 'Password reset request sent to School Administration.',
    updated_at: nowIso,
  });
});

function getPrimaryCampusId(st: Record<string, any> | undefined): string {
  const first = Array.isArray(st?.campuses) && st.campuses.length > 0 ? st.campuses[0]?.campus_id : '';
  return normalizeTenantId(first) || DEFAULT_CAMPUS_ID;
}

function isMultiTenantState(st: Record<string, any> | undefined): boolean {
  return Array.isArray(st?.campuses) && st.campuses.length > 1;
}

const TENANT_OPERATIONAL_ARRAY_KEYS = [
  'academic_years',
  'batches',
  'classes',
  'deleted_classes',
  'teachers',
  'students',
  'subject_assignments',
  'attendance',
  'marks',
  'subject_scores',
  'student_electives',
  'subjects',
  'academic_pathways',
  'subject_combinations',
  'school_sections',
  'graduation_records',
  'exams',
  'exam_marks',
  'fees',
  'fee_structures',
  'fee_transactions',
  'fee_adjustments',
  'fee_installment_plans',
  'fee_reminders',
  'fee_refunds',
  'bank_reconciliation_lines',
  'quickbooks_sync_logs',
  'school_expenses',
  'mobile_money_verifications',
  'term_rollover_logs',
  'timetable',
  'vehicles',
  'routes',
  'transport_assignments',
  'hostel_blocks',
  'hostel_rooms',
  'hostel_allocations',
  'exeat_permits',
  'meal_cards',
  'meal_logs',
  'weekly_meal_marking',
  'notices',
  'learning_materials',
  'homework_submissions',
  'online_exams',
  'online_exam_submissions',
  'syllabus_topics',
  'student_topic_progress',
  'grade_resource_attachments',
  'live_lessons',
  'live_lesson_attendance',
  'live_lesson_join_requests',
  'jolly_phonics_plans',
  'student_admissions',
  'ptm_slots',
  'lesson_recordings',
  'sms_campaigns',
  'email_alerts',
  'internal_messages',
  'parent_teacher_messages',
  'school_news',
  'discussion_groups',
  'discussion_posts',
  'polls',
  'event_reminders',
  'shared_documents',
  'school_tasks',
  'hr_departments',
  'hr_employees',
  'hr_attendance',
  'hr_leave_requests',
  'staff_payroll_profiles',
  'payslips',
  'discipline_records',
  'library_books',
  'library_loans',
  'placement_records',
  'inventory_items',
  'gallery_albums',
  'clinic_medications',
  'clinic_visits',
  'pos_sales',
  'procurement_suppliers',
  'purchase_orders',
  'visitor_logs',
  'guardian_pickup_logs',
  'hardware_attendance_events',
  'transport_gps_pings',
  'zra_fiscal_invoices',
  'whatsapp_campaigns',
  'auto_alert_logs',
  'password_reset_requests',
  'login_audit_logs',
  'result_download_logs',
  'ussd_session_logs',
];

function backfillUnassignedInState(st: Record<string, any>, primaryCampusId: string): Record<string, any> {
  const cid = normalizeTenantId(primaryCampusId) || DEFAULT_CAMPUS_ID;
  const next: Record<string, any> = { ...st };
  for (const key of TENANT_OPERATIONAL_ARRAY_KEYS) {
    if (!Array.isArray(next[key])) continue;
    next[key] = next[key].map((item: any) => {
      if (!item || typeof item !== 'object') return item;
      const existing = getRecordTenantId(item);
      if (existing) return item;
      if (key === 'calendar_events' && item.is_national) return { ...item, campus_id: 'ALL' };
      return { ...item, campus_id: cid };
    });
  }
  if (Array.isArray(next.calendar_events)) {
    next.calendar_events = next.calendar_events.map((item: any) => {
      if (!item || typeof item !== 'object' || getRecordTenantId(item)) return item;
      return item.is_national ? { ...item, campus_id: 'ALL' } : { ...item, campus_id: cid };
    });
  }
  if (Array.isArray(next.users)) {
    next.users = next.users.map((u: any) => {
      if (!u || typeof u !== 'object') return u;
      if (String(u.role || '').toLowerCase() === 'superadmin') return u;
      if (getRecordTenantId(u)) return u;
      return { ...u, campus_id: cid };
    });
  }
  return next;
}

function overlayCampusSettingsForPull(st: Record<string, any>, effectiveCampusId: string | 'ALL') {
  const campuses: any[] = Array.isArray(st.campuses) ? st.campuses : [];
  if (!effectiveCampusId || effectiveCampusId === 'ALL') {
    return {
      system_info: st.system_info,
      grading_scales: st.grading_scales,
      assessment_columns: st.assessment_columns,
      assessment_columns_customized: st.assessment_columns_customized,
      result_lock: st.result_lock,
      finance_settings: st.finance_settings,
      shared_whiteboard: st.shared_whiteboard,
      auto_sms_rules: st.auto_sms_rules,
    };
  }
  const campus = campuses.find((c: any) => String(c.campus_id) === String(effectiveCampusId));
  if (!campus) {
    return {
      system_info: st.system_info,
      grading_scales: st.grading_scales,
      assessment_columns: st.assessment_columns,
      assessment_columns_customized: st.assessment_columns_customized,
      result_lock: st.result_lock,
      finance_settings: st.finance_settings,
      shared_whiteboard: st.shared_whiteboard,
      auto_sms_rules: st.auto_sms_rules,
    };
  }

  const primaryId = getPrimaryCampusId(st);
  const isPrimary = !primaryId || String(campus.campus_id) === String(primaryId);
  const baseSi = st.system_info && typeof st.system_info === 'object' ? st.system_info : {};

  const overlaidSystemInfo = {
    ...(isPrimary ? baseSi : {}),
    school_name: campus.name || (isPrimary ? baseSi.school_name : 'School Portal'),
    motto: campus.motto !== undefined ? campus.motto : isPrimary ? baseSi.motto : '',
    address: campus.address !== undefined ? campus.address : isPrimary ? baseSi.address : '',
    phone: campus.phone !== undefined ? campus.phone : isPrimary ? baseSi.phone : '',
    email: campus.email !== undefined ? campus.email : isPrimary ? baseSi.email : '',
    website: campus.website !== undefined ? campus.website : isPrimary ? baseSi.website : '',
    center_no: campus.center_no !== undefined ? campus.center_no : isPrimary ? baseSi.center_no : '',
    principal_name:
      campus.principal_name !== undefined ? campus.principal_name : isPrimary ? baseSi.principal_name : '',
    principal_title:
      campus.principal_title !== undefined ? campus.principal_title : isPrimary ? baseSi.principal_title : 'Principal',
    exam_officer_name:
      campus.exam_officer_name !== undefined ? campus.exam_officer_name : isPrimary ? baseSi.exam_officer_name : '',
    logo_url: campus.logo_url !== undefined ? campus.logo_url : isPrimary ? baseSi.logo_url : '',
    logo_removed:
      campus.logo_removed !== undefined ? Boolean(campus.logo_removed) : isPrimary ? Boolean(baseSi.logo_removed) : false,
    academic_year: campus.academic_year || baseSi.academic_year || String(new Date().getFullYear()),
    current_term: campus.current_term || baseSi.current_term || 'Term 1',
    next_term_begins:
      campus.next_term_begins !== undefined ? campus.next_term_begins : isPrimary ? baseSi.next_term_begins : '',
    currency_symbol: campus.currency_symbol || (isPrimary ? baseSi.currency_symbol : '') || 'K',
    currency_code: campus.currency_code || (isPrimary ? baseSi.currency_code : '') || 'ZMW',
    facilities: {
      has_transport:
        campus.has_transport_service !== undefined
          ? campus.has_transport_service
          : isPrimary
          ? baseSi.facilities?.has_transport !== false
          : true,
      has_meals:
        campus.has_meal_card_service !== undefined
          ? campus.has_meal_card_service
          : isPrimary
          ? baseSi.facilities?.has_meals !== false
          : true,
      has_boarding:
        campus.has_boarding_service !== undefined
          ? campus.has_boarding_service
          : isPrimary
          ? baseSi.facilities?.has_boarding !== false
          : false,
    },
    ...(campus.report_font_scale !== undefined
      ? { report_font_scale: campus.report_font_scale }
      : isPrimary && baseSi.report_font_scale !== undefined
      ? { report_font_scale: baseSi.report_font_scale }
      : { report_font_scale: 1 }),
    ...(campus.report_layout_config
      ? { report_layout_config: campus.report_layout_config }
      : isPrimary && baseSi.report_layout_config
      ? { report_layout_config: baseSi.report_layout_config }
      : {}),
    ...(campus.class_report_layouts
      ? { class_report_layouts: campus.class_report_layouts }
      : isPrimary && baseSi.class_report_layouts
      ? { class_report_layouts: baseSi.class_report_layouts }
      : {}),
    ...(campus.marks_calculation_criteria
      ? { marks_calculation_criteria: campus.marks_calculation_criteria }
      : isPrimary && baseSi.marks_calculation_criteria
      ? { marks_calculation_criteria: baseSi.marks_calculation_criteria }
      : {}),
    ...(campus.class_marks_calculation_criteria
      ? { class_marks_calculation_criteria: campus.class_marks_calculation_criteria }
      : isPrimary && baseSi.class_marks_calculation_criteria
      ? { class_marks_calculation_criteria: baseSi.class_marks_calculation_criteria }
      : {}),
    ...(campus.grading_policies
      ? { grading_policies: campus.grading_policies }
      : isPrimary && baseSi.grading_policies
      ? { grading_policies: baseSi.grading_policies }
      : { grading_policies: [] }),
    ...(campus.term_assessment_columns
      ? { term_assessment_columns: campus.term_assessment_columns }
      : isPrimary && baseSi.term_assessment_columns
      ? { term_assessment_columns: baseSi.term_assessment_columns }
      : {}),
    ...(campus.term_report_columns
      ? { term_report_columns: campus.term_report_columns }
      : isPrimary && baseSi.term_report_columns
      ? { term_report_columns: baseSi.term_report_columns }
      : {}),
    ...(campus.class_term_report_columns
      ? { class_term_report_columns: campus.class_term_report_columns }
      : isPrimary && baseSi.class_term_report_columns
      ? { class_term_report_columns: baseSi.class_term_report_columns }
      : {}),
    ...(campus.term_secondary_columns
      ? { term_secondary_columns: campus.term_secondary_columns }
      : isPrimary && baseSi.term_secondary_columns
      ? { term_secondary_columns: baseSi.term_secondary_columns }
      : {}),
    ...(campus.class_term_secondary_columns
      ? { class_term_secondary_columns: campus.class_term_secondary_columns }
      : isPrimary && baseSi.class_term_secondary_columns
      ? { class_term_secondary_columns: baseSi.class_term_secondary_columns }
      : {}),
    ...(campus.term_report_rows_config
      ? { term_report_rows_config: campus.term_report_rows_config }
      : isPrimary && baseSi.term_report_rows_config
      ? { term_report_rows_config: baseSi.term_report_rows_config }
      : {}),
    ...(campus.class_term_report_rows_config
      ? { class_term_report_rows_config: campus.class_term_report_rows_config }
      : isPrimary && baseSi.class_term_report_rows_config
      ? { class_term_report_rows_config: baseSi.class_term_report_rows_config }
      : {}),
    ...(campus.timetable_slots
      ? { timetable_slots: campus.timetable_slots }
      : isPrimary && baseSi.timetable_slots
      ? { timetable_slots: baseSi.timetable_slots }
      : {}),
    ...(campus.class_timetable_slots
      ? { class_timetable_slots: campus.class_timetable_slots }
      : isPrimary && baseSi.class_timetable_slots
      ? { class_timetable_slots: baseSi.class_timetable_slots }
      : {}),
  };

  return {
    system_info: overlaidSystemInfo,
    grading_scales:
      Array.isArray(campus.grading_scales) && campus.grading_scales.length > 0
        ? campus.grading_scales
        : isPrimary
        ? st.grading_scales
        : Array.isArray(st.grading_scales)
        ? st.grading_scales
        : [],
    assessment_columns:
      Array.isArray(campus.assessment_columns)
        ? campus.assessment_columns
        : isPrimary
        ? st.assessment_columns
        : undefined,
    assessment_columns_customized:
      typeof campus.assessment_columns_customized === 'boolean'
        ? campus.assessment_columns_customized
        : isPrimary
        ? st.assessment_columns_customized
        : false,
    result_lock:
      campus.result_lock ||
      (isPrimary
        ? st.result_lock
        : { locked_for_learners: false, locked_message: 'Results are currently under administrative review.' }),
    finance_settings: campus.finance_settings
      ? { ...campus.finance_settings }
      : isPrimary
      ? st.finance_settings
      : {
          currency_code: campus.currency_code || 'ZMW',
          currency_symbol: campus.currency_symbol || 'K',
        },
    shared_whiteboard:
      campus.shared_whiteboard ||
      (isPrimary
        ? st.shared_whiteboard
        : { authorized_for_students: false, allow_student_draw: false, background: 'blank', items: [] }),
    auto_sms_rules: campus.auto_sms_rules
      ? { ...campus.auto_sms_rules }
      : isPrimary
      ? st.auto_sms_rules
      : { on_absent: false, on_fee_receipt: false },
  };
}

// Minimal public branding endpoint so Login screen shows saved School Name & Crest across browsers (and tenant directory for multi-school login)
app.get('/api/node-sync/branding', async (req, res) => {
  await ensureSqlHydrated();
  const st = cachedEnvelope.state || {};
  const requestedCampus = typeof req.query.campus_id === 'string' ? normalizeTenantId(req.query.campus_id) : '';
  const overlaid = requestedCampus && requestedCampus !== 'ALL'
    ? overlayCampusSettingsForPull(st, requestedCampus).system_info
    : st.system_info;
  const info = overlaid || null;
  const tenants = (Array.isArray(st.campuses) ? st.campuses : []).map((c: any) => ({
    campus_id: String(c.campus_id),
    name: String(c.name || 'School'),
    code: String(c.code || ''),
    motto: c.motto || undefined,
    logo_url: c.logo_url || undefined,
    logo_removed: Boolean(c.logo_removed),
    academic_year: c.academic_year || info?.academic_year || undefined,
  }));
  return res.json({
    success: true,
    initialized: cachedEnvelope.initialized,
    system_info: info
      ? {
          school_name: info.school_name,
          motto: info.motto,
          logo_url: info.logo_url,
          logo_removed: Boolean(info.logo_removed),
          academic_year: info.academic_year,
          center_no: info.center_no,
        }
      : null,
    tenants,
  });
});

// SaaS Multi-Tenant Directory & Provisioning Endpoints
app.get('/api/node-tenants', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const st = cachedEnvelope.state || {};
  const campuses: any[] = Array.isArray(st.campuses) ? st.campuses : [];
  const students: any[] = Array.isArray(st.students) ? st.students : [];
  const teachers: any[] = Array.isArray(st.teachers) ? st.teachers : [];
  const classes: any[] = Array.isArray(st.classes) ? st.classes : [];
  const users: any[] = Array.isArray(st.users) ? st.users : [];
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);

  const visibleCampuses = hasCrossCampusAuthority(user)
    ? campuses
    : campuses.filter((c: any) => String(c.campus_id) === resolveEffectiveCampusId(user, null, primaryId));

  const enriched = visibleCampuses.map((c: any) => {
    const cid = String(c.campus_id);
    const tenantStudents = filterRecordsStrictlyByTenant(students.filter((s: any) => !s._deleted), cid, { allowUnassigned });
    const tenantTeachers = filterRecordsStrictlyByTenant(teachers.filter((t: any) => !t._deleted), cid, { allowUnassigned });
    const tenantClasses = filterRecordsStrictlyByTenant(classes.filter((cl: any) => !cl._deleted), cid, { allowUnassigned });
    const tenantUsers = filterRecordsStrictlyByTenant(
      users.filter((u: any) => String(u.role || '').toLowerCase() !== 'superadmin'),
      cid,
      { allowUnassigned }
    );
    return {
      ...c,
      stats: {
        student_count: tenantStudents.length,
        teacher_count: tenantTeachers.length,
        class_count: tenantClasses.length,
        user_count: tenantUsers.length,
        admin_usernames: tenantUsers
          .filter((u: any) => String(u.role || '').toLowerCase() === 'admin')
          .map((u: any) => String(u.username)),
      },
    };
  });

  return res.json({
    success: true,
    primary_campus_id: primaryId,
    is_superadmin: hasCrossCampusAuthority(user),
    tenants: enriched,
  });
});

app.post('/api/node-tenants/onboard', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !hasCrossCampusAuthority(user)) {
    return res.status(user ? 403 : 401).json({
      success: false,
      message: 'Platform Superadmin privileges are required to onboard a new school tenant.',
    });
  }

  const b = req.body || {};
  const schoolName = String(b.name || '').trim().slice(0, 140);
  const schoolCode = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  const adminUsername = String(b.admin_username || '').trim().slice(0, 50);
  const adminPassword = String(b.admin_password || '').trim();
  const adminFullName = String(b.admin_full_name || `${schoolName} Administrator`).trim().slice(0, 100);
  const adminEmail = String(b.admin_email || `${adminUsername.toLowerCase()}@${(schoolCode || 'school').toLowerCase()}.edu`).trim().toLowerCase().slice(0, 120);

  if (schoolName.length < 3) {
    return res.status(400).json({ success: false, message: 'School name must be at least 3 characters.' });
  }
  if (schoolCode.length < 2) {
    return res.status(400).json({ success: false, message: 'School code must be at least 2 alphanumeric characters.' });
  }
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(adminUsername)) {
    return res.status(400).json({ success: false, message: 'Admin username must be 3-40 characters (letters, numbers, dot, underscore, or hyphen).' });
  }
  if (adminPassword.length < 6) {
    return res.status(400).json({ success: false, message: 'School admin password must be at least 6 characters.' });
  }

  let st = cachedEnvelope.state ? { ...cachedEnvelope.state } : {};
  const existingCampuses: any[] = Array.isArray(st.campuses) ? [...st.campuses] : [];
  if (existingCampuses.some((c: any) => String(c.code || '').toUpperCase() === schoolCode)) {
    return res.status(409).json({ success: false, message: `School code "${schoolCode}" is already registered.` });
  }

  const existingUsers: any[] = Array.isArray(st.users) && st.users.length > 0 ? [...st.users] : [...DEFAULT_SEED_USERS];
  if (existingUsers.some((u: any) => String(u.username || '').toLowerCase() === adminUsername.toLowerCase())) {
    return res.status(409).json({ success: false, message: `Username "${adminUsername}" is already taken.` });
  }
  if (adminEmail && existingUsers.some((u: any) => u.email && String(u.email).toLowerCase() === adminEmail)) {
    return res.status(409).json({ success: false, message: `Email "${adminEmail}" is already registered.` });
  }

  // Ensure primary school records are stamped with primary campus_id before introducing tenant #2+
  const primaryId = getPrimaryCampusId(st);
  if (existingCampuses.length <= 1) {
    st = backfillUnassignedInState(st, primaryId);
  }

  const nextUsersList: any[] = Array.isArray(st.users) && st.users.length > 0 ? [...st.users] : [...DEFAULT_SEED_USERS];
  const nextUserId = Math.max(100, ...nextUsersList.map((u: any) => Number(u.id) || 0)) + 1;
  const campusId = `campus_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  const nowIso = new Date().toISOString();
  const todayStr = nowIso.split('T')[0];

  const newAdminUser = {
    id: nextUserId,
    username: adminUsername,
    password_hash: hashPasswordScrypt(adminPassword),
    role: 'admin',
    email: adminEmail,
    campus_id: campusId,
    created_at: todayStr,
    updated_at: todayStr,
    privileges: {
      can_add_students: true,
      can_delete_students: true,
      can_manage_pupils: true,
      can_manage_faculty: true,
      can_manage_classes: true,
      can_manage_marks: true,
      can_manage_attendance: true,
      can_manage_fees: true,
      can_manage_finance: true,
      can_manage_notices: true,
      can_manage_timetable: true,
      can_manage_materials: true,
      can_manage_exams: true,
      can_manage_all_schools: false,
      can_view_reports: true,
      can_print_reports: true,
      can_use_ai: true,
      full_name: adminFullName,
      password_changed: true,
      first_login_acknowledged: true,
    },
  };

  const academicYearStr = String(b.academic_year || st.system_info?.academic_year || String(new Date().getFullYear())).trim();
  const currentTermStr = String(b.current_term || st.system_info?.current_term || `Term 1 ${academicYearStr}`).trim();
  const allowedCurrencies = ['ZMW', 'USD', 'GBP', 'ZAR', 'KES'];
  const currencyCode = allowedCurrencies.includes(String(b.currency_code || 'ZMW')) ? String(b.currency_code) : 'ZMW';
  const currencySymbol = String(b.currency_symbol || (currencyCode === 'USD' ? '$' : currencyCode === 'GBP' ? '£' : currencyCode === 'ZAR' ? 'R' : currencyCode === 'KES' ? 'KSh' : 'K')).slice(0, 6);

  const allowedCurricula = [
    'National_9_Point',
    'Cambridge_IGCSE',
    'CBC_Competency',
    'GPA_4_Scale',
    'ZAMBIAN_ECZ',
    'CAMBRIDGE_IGCSE',
    'BOTH',
  ];
  const allowedCampusTypes = ['Secondary', 'Primary', 'ECE', 'Technical / Vocational', 'International'];
  const rawPlan = String(b.subscription_plan || 'standard').toLowerCase();
  const normalizedPlan = ['starter', 'standard', 'pro', 'enterprise'].includes(rawPlan) ? rawPlan : 'standard';

  const newCampus = {
    campus_id: campusId,
    name: schoolName,
    code: schoolCode,
    campus_type: allowedCampusTypes.includes(String(b.campus_type)) ? String(b.campus_type) : 'Secondary',
    motto: String(b.motto || 'Excellence & Integrity').slice(0, 140),
    center_no: String(b.center_no || '').slice(0, 80),
    description: String(b.description || '').slice(0, 400),
    address: String(b.address || '').slice(0, 200),
    phone: String(b.phone || '').slice(0, 40),
    email: String(b.email || adminEmail).slice(0, 120),
    website: String(b.website || '').slice(0, 160),
    curriculum_system: allowedCurricula.includes(String(b.curriculum_system)) ? String(b.curriculum_system) : 'National_9_Point',
    academic_year: academicYearStr,
    current_term: currentTermStr,
    currency_code: currencyCode,
    currency_symbol: currencySymbol,
    principal_name: String(b.principal_name || adminFullName).slice(0, 100),
    principal_title: 'Headteacher / Principal',
    exam_officer_name: 'Senior Examination Officer',
    total_capacity: Math.max(10, Math.min(20000, Number(b.total_capacity) || 300)),
    status: 'active',
    subscription_plan: normalizedPlan,
    owner_user_id: nextUserId,
    onboarded_at: nowIso,
    has_boarding_service: b.has_boarding_service !== undefined ? Boolean(b.has_boarding_service) : false,
    has_transport_service: b.has_transport_service !== undefined ? Boolean(b.has_transport_service) : true,
    has_meal_card_service: b.has_meal_card_service !== undefined ? Boolean(b.has_meal_card_service) : true,
    result_lock: {
      locked_for_learners: false,
      locked_message: 'Results are currently under administrative review.',
    },
    finance_settings: {
      currency_code: currencyCode,
      currency_symbol: currencySymbol,
      mobile_money_provider: 'MTN MoMo',
      mobile_money_account_name: schoolName,
      mobile_money_merchant_code: '',
      momo_merchant_code: '',
      momo_webhook_secret: '',
      bank_name: '',
      bank_account_name: schoolName,
      bank_account_number: '',
      bank_branch_code: '',
      quickbooks_enabled: false,
      quickbooks_company_id: '',
      quickbooks_income_account: 'School Fees Income',
      quickbooks_tax_code: 'EXEMPT',
      auto_sync_payments_to_qb: false,
      zra_tpin: '',
    },
    grading_policies: [],
    report_font_scale: 1,
    auto_sms_rules: {
      on_absent: false,
      on_fee_receipt: false,
      absentee_auto_sms: true,
      fee_overdue_auto_sms: false,
      overdue_days_threshold: 14,
      clinic_visit_auto_sms: true,
      gate_tap_auto_sms: false,
      sender_channel: 'sms',
    },
    shared_whiteboard: {
      authorized_for_students: false,
      allow_student_draw: false,
      background: 'blank',
      items: [],
      updated_at: nowIso,
    },
  };

  const existingYears: any[] = Array.isArray(st.academic_years) ? [...st.academic_years] : [];
  const nextYearId = Math.max(0, ...existingYears.map((y: any) => Number(y.year_id) || 0)) + 1;
  const newAcademicYear = {
    year_id: nextYearId,
    year_name: academicYearStr,
    start_date: `${academicYearStr.slice(0, 4)}-01-12`,
    end_date: `${academicYearStr.slice(0, 4)}-12-04`,
    current_term: currentTermStr,
    is_active: true,
    campus_id: campusId,
  };

  const existingDepts: any[] = Array.isArray(st.hr_departments) ? [...st.hr_departments] : [];
  const starterDepts = ['Academic Teaching Staff', 'Administration & Finance', 'Support & Operations'].map((dName, i) => ({
    dept_id: `dept_${campusId}_${i + 1}`,
    name: dName,
    campus_id: campusId,
    created_at: nowIso,
  }));

  const updatedState = {
    ...st,
    campuses_migrated_single: true,
    campuses: [...existingCampuses, newCampus],
    users: [...nextUsersList, newAdminUser],
    academic_years: [...existingYears, newAcademicYear],
    hr_departments: [...existingDepts, ...starterDepts],
  };

  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: updatedState,
  });
  broadcastSchoolEvent('state_updated', { updated_at: nowIso });

  return res.json({
    success: true,
    campus: newCampus,
    admin_user: attachFirstLoginFlags(newAdminUser),
    academic_year: newAcademicYear,
    updated_at: nowIso,
    message: `Onboarded "${schoolName}" (${schoolCode}) with isolated School Admin "${adminUsername}".`,
  });
});

app.put('/api/node-tenants/:campusId', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !hasCrossCampusAuthority(user)) {
    return res.status(user ? 403 : 401).json({
      success: false,
      message: 'Platform Superadmin privileges are required to update a school tenant.',
    });
  }

  const campusId = normalizeTenantId(req.params.campusId);
  const st = cachedEnvelope.state ? { ...cachedEnvelope.state } : {};
  const campuses: any[] = Array.isArray(st.campuses) ? [...st.campuses] : [];
  const idx = campuses.findIndex((c: any) => String(c.campus_id) === campusId);
  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'School tenant not found.' });
  }

  const b = req.body || {};
  const existing = campuses[idx];
  const nextCode = b.code !== undefined
    ? String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
    : existing.code;
  if (b.code !== undefined && nextCode.length < 2) {
    return res.status(400).json({ success: false, message: 'School code must be at least 2 characters.' });
  }
  if (nextCode && campuses.some((c: any, i: number) => i !== idx && String(c.code || '').toUpperCase() === nextCode)) {
    return res.status(409).json({ success: false, message: `School code "${nextCode}" is already used by another school.` });
  }

  const nextName = b.name !== undefined ? String(b.name || '').trim().slice(0, 140) : existing.name;
  if (!nextName || nextName.length < 3) {
    return res.status(400).json({ success: false, message: 'School name must be at least 3 characters.' });
  }

  const allowedPlans = ['starter', 'standard', 'pro', 'enterprise'];
  const allowedStatuses = ['active', 'suspended', 'trial'];
  const nextCampus = {
    ...existing,
    name: nextName,
    code: nextCode,
    ...(b.campus_type !== undefined ? { campus_type: String(b.campus_type).slice(0, 60) } : {}),
    ...(b.curriculum_system !== undefined ? { curriculum_system: String(b.curriculum_system).slice(0, 60) } : {}),
    ...(b.motto !== undefined ? { motto: String(b.motto).slice(0, 140) } : {}),
    ...(b.logo_removed === true
      ? { logo_removed: true, logo_url: '' }
      : b.logo_removed === false
      ? { logo_removed: false, ...(b.logo_url !== undefined ? { logo_url: String(b.logo_url) } : {}) }
      : b.logo_url !== undefined
      ? { logo_url: String(b.logo_url), ...(String(b.logo_url).trim() ? { logo_removed: false } : {}) }
      : {}),
    ...(b.center_no !== undefined ? { center_no: String(b.center_no).slice(0, 80) } : {}),
    ...(b.description !== undefined ? { description: String(b.description).slice(0, 400) } : {}),
    ...(b.address !== undefined ? { address: String(b.address).slice(0, 200) } : {}),
    ...(b.phone !== undefined ? { phone: String(b.phone).slice(0, 40) } : {}),
    ...(b.email !== undefined ? { email: String(b.email).slice(0, 120) } : {}),
    ...(b.website !== undefined ? { website: String(b.website).slice(0, 160) } : {}),
    ...(b.principal_name !== undefined ? { principal_name: String(b.principal_name).slice(0, 100) } : {}),
    ...(b.principal_title !== undefined ? { principal_title: String(b.principal_title).slice(0, 100) } : {}),
    ...(b.exam_officer_name !== undefined ? { exam_officer_name: String(b.exam_officer_name).slice(0, 100) } : {}),
    ...(b.academic_year !== undefined ? { academic_year: String(b.academic_year).slice(0, 40) } : {}),
    ...(b.current_term !== undefined ? { current_term: String(b.current_term).slice(0, 60) } : {}),
    ...(b.currency_code !== undefined ? { currency_code: String(b.currency_code).slice(0, 10) } : {}),
    ...(b.currency_symbol !== undefined ? { currency_symbol: String(b.currency_symbol).slice(0, 6) } : {}),
    ...(b.total_capacity !== undefined ? { total_capacity: Math.max(10, Math.min(20000, Number(b.total_capacity) || 300)) } : {}),
    ...(b.subscription_plan !== undefined && allowedPlans.includes(String(b.subscription_plan).toLowerCase())
      ? { subscription_plan: String(b.subscription_plan).toLowerCase() }
      : {}),
    ...(b.status !== undefined && allowedStatuses.includes(String(b.status).toLowerCase())
      ? { status: String(b.status).toLowerCase() }
      : {}),
    ...(b.has_boarding_service !== undefined ? { has_boarding_service: Boolean(b.has_boarding_service) } : {}),
    ...(b.has_transport_service !== undefined ? { has_transport_service: Boolean(b.has_transport_service) } : {}),
    ...(b.has_meal_card_service !== undefined ? { has_meal_card_service: Boolean(b.has_meal_card_service) } : {}),
  };

  campuses[idx] = nextCampus;
  const primaryId = getPrimaryCampusId(st);
  const nextSystemInfo =
    campusId === primaryId && st.system_info
      ? {
          ...st.system_info,
          school_name: nextCampus.name,
          ...(nextCampus.motto !== undefined ? { motto: nextCampus.motto } : {}),
          ...(nextCampus.address !== undefined ? { address: nextCampus.address } : {}),
          ...(nextCampus.phone !== undefined ? { phone: nextCampus.phone } : {}),
          ...(nextCampus.email !== undefined ? { email: nextCampus.email } : {}),
          ...(nextCampus.center_no !== undefined ? { center_no: nextCampus.center_no } : {}),
          ...(nextCampus.principal_name !== undefined ? { principal_name: nextCampus.principal_name } : {}),
        }
      : st.system_info;

  const nowIso = new Date().toISOString();
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: {
      ...st,
      campuses,
      system_info: nextSystemInfo,
    },
  });
  broadcastSchoolEvent('state_updated', { updated_at: nowIso });

  return res.json({
    success: true,
    campus: nextCampus,
    updated_at: nowIso,
    message: `Updated "${nextCampus.name}" configuration.`,
  });
});

app.delete('/api/node-tenants/:campusId', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !hasCrossCampusAuthority(user)) {
    return res.status(user ? 403 : 401).json({
      success: false,
      message: 'Platform Superadmin privileges are required to remove a school tenant.',
    });
  }

  const campusId = normalizeTenantId(req.params.campusId);
  const st = cachedEnvelope.state ? { ...cachedEnvelope.state } : {};
  const campuses: any[] = Array.isArray(st.campuses) ? [...st.campuses] : [];
  if (campuses.length <= 1) {
    return res.status(400).json({ success: false, message: 'Cannot delete the sole active school tenant.' });
  }
  const primaryId = getPrimaryCampusId(st);
  if (campusId === primaryId) {
    return res.status(400).json({ success: false, message: 'Cannot delete the primary flagship school tenant.' });
  }
  const targetCampus = campuses.find((c: any) => String(c.campus_id) === campusId);
  if (!targetCampus) {
    return res.status(404).json({ success: false, message: 'School tenant not found.' });
  }

  const nextState: Record<string, any> = {
    ...st,
    campuses: campuses.filter((c: any) => String(c.campus_id) !== campusId),
    users: (Array.isArray(st.users) ? st.users : []).filter(
      (u: any) => hasCrossCampusAuthority(u) || String(u.campus_id || '') !== campusId
    ),
  };

  for (const key of TENANT_OPERATIONAL_ARRAY_KEYS) {
    if (!Array.isArray(nextState[key])) continue;
    nextState[key] = nextState[key].filter((item: any) => String(item?.campus_id || '') !== campusId);
  }
  if (Array.isArray(nextState.calendar_events)) {
    nextState.calendar_events = nextState.calendar_events.filter(
      (item: any) => String(item?.campus_id || '') !== campusId
    );
  }

  const nowIso = new Date().toISOString();
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: nextState,
  });
  broadcastSchoolEvent('state_updated', { updated_at: nowIso });

  return res.json({
    success: true,
    campus_id: campusId,
    updated_at: nowIso,
    message: `Removed school tenant "${targetCampus.name}".`,
  });
});

app.get('/api/node-sync/ping', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(user.role)) {
    return res.status(user ? 403 : 401).json({ success: false, connected: false, message: 'Staff authentication required.' });
  }
  const st = cachedEnvelope.state;
  const effectiveCampusId = resolveEffectiveCampusId(user, typeof req.query.campus_id === 'string' ? req.query.campus_id : undefined, getPrimaryCampusId(st));
  const allowUnassigned = !isMultiTenantState(st);
  const countScoped = (arr: any) =>
    filterRecordsStrictlyByTenant(Array.isArray(arr) ? arr : [], effectiveCampusId, { allowUnassigned }).length;
  return res.json({
    success: true,
    connected: true,
    is_mysql: false,
    server: 'Node Persistent Storage',
    storage_engine: 'JSON File Store',
    database_name: '.ryn-data/school-state.json',
    initialized: cachedEnvelope.initialized,
    effective_campus_id: effectiveCampusId,
    table_counts: {
      users: countScoped((st.users || []).filter((u: any) => hasCrossCampusAuthority(user) || String(u.role || '').toLowerCase() !== 'superadmin')),
      students: countScoped(st.students),
      classes: countScoped(st.classes),
      teachers: countScoped(st.teachers),
      marks: countScoped(st.marks),
      subject_scores: countScoped(st.subject_scores),
      exams: countScoped(st.exams),
    },
    timestamp: cachedEnvelope.updated_at,
  });
});

app.get('/api/node-sync/pull', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (!cachedEnvelope.initialized) {
    return res.json({ success: true, initialized: false, data: null });
  }
  const since = typeof req.query.since === 'string' ? req.query.since.trim() : '';
  if (since && since === cachedEnvelope.updated_at) {
    return res.json({
      success: true,
      initialized: true,
      unchanged: true,
      source: 'node_server',
      updated_at: cachedEnvelope.updated_at,
    });
  }

  const st = cachedEnvelope.state;
  const role = String(user.role || '');
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);

  // Staff get operational data (never password hashes or OTP tokens; HR PII, payroll & audit logs scoped by leadership role and strictly isolated by tenant)
  if (STAFF_ROLES.includes(role)) {
    const {
      password_reset_tokens: _prt,
      password_reset_requests: rawResetReqs,
      login_audit_logs: rawLoginLogs,
      result_download_logs: rawDownloadLogs,
      hr_employees: rawHrEmployees,
      hr_attendance: rawHrAttendance,
      hr_leave_requests: rawHrLeaveRequests,
      staff_payroll_profiles: rawPayrollProfiles,
      payslips: rawPayslips,
      student_remarks: rawStudentRemarks,
      grading_policies: rawGradingPolicies,
      ...safeState
    } = st;
    const isLeadership = LEADERSHIP_RESET_ROLES.includes(role);
    const isCrossTenant = hasCrossCampusAuthority(user);
    const requestedCampus = typeof req.query.campus_id === 'string' ? req.query.campus_id.trim() : '';
    const effectiveCampusId = resolveEffectiveCampusId(user, requestedCampus, primaryId);
    const scopeArr = (arr: any, allowGlobalMarker = false) =>
      filterRecordsStrictlyByTenant(
        (Array.isArray(arr) ? arr : []).filter((r: any) => !r?._deleted),
        effectiveCampusId,
        { allowUnassigned, allowGlobalMarker }
      );
    const overlaidSettings = overlayCampusSettingsForPull(st, effectiveCampusId);
    const scopedUsersRaw = stripPasswordHashes(st.users || []).filter(
      (u: any) => isCrossTenant || String(u.role || '').toLowerCase() !== 'superadmin'
    );
    const scopedUsers = effectiveCampusId === 'ALL'
      ? scopedUsersRaw
      : scopedUsersRaw.filter((u: any) => {
          if (String(u.role || '').toLowerCase() === 'superadmin') return isCrossTenant;
          const uCid = getRecordTenantId(u);
          if (!uCid) return allowUnassigned;
          return uCid === effectiveCampusId;
        });
    const scopedStudents = scopeArr(st.students);
    const scopedStudentIdSet = new Set(scopedStudents.map((s: any) => Number(s.student_id)));
    const scopedStudentRemarks = (() => {
      if (!rawStudentRemarks || typeof rawStudentRemarks !== 'object') return {};
      if (effectiveCampusId === 'ALL') return rawStudentRemarks;
      const out: Record<string, any> = {};
      Object.entries(rawStudentRemarks).forEach(([k, v]) => {
        const m = String(k).match(/^remarks_(\d+)_/);
        if (m && scopedStudentIdSet.has(Number(m[1]))) {
          out[k] = v;
        }
      });
      return out;
    })();

    const uid = Number(user.id);
    const linkedTeacherIds = new Set(
      scopeArr(st.teachers)
        .filter((t: any) => Number(t.user_id) === uid)
        .map((t: any) => Number(t.teacher_id))
    );
    const myHrEmployeeIds = new Set(
      scopeArr(rawHrEmployees)
        .filter(
          (e: any) =>
            Number(e?.user_id) === uid ||
            (e?.teacher_id !== undefined && linkedTeacherIds.has(Number(e.teacher_id)))
        )
        .map((e: any) => String(e.employee_id))
    );
    const myProfileIds = new Set(
      scopeArr(rawPayrollProfiles)
        .filter(
          (p: any) =>
            Number(p?.user_id) === uid ||
            (p?.teacher_id !== undefined && linkedTeacherIds.has(Number(p.teacher_id))) ||
            (p?.employee_id && myHrEmployeeIds.has(String(p.employee_id)))
        )
        .map((p: any) => String(p.profile_id))
    );

    return res.json({
      success: true,
      initialized: true,
      source: 'node_server',
      effective_campus_id: effectiveCampusId,
      updated_at: cachedEnvelope.updated_at,
      data: {
        ...safeState,
        ...overlaidSettings,
        active_campus_id: effectiveCampusId === 'ALL' ? 'all' : effectiveCampusId,
        users: scopedUsers,
        campuses: isCrossTenant
          ? (st.campuses || [])
          : (st.campuses || []).filter((c: any) => String(c.campus_id) === effectiveCampusId),
        academic_years: scopeArr(st.academic_years),
        batches: scopeArr(st.batches),
        classes: scopeArr(st.classes),
        deleted_classes: scopeArr(st.deleted_classes),
        teachers: scopeArr(st.teachers),
        students: scopedStudents,
        student_remarks: scopedStudentRemarks,
        subject_assignments: scopeArr(st.subject_assignments),
        attendance: scopeArr(st.attendance),
        marks: scopeArr(st.marks),
        subject_scores: scopeArr(st.subject_scores),
        student_electives: scopeArr(st.student_electives),
        subjects: scopeArr(st.subjects, true),
        academic_pathways: scopeArr(st.academic_pathways, true),
        subject_combinations: scopeArr(st.subject_combinations, true),
        school_sections: scopeArr(st.school_sections, true),
        graduation_records: scopeArr(st.graduation_records),
        grading_policies: scopeArr(rawGradingPolicies),
        exams: scopeArr(st.exams),
        exam_marks: scopeArr(st.exam_marks),
        fees: scopeArr(st.fees),
        fee_structures: scopeArr(st.fee_structures),
        fee_transactions: scopeArr(st.fee_transactions),
        fee_adjustments: scopeArr(st.fee_adjustments),
        fee_installment_plans: scopeArr(st.fee_installment_plans),
        fee_reminders: scopeArr(st.fee_reminders),
        fee_refunds: scopeArr(st.fee_refunds),
        bank_reconciliation_lines: scopeArr(st.bank_reconciliation_lines),
        quickbooks_sync_logs: scopeArr(st.quickbooks_sync_logs),
        school_expenses: scopeArr(st.school_expenses),
        term_rollover_logs: scopeArr(st.term_rollover_logs),
        timetable: scopeArr(st.timetable),
        vehicles: scopeArr(st.vehicles),
        routes: scopeArr(st.routes),
        transport_assignments: scopeArr(st.transport_assignments),
        hostel_blocks: scopeArr(st.hostel_blocks),
        hostel_rooms: scopeArr(st.hostel_rooms),
        hostel_allocations: scopeArr(st.hostel_allocations),
        exeat_permits: scopeArr(st.exeat_permits),
        meal_cards: scopeArr(st.meal_cards),
        meal_logs: scopeArr(st.meal_logs),
        weekly_meal_marking: scopeArr(st.weekly_meal_marking),
        calendar_events: scopeArr(st.calendar_events, true),
        learning_materials: scopeArr(st.learning_materials),
        homework_submissions: scopeArr(st.homework_submissions),
        online_exams: scopeArr(st.online_exams),
        online_exam_submissions: scopeArr(st.online_exam_submissions),
        syllabus_topics: scopeArr(st.syllabus_topics),
        student_topic_progress: scopeArr(st.student_topic_progress),
        grade_resource_attachments: scopeArr(st.grade_resource_attachments),
        live_lessons: scopeArr(st.live_lessons),
        live_lesson_attendance: scopeArr(st.live_lesson_attendance),
        live_lesson_join_requests: scopeArr(st.live_lesson_join_requests),
        jolly_phonics_plans: scopeArr(st.jolly_phonics_plans),
        notices: scopeArr(st.notices),
        discipline_records: scopeArr(st.discipline_records),
        library_books: scopeArr(st.library_books),
        library_loans: scopeArr(st.library_loans),
        placement_records: scopeArr(st.placement_records),
        inventory_items: scopeArr(st.inventory_items),
        gallery_albums: scopeArr(st.gallery_albums),
        student_admissions: scopeArr(st.student_admissions),
        ptm_slots: scopeArr(st.ptm_slots),
        lesson_recordings: scopeArr(st.lesson_recordings),
        mobile_money_verifications: scopeArr(st.mobile_money_verifications),
        sms_campaigns: scopeArr(st.sms_campaigns),
        email_alerts: scopeArr(st.email_alerts),
        internal_messages: scopeArr(st.internal_messages),
        parent_teacher_messages: scopeArr(st.parent_teacher_messages),
        school_news: scopeArr(st.school_news),
        discussion_groups: scopeArr(st.discussion_groups),
        discussion_posts: scopeArr(st.discussion_posts),
        polls: scopeArr(st.polls),
        event_reminders: scopeArr(st.event_reminders),
        shared_documents: scopeArr(st.shared_documents),
        school_tasks: scopeArr(st.school_tasks),
        clinic_medications: scopeArr(st.clinic_medications),
        clinic_visits: scopeArr(st.clinic_visits),
        pos_sales: scopeArr(st.pos_sales),
        procurement_suppliers: scopeArr(st.procurement_suppliers),
        purchase_orders: scopeArr(st.purchase_orders),
        visitor_logs: scopeArr(st.visitor_logs),
        guardian_pickup_logs: scopeArr(st.guardian_pickup_logs),
        hardware_attendance_events: scopeArr(st.hardware_attendance_events),
        transport_gps_pings: scopeArr(st.transport_gps_pings),
        zra_fiscal_invoices: scopeArr(st.zra_fiscal_invoices),
        whatsapp_campaigns: scopeArr(st.whatsapp_campaigns),
        auto_alert_logs: scopeArr(st.auto_alert_logs),
        ussd_session_logs: scopeArr(st.ussd_session_logs),
        hr_departments: scopeArr(st.hr_departments),
        password_reset_requests: isLeadership ? scopeArr(rawResetReqs) : [],
        login_audit_logs: isLeadership ? scopeArr(rawLoginLogs) : [],
        result_download_logs: isLeadership ? scopeArr(rawDownloadLogs) : [],
        hr_employees: isLeadership
          ? scopeArr(rawHrEmployees)
          : scopeArr(rawHrEmployees).filter(
              (e: any) => Number(e?.user_id) === uid || myHrEmployeeIds.has(String(e?.employee_id))
            ),
        hr_attendance: isLeadership
          ? scopeArr(rawHrAttendance)
          : scopeArr(rawHrAttendance).filter(
              (a: any) => Number(a?.user_id) === uid || myHrEmployeeIds.has(String(a?.employee_id))
            ),
        hr_leave_requests: isLeadership
          ? scopeArr(rawHrLeaveRequests)
          : scopeArr(rawHrLeaveRequests).filter(
              (l: any) => Number(l?.user_id) === uid || myHrEmployeeIds.has(String(l?.employee_id))
            ),
        staff_payroll_profiles: isLeadership
          ? scopeArr(rawPayrollProfiles)
          : scopeArr(rawPayrollProfiles).filter(
              (p: any) => myProfileIds.has(String(p?.profile_id)) || Number(p?.user_id) === uid
            ),
        payslips: isLeadership
          ? scopeArr(rawPayslips)
          : scopeArr(rawPayslips).filter(
              (ps: any) =>
                Number(ps?.user_id) === uid ||
                myProfileIds.has(String(ps?.profile_id)) ||
                myHrEmployeeIds.has(String(ps?.employee_id))
            ),
      },
    });
  }

  // Pupils and Parents get strictly scoped personal/ward + same-school data
  const userCampusId = resolveEffectiveCampusId(user, null, primaryId);
  const scopeStudentData = (arr: any, allowGlobalMarker = false) =>
    filterRecordsStrictlyByTenant(
      (Array.isArray(arr) ? arr : []).filter((r: any) => !r?._deleted),
      userCampusId,
      { allowUnassigned, allowGlobalMarker }
    );
  const learnerOverlay = overlayCampusSettingsForPull(st, userCampusId);

  const students: any[] = scopeStudentData(st.students);
  let myStudents: any[] = [];
  if (role === 'student') {
    myStudents = students.filter(
      (s) =>
        (user.student_id != null && Number(s.student_id) === Number(user.student_id)) ||
        (s.user_id != null && Number(s.user_id) === Number(user.id))
    );
  } else if (role === 'parent') {
    myStudents = students.filter((s) => Number(s.parent_id) === Number(user.id));
  }
  const myStudentIds = new Set(myStudents.map((s) => Number(s.student_id)));
  const myClassIds = new Set(myStudents.map((s) => Number(s.class_id)));

  const safeSelfUser = attachFirstLoginFlags(user);
  const resultLock = learnerOverlay.result_lock || {};
  const normalizeTermKey = (t?: string) => String(t || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const isTermLockedForLearners = (rl: any, term?: string): boolean => {
    const fallback = typeof rl?.locked_for_learners === 'boolean' ? rl.locked_for_learners : true;
    const termLocks = rl?.term_locks;
    if (!term || !termLocks || typeof termLocks !== 'object') return fallback;
    const key = normalizeTermKey(term);
    if (termLocks[key] && typeof termLocks[key].locked_for_learners === 'boolean') {
      return termLocks[key].locked_for_learners;
    }
    for (const [k, v] of Object.entries(termLocks)) {
      if (normalizeTermKey(k) === key && v && typeof (v as any).locked_for_learners === 'boolean') {
        return (v as any).locked_for_learners;
      }
    }
    return fallback;
  };

  const activeTerm = learnerOverlay.system_info?.current_term || st.system_info?.current_term || 'TERM 2 2026';
  const isStudentLockedInConfig = (rl: any, studentId: number, term?: string): boolean => {
    const sidStr = String(Number(studentId));
    const termStudentLocks = rl?.term_student_locks;
    if (term && termStudentLocks && typeof termStudentLocks === 'object') {
      const key = normalizeTermKey(term);
      let termMap: any = termStudentLocks[key];
      if (!termMap) {
        const matched = Object.keys(termStudentLocks).find((k) => normalizeTermKey(k) === key);
        if (matched) termMap = termStudentLocks[matched];
      }
      if (termMap && typeof termMap === 'object') {
        const entry = termMap[sidStr] ?? termMap[studentId];
        if (entry && typeof entry.locked === 'boolean') return entry.locked;
      }
    }
    const globalLocks = rl?.student_locks;
    if (globalLocks && typeof globalLocks === 'object') {
      const entry = globalLocks[sidStr] ?? globalLocks[studentId];
      if (entry && typeof entry.locked === 'boolean') return entry.locked;
    }
    return false;
  };

  const isTermResultLocked = isTermLockedForLearners(resultLock, activeTerm);
  const areAllMyStudentsLocked =
    myStudents.length > 0 &&
    myStudents.every((s) => isStudentLockedInConfig(resultLock, Number(s.student_id), activeTerm));
  const isResultsLockedForLearners = isTermResultLocked || areAllMyStudentsLocked;
  const scopedExams = scopeStudentData(st.exams);
  const examTermMap = new Map<number, string>(
    scopedExams.map((ex: any) => [Number(ex.exam_id), String(ex.term || activeTerm)])
  );

  const scopedGradeAttachments = scopeStudentData(st.grade_resource_attachments).filter(
    (ga: any) =>
      ga.class_id === 'all' ||
      !ga.class_id ||
      Number(ga.class_id) === 0 ||
      myClassIds.has(Number(ga.class_id))
  );
  const attachedLearningMaterialIds = new Set(
    scopedGradeAttachments
      .filter((ga: any) => ga.source_kind === 'learning_material')
      .map((ga: any) => String(ga.resource_id))
  );
  const scopedTeachers = scopeStudentData(st.teachers);
  const scopedUsersForSchool = filterRecordsStrictlyByTenant(st.users || [], userCampusId, { allowUnassigned });
  const scopedWhiteboard = learnerOverlay.shared_whiteboard || st.shared_whiteboard;

  const scopedData: Record<string, any> = {
    users: [safeSelfUser],
    system_info: learnerOverlay.system_info,
    campuses: (st.campuses || []).filter((c: any) => String(c.campus_id) === String(userCampusId)),
    active_campus_id: userCampusId,
    academic_years: scopeStudentData(st.academic_years),
    classes: scopeStudentData(st.classes),
    subjects: scopeStudentData(st.subjects, true),
    academic_pathways: scopeStudentData(st.academic_pathways, true),
    subject_combinations: scopeStudentData(st.subject_combinations, true),
    grading_scales: learnerOverlay.grading_scales,
    assessment_columns: learnerOverlay.assessment_columns,
    assessment_columns_customized: learnerOverlay.assessment_columns_customized,
    result_lock: resultLock,
    results_locked: isResultsLockedForLearners,
    school_sections: scopeStudentData(st.school_sections, true),
    role_permissions: st.role_permissions,
    zambia_publications: st.zambia_publications,
    grade_resource_attachments: scopedGradeAttachments,
    teachers: scopedTeachers,
    students: myStudents,
    student_remarks: (() => {
      const rawRemarks = st.student_remarks;
      if (!rawRemarks || typeof rawRemarks !== 'object') return {};
      const out: Record<string, any> = {};
      Object.entries(rawRemarks).forEach(([k, v]) => {
        const m = String(k).match(/^remarks_(\d+)_/);
        if (m && myStudentIds.has(Number(m[1]))) {
          out[k] = v;
        }
      });
      return out;
    })(),
    subject_assignments: scopeStudentData(st.subject_assignments).filter((sa: any) => myClassIds.has(Number(sa.class_id))),
    attendance: scopeStudentData(st.attendance).filter((a: any) => myStudentIds.has(Number(a.student_id))),
    marks: scopeStudentData(st.marks).filter(
      (m: any) =>
        myStudentIds.has(Number(m.student_id)) &&
        !isTermLockedForLearners(resultLock, m.term) &&
        !isStudentLockedInConfig(resultLock, Number(m.student_id), m.term)
    ),
    subject_scores: scopeStudentData(st.subject_scores).filter(
      (ss: any) =>
        myStudentIds.has(Number(ss.student_id)) &&
        !isTermLockedForLearners(resultLock, ss.term) &&
        !isStudentLockedInConfig(resultLock, Number(ss.student_id), ss.term)
    ),
    finance_settings: learnerOverlay.finance_settings,
    fee_transactions: scopeStudentData(st.fee_transactions).filter((ft: any) => myStudentIds.has(Number(ft.student_id))),
    fees: scopeStudentData(st.fees).filter((f: any) => myStudentIds.has(Number(f.student_id))),
    fee_adjustments: scopeStudentData(st.fee_adjustments).filter((fa: any) => myStudentIds.has(Number(fa.student_id))),
    fee_installment_plans: scopeStudentData(st.fee_installment_plans).filter((fp: any) => myStudentIds.has(Number(fp.student_id))),
    mobile_money_verifications: scopeStudentData(st.mobile_money_verifications).filter((mv: any) => myStudentIds.has(Number(mv.student_id))),
    fee_refunds: scopeStudentData(st.fee_refunds).filter((fr: any) => myStudentIds.has(Number(fr.student_id))),
    discipline_records: scopeStudentData(st.discipline_records).filter((dr: any) => myStudentIds.has(Number(dr.student_id))),
    library_books: scopeStudentData(st.library_books),
    library_loans: scopeStudentData(st.library_loans).filter((ll: any) => myStudentIds.has(Number(ll.student_id))),
    hostel_blocks: scopeStudentData(st.hostel_blocks),
    hostel_rooms: scopeStudentData(st.hostel_rooms),
    hostel_allocations: scopeStudentData(st.hostel_allocations).filter((ha: any) => myStudentIds.has(Number(ha.student_id))),
    vehicles: scopeStudentData(st.vehicles),
    routes: scopeStudentData(st.routes),
    transport_assignments: scopeStudentData(st.transport_assignments).filter((ta: any) => myStudentIds.has(Number(ta.student_id))),
    exams: scopedExams.filter((ex: any) => myClassIds.has(Number(ex.class_id))),
    exam_marks: scopeStudentData(st.exam_marks).filter((em: any) => {
      const termForExam = examTermMap.get(Number(em.exam_id)) || activeTerm;
      return (
        myStudentIds.has(Number(em.student_id)) &&
        !isTermLockedForLearners(resultLock, termForExam) &&
        !isStudentLockedInConfig(resultLock, Number(em.student_id), termForExam)
      );
    }),
    timetable: scopeStudentData(st.timetable).filter((t: any) => myClassIds.has(Number(t.class_id))),
    ptm_slots: scopeStudentData(st.ptm_slots),
    lesson_recordings: scopeStudentData(st.lesson_recordings).filter(
      (rec: any) => !rec.class_id || Number(rec.class_id) === 0 || myClassIds.has(Number(rec.class_id))
    ),
    notices: scopeStudentData(st.notices).filter((n: any) => {
      if (n.target_type === 'everyone') return true;
      if (n.target_type === 'class') return myClassIds.has(Number(n.target_class_id));
      if (n.target_type === 'parent' && role === 'parent') {
        return Number(n.target_parent_id) === Number(user.id) || myStudentIds.has(Number(n.target_student_id));
      }
      return false;
    }),
    calendar_events: scopeStudentData(st.calendar_events, true),
    learning_materials: scopeStudentData(st.learning_materials).filter(
      (lm: any) =>
        !lm.class_id ||
        myClassIds.has(Number(lm.class_id)) ||
        attachedLearningMaterialIds.has(String(lm.material_id))
    ),
    homework_submissions: scopeStudentData(st.homework_submissions).filter((hs: any) => myStudentIds.has(Number(hs.student_id))),
    online_exams: stripExamAnswersForStudent(
      scopeStudentData(st.online_exams).filter((oe: any) => !oe.class_id || myClassIds.has(Number(oe.class_id)))
    ),
    online_exam_submissions: scopeStudentData(st.online_exam_submissions).filter((os: any) =>
      myStudentIds.has(Number(os.student_id))
    ),
    syllabus_topics: scopeStudentData(st.syllabus_topics).filter((stItem: any) => !stItem.class_id || myClassIds.has(Number(stItem.class_id))),
    student_topic_progress: scopeStudentData(st.student_topic_progress).filter((tp: any) =>
      myStudentIds.has(Number(tp.student_id))
    ),
    jolly_phonics_plans: scopeStudentData(st.jolly_phonics_plans).filter((jp: any) =>
      myStudentIds.has(Number(jp.student_id))
    ),
    live_lessons: scopeStudentData(st.live_lessons).filter((ll: any) => {
      const mType = ll.meeting_type || 'class_lesson';
      if (role === 'student') {
        if (mType === 'staff_meeting' || mType === 'parent_meeting') return false;
        return !ll.class_id || Number(ll.class_id) === 0 || myClassIds.has(Number(ll.class_id));
      }
      if (role === 'parent') {
        if (mType !== 'parent_meeting' && mType !== 'all_school') return false;
        return !ll.class_id || Number(ll.class_id) === 0 || myClassIds.has(Number(ll.class_id));
      }
      return false;
    }),
    live_lesson_join_requests: scopeStudentData(st.live_lesson_join_requests).filter(
      (jr: any) => Number(jr.user_id) === Number(user.id) || myStudentIds.has(Number(jr.student_id))
    ),
    live_lesson_attendance: scopeStudentData(st.live_lesson_attendance).filter((la: any) =>
      myStudentIds.has(Number(la.student_id))
    ),
    shared_whiteboard: scopedWhiteboard?.authorized_for_students
      ? scopedWhiteboard
      : {
          authorized_for_students: false,
          allow_student_draw: false,
          background: 'blank',
          items: [],
        },
    communication_contacts: scopedUsersForSchool
      .filter((u: any) => {
        const uRole = String(u.role || '');
        return uRole !== 'superadmin' && STAFF_ROLES.includes(uRole);
      })
      .map((u: any) => {
        const linkedTeacher = scopedTeachers.find((t: any) => Number(t.user_id) === Number(u.id));
        const displayName = linkedTeacher
          ? `${linkedTeacher.first_name || ''} ${linkedTeacher.last_name || ''}`.trim()
          : String(u.privileges?.full_name || u.username || 'Staff');
        return {
          user_id: Number(u.id),
          display_name: displayName || String(u.username || 'Staff'),
          username: String(u.username || ''),
          role: String(u.role || ''),
          subtitle: linkedTeacher?.specialization || String(u.role || '').replace(/_/g, ' '),
        };
      }),
    internal_messages: scopeStudentData(st.internal_messages).filter(
      (m: any) =>
        Number(m.sender_user_id) === Number(user.id) ||
        (Array.isArray(m.recipient_user_ids) && m.recipient_user_ids.map(Number).includes(Number(user.id)))
    ),
    parent_teacher_messages:
      role === 'parent'
        ? scopeStudentData(st.parent_teacher_messages).filter(
            (m: any) =>
              myStudentIds.has(Number(m.student_id)) &&
              (!m.parent_user_id || Number(m.parent_user_id) === Number(user.id) || Number(m.sender_user_id) === Number(user.id))
          )
        : [],
    school_news: scopeStudentData(st.school_news).filter(
      (n: any) =>
        n.status === 'published' &&
        isAudienceVisibleForNonStaff(n.audience, n.target_class_id, role, myClassIds)
    ),
    discussion_groups: scopeStudentData(st.discussion_groups).filter((g: any) =>
      isAudienceVisibleForNonStaff(g.audience, g.target_class_id, role, myClassIds)
    ),
    discussion_posts: (() => {
      const visibleGroupIds = new Set(
        scopeStudentData(st.discussion_groups)
          .filter((g: any) => isAudienceVisibleForNonStaff(g.audience, g.target_class_id, role, myClassIds))
          .map((g: any) => String(g.group_id))
      );
      return scopeStudentData(st.discussion_posts).filter((p: any) => visibleGroupIds.has(String(p.group_id)));
    })(),
    polls: scopeStudentData(st.polls).filter((p: any) =>
      isAudienceVisibleForNonStaff(p.audience, p.target_class_id, role, myClassIds)
    ),
    event_reminders: scopeStudentData(st.event_reminders).filter(
      (r: any) =>
        Number(r.created_by_user_id) === Number(user.id) ||
        (r.audience !== 'personal' && isAudienceVisibleForNonStaff(r.audience, r.target_class_id, role, myClassIds))
    ),
    shared_documents: scopeStudentData(st.shared_documents).filter((d: any) =>
      isAudienceVisibleForNonStaff(d.audience, d.target_class_id, role, myClassIds)
    ),
    school_tasks: scopeStudentData(st.school_tasks).filter((t: any) => {
      if (t.assignee_scope === 'user' && Array.isArray(t.assignee_user_ids) && t.assignee_user_ids.map(Number).includes(Number(user.id))) return true;
      if (t.assignee_scope === 'role') {
        if (role === 'parent' && (t.assignee_role === 'parents' || t.assignee_role === 'parent')) return true;
        if (role === 'student' && (t.assignee_role === 'students' || t.assignee_role === 'student')) return true;
      }
      if (t.assignee_scope === 'class' && t.target_class_id && myClassIds.has(Number(t.target_class_id))) return true;
      return false;
    }),
    gallery_albums: scopeStudentData(st.gallery_albums).filter(
      (ga: any) => ga.status === 'published' && isAudienceVisibleForNonStaff(ga.audience, undefined, role, myClassIds)
    ),
    ...(role === 'parent'
      ? {
          sms_campaigns: scopeStudentData(st.sms_campaigns)
            .filter((sc: any) => {
              const scope = String(sc.audience_scope || 'everyone').toLowerCase();
              const parentPhones = new Set(
                [
                  String(user.privileges?.phone || '').trim(),
                  ...myStudents.map((ms: any) => String(ms.guardian_phone || '').trim()),
                ].filter(Boolean)
              );
              const matchedByPhone =
                Array.isArray(sc.recipient_phones) &&
                sc.recipient_phones.some((p: any) => parentPhones.has(String(p || '').trim()));
              return (
                scope === 'everyone' ||
                scope === 'parents' ||
                (scope === 'class' && sc.target_class_id && myClassIds.has(Number(sc.target_class_id))) ||
                matchedByPhone
              );
            })
            .map((sc: any) => ({
              ...sc,
              recipient_phones: [],
              recipient_labels: [],
            })),
          email_alerts: scopeStudentData(st.email_alerts)
            .filter((ea: any) => {
              const scope = String(ea.audience_scope || 'everyone').toLowerCase();
              const parentEmails = new Set(
                [
                  String(user.email || '').trim().toLowerCase(),
                  ...myStudents.map((ms: any) => String(ms.guardian_email || '').trim().toLowerCase()),
                ].filter(Boolean)
              );
              const matchedByEmail =
                Array.isArray(ea.recipient_emails) &&
                ea.recipient_emails.some((em: any) => parentEmails.has(String(em || '').trim().toLowerCase()));
              return (
                scope === 'everyone' ||
                scope === 'parents' ||
                (scope === 'class' && ea.target_class_id && myClassIds.has(Number(ea.target_class_id))) ||
                matchedByEmail
              );
            })
            .map((ea: any) => ({
              ...ea,
              recipient_emails: [],
            })),
        }
      : { sms_campaigns: [], email_alerts: [] }),
  };

  return res.json({
    success: true,
    initialized: true,
    source: 'node_server',
    effective_campus_id: userCampusId,
    updated_at: cachedEnvelope.updated_at,
    results_locked: isResultsLockedForLearners,
    data: scopedData,
  });
});

app.post('/api/node-sync/push', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff or administrator login required to save school data.' });
  }
  const payload = req.body;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return res.status(400).json({ success: false, message: 'Invalid state payload.' });
  }

  const prevState = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(prevState);
  const isCrossTenantPush = hasCrossCampusAuthority(user);
  const isLeadershipPush = LEADERSHIP_RESET_ROLES.includes(String(user.role || ''));
  const canPushFinance = isLeadershipPush || hasServerStaffPrivilege(user, 'can_manage_finance');
  const canEnrollAccounts =
    isLeadershipPush ||
    hasServerStaffPrivilege(user, 'can_add_students') ||
    hasServerStaffPrivilege(user, 'can_manage_pupils');

  const requestedPushCampus = typeof payload.active_campus_id === 'string' ? payload.active_campus_id : undefined;
  const effectiveCampusId = resolveEffectiveCampusId(user, requestedPushCampus, primaryId);

  const prevUsers = (prevState.users && prevState.users.length > 0)
    ? prevState.users
    : DEFAULT_SEED_USERS;

  const sanitizeNonSuperadminIncomingUser = (u: any) => {
    const rawRole = String(u.role || 'student').toLowerCase();
    const safeRole = rawRole === 'superadmin' ? 'admin' : rawRole;
    const privs = u.privileges && typeof u.privileges === 'object' ? { ...u.privileges, can_manage_all_schools: false } : undefined;
    return {
      ...u,
      role: safeRole,
      campus_id: effectiveCampusId === 'ALL' ? (u.campus_id || primaryId) : effectiveCampusId,
      ...(privs ? { privileges: privs } : {}),
    };
  };

  let nextUsers: any[] = prevUsers;
  if (isLeadershipPush) {
    if (isCrossTenantPush && effectiveCampusId === 'ALL') {
      nextUsers = Array.isArray(payload.users)
        ? sanitizeUsersForStorage(payload.users, prevUsers)
        : prevUsers;
    } else if (Array.isArray(payload.users)) {
      const preservedOtherUsers = prevUsers.filter((u: any) => {
        if (String(u.role || '').toLowerCase() === 'superadmin') return true;
        const owner = getRecordTenantId(u);
        return Boolean(owner && owner !== effectiveCampusId);
      });
      const existingOwnerById = new Map<number, string>();
      prevUsers.forEach((u: any) => {
        const owner = String(u.role || '').toLowerCase() === 'superadmin' ? '__SUPERADMIN__' : getRecordTenantId(u);
        if (owner) existingOwnerById.set(Number(u.id), owner);
      });
      const allowedIncomingUsers = payload.users
        .filter((u: any) => {
          if (!u || u.id === undefined) return false;
          const prevOwner = existingOwnerById.get(Number(u.id));
          if (prevOwner === '__SUPERADMIN__' && !isCrossTenantPush) return false;
          if (prevOwner && prevOwner !== '__SUPERADMIN__' && prevOwner !== effectiveCampusId) return false;
          if (!isCrossTenantPush && String(u.role || '').toLowerCase() === 'superadmin') return false;
          return true;
        })
        .map((u: any) => (isCrossTenantPush ? stampTenantOwnership(u, effectiveCampusId, false) : sanitizeNonSuperadminIncomingUser(u)));
      const sanitizedTenantUsers = sanitizeUsersForStorage(allowedIncomingUsers, prevUsers);
      const mergedMap = new Map<number, any>();
      preservedOtherUsers.forEach((u: any) => mergedMap.set(Number(u.id), u));
      sanitizedTenantUsers.forEach((u: any) => mergedMap.set(Number(u.id), u));
      nextUsers = Array.from(mergedMap.values());
    }
    // Never allow a sync push to accidentally drop the currently authenticated user
    if (!nextUsers.some((u: any) => Number(u.id) === Number(user.id))) {
      nextUsers = [user, ...nextUsers];
    }
  } else if (canEnrollAccounts && Array.isArray(payload.users)) {
    const existingIds = new Set(prevUsers.map((u: any) => Number(u.id)));
    const newEnrolledUsers = payload.users
      .filter(
        (u: any) =>
          u &&
          u.id !== undefined &&
          !existingIds.has(Number(u.id)) &&
          (String(u.role || '') === 'student' || String(u.role || '') === 'parent')
      )
      .map((u: any) => sanitizeNonSuperadminIncomingUser(u));
    if (newEnrolledUsers.length > 0) {
      nextUsers = [...prevUsers, ...sanitizeUsersForStorage(newEnrolledUsers, [])];
    }
  }

  const mergeByLogId = (serverList: any[], clientList: any[], maxItems = 500): any[] => {
    const map = new Map<string, any>();
    (Array.isArray(serverList) ? serverList : []).forEach((item) => {
      if (item?.log_id) map.set(String(item.log_id), item);
    });
    (Array.isArray(clientList) ? clientList : []).forEach((item) => {
      if (item?.log_id && !map.has(String(item.log_id))) {
        const stamped = effectiveCampusId === 'ALL' ? item : stampTenantOwnership(item, effectiveCampusId, true);
        map.set(String(item.log_id), stamped);
      }
    });
    return Array.from(map.values())
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .slice(0, maxItems);
  };

  const mergeJoinRequests = (serverList: any[], clientList: any[]): any[] => {
    const map = new Map<string, any>();
    const normalizeKey = (r: any) =>
      String(r?.request_key || r?.request_id || (r?.lesson_id && r?.user_id ? `${r.lesson_id}::${r.user_id}` : '')).trim();
    (Array.isArray(serverList) ? serverList : []).forEach((item) => {
      const k = normalizeKey(item);
      if (k) map.set(k, { ...item, request_key: k, request_id: k });
    });
    const safeClient = effectiveCampusId === 'ALL'
      ? (Array.isArray(clientList) ? clientList : [])
      : filterIncomingPayloadByTenant({
          serverRecords: serverList,
          incomingRecords: clientList,
          keyFn: (r) => normalizeKey(r),
          effectiveTenantId: effectiveCampusId,
        });
    safeClient.forEach((item) => {
      const k = normalizeKey(item);
      if (!k) return;
      const prev = map.get(k);
      if (!prev) {
        map.set(k, { ...item, request_key: k, request_id: k });
        return;
      }
      const prevReviewedAt = String(prev.reviewed_at || '');
      const incReviewedAt = String(item.reviewed_at || '');
      if (item.status === 'approved' || item.status === 'rejected') {
        if (!prevReviewedAt || incReviewedAt >= prevReviewedAt) {
          map.set(k, { ...prev, ...item, request_key: k, request_id: k });
        }
      } else if (prev.status === 'pending') {
        const prevReqAt = String(prev.requested_at || '');
        const incReqAt = String(item.requested_at || '');
        if (incReqAt >= prevReqAt) {
          map.set(k, { ...prev, ...item, request_key: k, request_id: k });
        }
      }
    });
    return Array.from(map.values());
  };

  const mergeLiveAttendance = (serverList: any[], clientList: any[]): any[] => {
    const map = new Map<string, any>();
    const normalizeKey = (a: any) =>
      String(a?.attendance_key || (a?.lesson_id && a?.student_id ? `${a.lesson_id}::${a.student_id}` : '')).trim();
    const safeClient = effectiveCampusId === 'ALL'
      ? (Array.isArray(clientList) ? clientList : [])
      : filterIncomingPayloadByTenant({
          serverRecords: serverList,
          incomingRecords: clientList,
          keyFn: (a) => normalizeKey(a),
          effectiveTenantId: effectiveCampusId,
        });
    [...(Array.isArray(serverList) ? serverList : []), ...safeClient].forEach((item) => {
      const k = normalizeKey(item);
      if (!k) return;
      const prev = map.get(k);
      if (!prev) {
        map.set(k, { ...item, attendance_key: k });
      } else {
        const prevSeen = String(prev.last_seen_at || prev.joined_at || '');
        const incSeen = String(item.last_seen_at || item.joined_at || '');
        map.set(k, incSeen >= prevSeen ? { ...prev, ...item, attendance_key: k } : prev);
      }
    });
    return Array.from(map.values());
  };

  const mergeCommunicationMessages = (serverList: any[], clientList: any[], idKey: string): any[] => {
    const map = new Map<string, any>();
    (Array.isArray(serverList) ? serverList : []).forEach((item) => {
      if (item?.[idKey]) map.set(String(item[idKey]), item);
    });
    const safeClient = effectiveCampusId === 'ALL'
      ? (Array.isArray(clientList) ? clientList : [])
      : filterIncomingPayloadByTenant({
          serverRecords: serverList,
          incomingRecords: clientList,
          keyFn: (m) => String(m?.[idKey] || ''),
          effectiveTenantId: effectiveCampusId,
        });
    safeClient.forEach((item) => {
      if (!item?.[idKey]) return;
      const k = String(item[idKey]);
      const prev = map.get(k);
      if (!prev) {
        map.set(k, item);
      } else {
        const mergedReads = Array.from(
          new Set([
            ...(Array.isArray(prev.read_by_user_ids) ? prev.read_by_user_ids.map(Number) : []),
            ...(Array.isArray(item.read_by_user_ids) ? item.read_by_user_ids.map(Number) : []),
          ])
        );
        map.set(k, { ...prev, ...item, read_by_user_ids: mergedReads });
      }
    });
    return Array.from(map.values());
  };

  const mergePollsWithServerVotes = (serverList: any[], clientList: any[]): any[] => {
    const serverById = new Map<string, any>();
    const otherTenantPolls: any[] = [];
    (Array.isArray(serverList) ? serverList : []).forEach((p) => {
      const owner = getRecordTenantId(p);
      if (effectiveCampusId !== 'ALL' && owner && owner !== effectiveCampusId) {
        otherTenantPolls.push(p);
      } else if (p?.poll_id) {
        serverById.set(String(p.poll_id), p);
      }
    });
    const safeClient = effectiveCampusId === 'ALL'
      ? (Array.isArray(clientList) ? clientList : [])
      : filterIncomingPayloadByTenant({
          serverRecords: serverList,
          incomingRecords: clientList,
          keyFn: (p) => String(p?.poll_id || ''),
          effectiveTenantId: effectiveCampusId,
        });
    const mergedTenant = safeClient.map((poll) => {
      const srv = serverById.get(String(poll?.poll_id || ''));
      if (!srv) return poll;
      const voteMap = new Map<number, any>();
      (Array.isArray(srv.votes) ? srv.votes : []).forEach((v: any) => {
        if (v?.user_id !== undefined) voteMap.set(Number(v.user_id), v);
      });
      (Array.isArray(poll.votes) ? poll.votes : []).forEach((v: any) => {
        if (v?.user_id === undefined) return;
        const uid = Number(v.user_id);
        const existing = voteMap.get(uid);
        if (!existing || String(v.voted_at || '') >= String(existing.voted_at || '')) {
          voteMap.set(uid, v);
        }
      });
      return { ...poll, votes: Array.from(voteMap.values()) };
    });
    return [...otherTenantPolls, ...mergedTenant];
  };

  const mergeTaskWithServerActivity = (serverList: any[], clientList: any[]): any[] => {
    const serverById = new Map<string, any>();
    const otherTenantTasks: any[] = [];
    (Array.isArray(serverList) ? serverList : []).forEach((t) => {
      const owner = getRecordTenantId(t);
      if (effectiveCampusId !== 'ALL' && owner && owner !== effectiveCampusId) {
        otherTenantTasks.push(t);
      } else if (t?.task_id) {
        serverById.set(String(t.task_id), t);
      }
    });
    const safeClient = effectiveCampusId === 'ALL'
      ? (Array.isArray(clientList) ? clientList : [])
      : filterIncomingPayloadByTenant({
          serverRecords: serverList,
          incomingRecords: clientList,
          keyFn: (t) => String(t?.task_id || ''),
          effectiveTenantId: effectiveCampusId,
        });
    const mergedTenant = safeClient.map((task) => {
      const srv = serverById.get(String(task?.task_id || ''));
      if (!srv) return task;
      const commentMap = new Map<string, any>();
      [...(Array.isArray(srv.comments) ? srv.comments : []), ...(Array.isArray(task.comments) ? task.comments : [])].forEach((c: any) => {
        if (c?.comment_id) commentMap.set(String(c.comment_id), c);
      });
      const mergedComments = Array.from(commentMap.values()).sort((a, b) =>
        String(a.created_at || '').localeCompare(String(b.created_at || ''))
      );
      return { ...task, comments: mergedComments };
    });
    return [...otherTenantTasks, ...mergedTenant];
  };

  // Safe tenant-isolated collection merger: prevents cross-tenant overwrite/tombstone & preserves other schools' records!
  const mergeRecordArray = (key: string, fallbackList?: any[]): any[] => {
    const serverArr = Array.isArray(prevState[key]) ? prevState[key] : [];
    const clientArrRaw = Array.isArray(payload[key]) ? payload[key] : fallbackList;
    if (!Array.isArray(clientArrRaw)) return serverArr;
    const keyFn = SYNC_COLLECTION_KEYS[key];
    if (effectiveCampusId === 'ALL') {
      return keyFn ? mergeCollectionByKey(serverArr, clientArrRaw, keyFn) : clientArrRaw;
    }
    const otherTenantRows = serverArr.filter((r: any) => {
      const owner = getRecordTenantId(r);
      return Boolean(owner && owner !== effectiveCampusId);
    });
    const sameTenantServerRows = serverArr.filter((r: any) => {
      const owner = getRecordTenantId(r);
      return !owner || owner === effectiveCampusId;
    });
    if (keyFn) {
      const safeKeyFn = (item: any) => keyFn(item) || '';
      const sanitizedIncoming = filterIncomingPayloadByTenant({
        serverRecords: serverArr,
        incomingRecords: clientArrRaw,
        keyFn: safeKeyFn,
        effectiveTenantId: effectiveCampusId,
      });
      const mergedTenant = mergeCollectionByKey(sameTenantServerRows, sanitizedIncoming, keyFn);
      return [...otherTenantRows, ...mergedTenant];
    }
    const stampedTenant = enforceCampusPayloadStamp(
      clientArrRaw.filter((r: any) => {
        const owner = getRecordTenantId(r);
        return !owner || owner === 'ALL' || owner === effectiveCampusId;
      }),
      effectiveCampusId
    );
    return [...otherTenantRows, ...stampedTenant];
  };

  const mergeGenericTenantArray = (key: string, preserveGlobalMarker = false): any[] => {
    const serverArr = Array.isArray(prevState[key]) ? prevState[key] : [];
    if (!Array.isArray(payload[key])) return serverArr;
    if (effectiveCampusId === 'ALL') return payload[key];
    const otherTenantRows = serverArr.filter((r: any) => {
      const owner = getRecordTenantId(r);
      return Boolean(owner && owner !== effectiveCampusId && (!preserveGlobalMarker || owner !== 'ALL'));
    });
    const stampedTenant = payload[key]
      .filter((r: any) => {
        const owner = getRecordTenantId(r);
        return !owner || owner === 'ALL' || owner === effectiveCampusId;
      })
      .map((r: any) => {
        if (preserveGlobalMarker && (r?.is_national || getRecordTenantId(r) === 'ALL')) {
          return { ...r, campus_id: 'ALL' };
        }
        return stampTenantOwnership(r, effectiveCampusId, true);
      });
    return [...otherTenantRows, ...stampedTenant];
  };

  const previousDeletedClasses: any[] = Array.isArray(prevState.deleted_classes)
    ? prevState.deleted_classes
    : [];
  const incomingDeletedClasses: any[] | null = Array.isArray(payload.deleted_classes)
    ? payload.deleted_classes
    : null;

  let mergedDeletedClasses: any[] =
    isLeadershipPush && incomingDeletedClasses !== null
      ? mergeGenericTenantArray('deleted_classes')
      : [...previousDeletedClasses];

  const mergedStudentsRaw: any[] = Array.isArray(payload.students)
    ? payload.students.map((s: any) => ({ ...s }))
    : Array.isArray(prevState.students)
    ? prevState.students.map((s: any) => ({ ...s }))
    : [];

  // Auto-archive any class within THIS tenant that vanished in payload.classes without an explicit archive record
  if (Array.isArray(payload.classes) && Array.isArray(prevState.classes)) {
    const scopedOldClasses = effectiveCampusId === 'ALL'
      ? prevState.classes
      : prevState.classes.filter((c: any) => {
          const cidOwner = getRecordTenantId(c);
          return (!cidOwner && !isMultiTenantState(prevState)) || cidOwner === effectiveCampusId;
        });
    const incomingClassIds = new Set(payload.classes.map((c: any) => Number(c?.class_id)));
    const archivedClassIds = new Set(mergedDeletedClasses.map((a: any) => Number(a?.class_id)));
    const prevStudents: any[] = Array.isArray(prevState.students) ? prevState.students : [];
    const prevAssigns: any[] = Array.isArray(prevState.subject_assignments) ? prevState.subject_assignments : [];
    const prevBatches: any[] = Array.isArray(prevState.batches) ? prevState.batches : [];

    for (const oldCls of scopedOldClasses) {
      const oldCid = Number(oldCls?.class_id);
      if (!Number.isFinite(oldCid) || oldCid <= 0) continue;
      if (incomingClassIds.has(oldCid) || archivedClassIds.has(oldCid)) continue;

      const formerStudents = prevStudents.filter((s: any) => Number(s?.class_id) === oldCid);
      const formerAssigns = prevAssigns.filter((sa: any) => Number(sa?.class_id) === oldCid);
      const formerBatchNames = prevBatches
        .filter((b: any) => Array.isArray(b?.class_ids) && b.class_ids.map(Number).includes(oldCid))
        .map((b: any) => String(b.batch_name || ''))
        .filter(Boolean);

      mergedDeletedClasses.unshift({
        archive_id: `delcls_srv_${oldCid}_${Date.now()}`,
        class_id: oldCid,
        class_name: oldCls.class_name,
        section: oldCls.section || 'A',
        room_number: oldCls.room_number,
        capacity: oldCls.capacity || 35,
        batch_name: oldCls.batch_name,
        academic_year: oldCls.academic_year,
        shift: oldCls.shift,
        section_division: oldCls.section_division,
        class_teacher_id: oldCls.class_teacher_id,
        class_teacher_name: oldCls.class_teacher_name,
        campus_id: oldCls.campus_id || (effectiveCampusId === 'ALL' ? primaryId : effectiveCampusId),
        curriculum_system: oldCls.curriculum_system,
        status: oldCls.status || 'active',
        description: oldCls.description,
        deleted_at: new Date().toISOString(),
        former_student_ids: formerStudents.map((s: any) => Number(s.student_id)),
        former_students_preview: formerStudents.map((s: any) => ({
          student_id: Number(s.student_id),
          first_name: s.first_name,
          last_name: s.last_name,
          admission_no: s.admission_no,
        })),
        former_subject_assignments: formerAssigns,
        former_batch_names: formerBatchNames,
      });
      archivedClassIds.add(oldCid);

      const formerSidSet = new Set(formerStudents.map((s: any) => Number(s.student_id)));
      mergedStudentsRaw.forEach((stItem: any) => {
        if (formerSidSet.has(Number(stItem?.student_id)) && (stItem.class_id === null || stItem.class_id === undefined) && !stItem.last_class_name) {
          stItem.last_class_id = oldCid;
          stItem.last_class_name = oldCls.class_name;
          stItem.last_section = oldCls.section || 'A';
        }
      });
    }
  }

  // Merge campuses safely (only Superadmin can add/delete schools; school admin can update their own school profile/settings)
  const serverCampuses: any[] = Array.isArray(prevState.campuses) ? [...prevState.campuses] : [];
  let nextCampuses: any[] = serverCampuses;
  if (isLeadershipPush && Array.isArray(payload.campuses)) {
    if (isCrossTenantPush && effectiveCampusId === 'ALL') {
      nextCampuses = payload.campuses;
    } else if (effectiveCampusId !== 'ALL') {
      const incomingOwn = payload.campuses.find((c: any) => String(c.campus_id) === effectiveCampusId);
      if (incomingOwn) {
        nextCampuses = serverCampuses.map((c: any) =>
          String(c.campus_id) === effectiveCampusId
            ? {
                ...c,
                ...incomingOwn,
                campus_id: c.campus_id,
                subscription_plan: isCrossTenantPush ? (incomingOwn.subscription_plan ?? c.subscription_plan) : c.subscription_plan,
                owner_user_id: isCrossTenantPush ? (incomingOwn.owner_user_id ?? c.owner_user_id) : c.owner_user_id,
              }
            : c
        );
      }
    }
  }

  // Persist per-school settings onto the target SchoolCampus entry so tenants stay isolated
  const isTargetingSecondaryTenant = effectiveCampusId !== 'ALL' && effectiveCampusId !== primaryId;
  if (effectiveCampusId !== 'ALL' && isLeadershipPush) {
    const cIdx = nextCampuses.findIndex((c: any) => String(c.campus_id) === effectiveCampusId);
    if (cIdx !== -1) {
      const cPrev = nextCampuses[cIdx];
      const incSi = payload.system_info && typeof payload.system_info === 'object' ? payload.system_info : null;
      const prevEffectiveLogo =
        cPrev.logo_url !== undefined
          ? cPrev.logo_url
          : String(cPrev.campus_id) === primaryId
          ? (prevState.system_info?.logo_url ?? '')
          : '';
      const prevEffectiveLogoRemoved =
        cPrev.logo_removed !== undefined
          ? Boolean(cPrev.logo_removed)
          : String(cPrev.campus_id) === primaryId
          ? Boolean(prevState.system_info?.logo_removed)
          : false;
      nextCampuses[cIdx] = {
        ...cPrev,
        ...(incSi
          ? {
              name: incSi.school_name ?? cPrev.name,
              motto: incSi.motto ?? cPrev.motto,
              address: incSi.address ?? cPrev.address,
              phone: incSi.phone ?? cPrev.phone,
              email: incSi.email ?? cPrev.email,
              website: incSi.website ?? cPrev.website,
              center_no: incSi.center_no ?? cPrev.center_no,
              principal_name: incSi.principal_name ?? cPrev.principal_name,
              principal_title: incSi.principal_title ?? cPrev.principal_title,
              exam_officer_name: incSi.exam_officer_name ?? cPrev.exam_officer_name,
              logo_url: isCrossTenantPush
                ? incSi.logo_removed === true
                  ? ''
                  : (incSi.logo_url ?? prevEffectiveLogo)
                : incSi.logo_url !== undefined && !String(incSi.logo_url).trim() && prevEffectiveLogo
                ? prevEffectiveLogo
                : prevEffectiveLogoRemoved && !incSi.logo_url
                ? ''
                : (incSi.logo_url ?? prevEffectiveLogo),
              logo_removed: isCrossTenantPush
                ? incSi.logo_removed !== undefined
                  ? Boolean(incSi.logo_removed)
                  : incSi.logo_url && String(incSi.logo_url).trim()
                  ? false
                  : prevEffectiveLogoRemoved
                : prevEffectiveLogoRemoved,
              academic_year: incSi.academic_year ?? cPrev.academic_year,
              current_term: incSi.current_term ?? cPrev.current_term,
              next_term_begins: incSi.next_term_begins ?? cPrev.next_term_begins,
              currency_symbol: incSi.currency_symbol ?? cPrev.currency_symbol,
              currency_code: incSi.currency_code ?? cPrev.currency_code,
              ...(incSi.facilities
                ? {
                    has_transport_service: incSi.facilities.has_transport,
                    has_meal_card_service: incSi.facilities.has_meals,
                    has_boarding_service: incSi.facilities.has_boarding,
                  }
                : {}),
              ...(incSi.report_font_scale !== undefined ? { report_font_scale: incSi.report_font_scale } : {}),
              ...(incSi.report_layout_config ? { report_layout_config: incSi.report_layout_config } : {}),
              ...(incSi.class_report_layouts ? { class_report_layouts: incSi.class_report_layouts } : {}),
              ...(incSi.marks_calculation_criteria ? { marks_calculation_criteria: incSi.marks_calculation_criteria } : {}),
              ...(incSi.class_marks_calculation_criteria ? { class_marks_calculation_criteria: incSi.class_marks_calculation_criteria } : {}),
              ...(incSi.grading_policies ? { grading_policies: incSi.grading_policies } : {}),
              ...(incSi.term_assessment_columns ? { term_assessment_columns: incSi.term_assessment_columns } : {}),
              ...(incSi.term_report_columns ? { term_report_columns: incSi.term_report_columns } : {}),
              ...(incSi.class_term_report_columns ? { class_term_report_columns: incSi.class_term_report_columns } : {}),
              ...(incSi.term_secondary_columns ? { term_secondary_columns: incSi.term_secondary_columns } : {}),
              ...(incSi.class_term_secondary_columns ? { class_term_secondary_columns: incSi.class_term_secondary_columns } : {}),
              ...(incSi.term_report_rows_config ? { term_report_rows_config: incSi.term_report_rows_config } : {}),
              ...(incSi.class_term_report_rows_config ? { class_term_report_rows_config: incSi.class_term_report_rows_config } : {}),
              ...(incSi.timetable_slots ? { timetable_slots: incSi.timetable_slots } : {}),
              ...(incSi.class_timetable_slots ? { class_timetable_slots: incSi.class_timetable_slots } : {}),
            }
          : {}),
        ...(Array.isArray(payload.grading_scales) ? { grading_scales: payload.grading_scales } : {}),
        ...(Array.isArray(payload.assessment_columns) ? { assessment_columns: payload.assessment_columns } : {}),
        ...(typeof payload.assessment_columns_customized === 'boolean' ? { assessment_columns_customized: payload.assessment_columns_customized } : {}),
        ...(payload.result_lock ? { result_lock: payload.result_lock } : {}),
        ...(canPushFinance && payload.finance_settings ? { finance_settings: payload.finance_settings } : {}),
        ...(payload.shared_whiteboard ? { shared_whiteboard: payload.shared_whiteboard } : {}),
        ...(payload.auto_sms_rules ? { auto_sms_rules: payload.auto_sms_rules } : {}),
      };
    }
  } else if (effectiveCampusId !== 'ALL' && canPushFinance && payload.finance_settings) {
    const cIdx = nextCampuses.findIndex((c: any) => String(c.campus_id) === effectiveCampusId);
    if (cIdx !== -1) {
      nextCampuses[cIdx] = { ...nextCampuses[cIdx], finance_settings: payload.finance_settings };
    }
  }

  const mergedStudentsList = mergeRecordArray('students', mergedStudentsRaw);
  const mergedStudentRemarks = (() => {
    const prevRemarks =
      prevState.student_remarks && typeof prevState.student_remarks === 'object' ? prevState.student_remarks : {};
    const incRemarks =
      payload.student_remarks && typeof payload.student_remarks === 'object' ? payload.student_remarks : null;
    if (!incRemarks) return prevRemarks;
    if (effectiveCampusId === 'ALL') {
      return { ...prevRemarks, ...incRemarks };
    }
    const tenantStudentIds = new Set(
      mergedStudentsList
        .filter((s: any) => {
          const owner = getRecordTenantId(s);
          return !owner ? !isMultiTenantState(prevState) : owner === effectiveCampusId;
        })
        .map((s: any) => Number(s.student_id))
    );
    const out: Record<string, any> = { ...prevRemarks };
    Object.entries(incRemarks).forEach(([k, v]) => {
      const m = String(k).match(/^remarks_(\d+)_/);
      if (m && tenantStudentIds.has(Number(m[1]))) {
        out[k] = v;
      }
    });
    return out;
  })();

  const mergedState = {
    ...prevState,
    // Keep server-level superadmin defaults intact when pushing for a non-primary tenant
    ...(isLeadershipPush && !isTargetingSecondaryTenant
      ? {
          system_info: payload.system_info
            ? {
                ...payload.system_info,
                logo_url: isCrossTenantPush
                  ? payload.system_info.logo_removed === true
                    ? ''
                    : (payload.system_info.logo_url ?? prevState.system_info?.logo_url ?? '')
                  : payload.system_info.logo_url !== undefined &&
                    !String(payload.system_info.logo_url).trim() &&
                    prevState.system_info?.logo_url
                  ? prevState.system_info.logo_url
                  : (payload.system_info.logo_url ?? prevState.system_info?.logo_url ?? ''),
                logo_removed: isCrossTenantPush
                  ? payload.system_info.logo_removed !== undefined
                    ? Boolean(payload.system_info.logo_removed)
                    : payload.system_info.logo_url && String(payload.system_info.logo_url).trim()
                    ? false
                    : Boolean(prevState.system_info?.logo_removed)
                  : Boolean(prevState.system_info?.logo_removed),
              }
            : prevState.system_info,
          grading_scales: Array.isArray(payload.grading_scales) ? payload.grading_scales : prevState.grading_scales,
          assessment_columns: Array.isArray(payload.assessment_columns) ? payload.assessment_columns : prevState.assessment_columns,
          assessment_columns_customized:
            typeof payload.assessment_columns_customized === 'boolean'
              ? payload.assessment_columns_customized
              : prevState.assessment_columns_customized,
          result_lock: payload.result_lock ?? prevState.result_lock,
          shared_whiteboard: payload.shared_whiteboard ?? prevState.shared_whiteboard,
          auto_sms_rules: payload.auto_sms_rules ?? prevState.auto_sms_rules,
        }
      : {
          system_info: prevState.system_info,
          grading_scales: prevState.grading_scales,
          assessment_columns: prevState.assessment_columns,
          assessment_columns_customized: prevState.assessment_columns_customized,
          result_lock: prevState.result_lock,
          shared_whiteboard: prevState.shared_whiteboard,
          auto_sms_rules: prevState.auto_sms_rules,
        }),
    ...(isCrossTenantPush && payload.role_permissions
      ? { role_permissions: payload.role_permissions }
      : { role_permissions: prevState.role_permissions || {} }),
    campuses: nextCampuses,
    active_campus_id: prevState.active_campus_id || 'all',
    campuses_migrated_single: Boolean(prevState.campuses_migrated_single || payload.campuses_migrated_single),
    rbac_strict_academics_v2: Boolean(prevState.rbac_strict_academics_v2 || payload.rbac_strict_academics_v2),
    users: nextUsers,
    students: mergedStudentsList,
    student_remarks: mergedStudentRemarks,
    classes: mergeRecordArray('classes'),
    teachers: mergeRecordArray('teachers'),
    subject_assignments: mergeRecordArray('subject_assignments'),
    attendance: mergeRecordArray('attendance'),
    marks: mergeRecordArray('marks'),
    subject_scores: mergeRecordArray('subject_scores'),
    exams: mergeRecordArray('exams'),
    exam_marks: mergeRecordArray('exam_marks'),
    timetable: mergeRecordArray('timetable'),
    learning_materials: mergeRecordArray('learning_materials'),
    homework_submissions: mergeRecordArray('homework_submissions'),
    online_exams: mergeRecordArray('online_exams'),
    online_exam_submissions: mergeRecordArray('online_exam_submissions'),
    notices: mergeRecordArray('notices'),
    discipline_records: mergeRecordArray('discipline_records'),
    library_loans: mergeRecordArray('library_loans'),
    meal_cards: mergeRecordArray('meal_cards'),
    hostel_allocations: mergeRecordArray('hostel_allocations'),
    ptm_slots: mergeRecordArray('ptm_slots'),
    lesson_recordings: mergeRecordArray('lesson_recordings'),
    clinic_medications: mergeRecordArray('clinic_medications'),
    clinic_visits: mergeRecordArray('clinic_visits'),
    pos_sales: mergeRecordArray('pos_sales'),
    procurement_suppliers: mergeRecordArray('procurement_suppliers'),
    purchase_orders: mergeRecordArray('purchase_orders'),
    visitor_logs: mergeRecordArray('visitor_logs'),
    guardian_pickup_logs: mergeRecordArray('guardian_pickup_logs'),
    hardware_attendance_events: mergeRecordArray('hardware_attendance_events'),
    transport_gps_pings: mergeRecordArray('transport_gps_pings'),
    whatsapp_campaigns: mergeRecordArray('whatsapp_campaigns'),
    auto_alert_logs: mergeRecordArray('auto_alert_logs'),
    deleted_classes: mergedDeletedClasses.slice(0, 100),
    batches: mergeGenericTenantArray('batches'),
    student_electives: mergeGenericTenantArray('student_electives'),
    subjects: mergeGenericTenantArray('subjects', true),
    academic_pathways: mergeGenericTenantArray('academic_pathways', true),
    subject_combinations: mergeGenericTenantArray('subject_combinations', true),
    school_sections: mergeGenericTenantArray('school_sections', true),
    graduation_records: mergeGenericTenantArray('graduation_records'),
    grading_policies: mergeGenericTenantArray('grading_policies'),
    vehicles: mergeGenericTenantArray('vehicles'),
    routes: mergeGenericTenantArray('routes'),
    transport_assignments: mergeGenericTenantArray('transport_assignments'),
    hostel_blocks: mergeGenericTenantArray('hostel_blocks'),
    hostel_rooms: mergeGenericTenantArray('hostel_rooms'),
    exeat_permits: mergeGenericTenantArray('exeat_permits'),
    meal_logs: mergeGenericTenantArray('meal_logs'),
    weekly_meal_marking: mergeGenericTenantArray('weekly_meal_marking'),
    calendar_events: mergeGenericTenantArray('calendar_events', true),
    syllabus_topics: mergeGenericTenantArray('syllabus_topics'),
    student_topic_progress: mergeGenericTenantArray('student_topic_progress'),
    grade_resource_attachments: mergeGenericTenantArray('grade_resource_attachments'),
    live_lessons: mergeGenericTenantArray('live_lessons'),
    jolly_phonics_plans: mergeGenericTenantArray('jolly_phonics_plans'),
    gallery_albums: mergeGenericTenantArray('gallery_albums'),
    sms_campaigns: mergeGenericTenantArray('sms_campaigns'),
    email_alerts: mergeGenericTenantArray('email_alerts'),
    school_news: mergeGenericTenantArray('school_news'),
    discussion_groups: mergeGenericTenantArray('discussion_groups'),
    discussion_posts: mergeGenericTenantArray('discussion_posts'),
    event_reminders: mergeGenericTenantArray('event_reminders'),
    shared_documents: mergeGenericTenantArray('shared_documents'),
    ussd_session_logs: mergeGenericTenantArray('ussd_session_logs'),
    login_audit_logs: mergeByLogId(prevState.login_audit_logs || [], payload.login_audit_logs || []),
    result_download_logs: mergeByLogId(prevState.result_download_logs || [], payload.result_download_logs || []),
    live_lesson_join_requests: mergeJoinRequests(
      prevState.live_lesson_join_requests || [],
      payload.live_lesson_join_requests || []
    ),
    live_lesson_attendance: mergeLiveAttendance(
      prevState.live_lesson_attendance || [],
      payload.live_lesson_attendance || []
    ),
    internal_messages: Array.isArray(payload.internal_messages)
      ? mergeCommunicationMessages(prevState.internal_messages || [], payload.internal_messages, 'message_id')
      : prevState.internal_messages || [],
    parent_teacher_messages: Array.isArray(payload.parent_teacher_messages)
      ? mergeCommunicationMessages(prevState.parent_teacher_messages || [], payload.parent_teacher_messages, 'message_id')
      : prevState.parent_teacher_messages || [],
    polls: Array.isArray(payload.polls)
      ? mergePollsWithServerVotes(prevState.polls || [], payload.polls)
      : prevState.polls || [],
    school_tasks: Array.isArray(payload.school_tasks)
      ? mergeTaskWithServerActivity(prevState.school_tasks || [], payload.school_tasks)
      : prevState.school_tasks || [],
    ...(!isLeadershipPush
      ? {
          password_reset_requests: prevState.password_reset_requests || [],
          password_reset_tokens: prevState.password_reset_tokens || {},
          academic_years: prevState.academic_years || [],
          student_admissions: prevState.student_admissions || [],
          hr_departments: prevState.hr_departments || [],
          hr_employees: prevState.hr_employees || [],
          hr_attendance: prevState.hr_attendance || [],
          hr_leave_requests: prevState.hr_leave_requests || [],
          staff_payroll_profiles: prevState.staff_payroll_profiles || [],
          payslips: prevState.payslips || [],
          fee_refunds: prevState.fee_refunds || [],
          inventory_items: prevState.inventory_items || [],
          placement_records: prevState.placement_records || [],
          library_books: prevState.library_books || [],
        }
      : {
          password_reset_requests: mergeGenericTenantArray('password_reset_requests'),
          academic_years: mergeGenericTenantArray('academic_years'),
          student_admissions: mergeRecordArray('student_admissions'),
          hr_departments: mergeGenericTenantArray('hr_departments'),
          hr_employees: mergeGenericTenantArray('hr_employees'),
          hr_attendance: mergeGenericTenantArray('hr_attendance'),
          hr_leave_requests: mergeGenericTenantArray('hr_leave_requests'),
          staff_payroll_profiles: mergeGenericTenantArray('staff_payroll_profiles'),
          payslips: mergeGenericTenantArray('payslips'),
          fee_refunds: mergeGenericTenantArray('fee_refunds'),
          inventory_items: mergeGenericTenantArray('inventory_items'),
          placement_records: mergeGenericTenantArray('placement_records'),
          library_books: mergeRecordArray('library_books'),
        }),
    ...(!canPushFinance
      ? {
          fees: prevState.fees || [],
          fee_structures: prevState.fee_structures || [],
          fee_transactions: prevState.fee_transactions || [],
          fee_adjustments: prevState.fee_adjustments || [],
          fee_installment_plans: prevState.fee_installment_plans || [],
          bank_reconciliation_lines: prevState.bank_reconciliation_lines || [],
          fee_reminders: prevState.fee_reminders || [],
          finance_settings: prevState.finance_settings,
          quickbooks_sync_logs: prevState.quickbooks_sync_logs || [],
          school_expenses: prevState.school_expenses || [],
          mobile_money_verifications: prevState.mobile_money_verifications || [],
          term_rollover_logs: prevState.term_rollover_logs || [],
          zra_fiscal_invoices: prevState.zra_fiscal_invoices || [],
        }
      : {
          fees: mergeRecordArray('fees'),
          fee_structures: mergeGenericTenantArray('fee_structures'),
          fee_transactions: mergeRecordArray('fee_transactions'),
          fee_adjustments: mergeRecordArray('fee_adjustments'),
          fee_installment_plans: mergeRecordArray('fee_installment_plans'),
          fee_reminders: mergeGenericTenantArray('fee_reminders'),
          bank_reconciliation_lines: mergeRecordArray('bank_reconciliation_lines'),
          finance_settings: !isTargetingSecondaryTenant
            ? (payload.finance_settings ?? prevState.finance_settings)
            : prevState.finance_settings,
          quickbooks_sync_logs: mergeGenericTenantArray('quickbooks_sync_logs'),
          school_expenses: mergeGenericTenantArray('school_expenses'),
          mobile_money_verifications: mergeRecordArray('mobile_money_verifications'),
          term_rollover_logs: mergeGenericTenantArray('term_rollover_logs'),
          zra_fiscal_invoices: mergeRecordArray('zra_fiscal_invoices'),
        }),
  };

  writePersistedEnvelope({
    initialized: true,
    updated_at: new Date().toISOString(),
    state: mergedState,
  });

  if (typeof onLiveStateSynced === 'function') {
    onLiveStateSynced();
  }
  broadcastSchoolEvent('state_updated', {
    updated_at: cachedEnvelope.updated_at,
    ...(effectiveCampusId !== 'ALL' ? { campus_id: effectiveCampusId } : {}),
  });

  return res.json({
    success: true,
    message: 'School data saved on server and ready across all devices.',
    updated_at: cachedEnvelope.updated_at,
  });
});

app.get('/api/node-classes/recoverable', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({
      success: false,
      message: 'Staff or administrator login required to scan deleted classes in the database.',
    });
  }

  const st: Record<string, any> = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const requestedCampus = typeof req.query.campus_id === 'string' ? req.query.campus_id.trim() : '';
  const effectiveCampusId = resolveEffectiveCampusId(user, requestedCampus, primaryId);
  const scopeRec = (arr: any, allowGlobalMarker = false) =>
    filterRecordsStrictlyByTenant(Array.isArray(arr) ? arr : [], effectiveCampusId, {
      allowUnassigned,
      allowGlobalMarker,
    });

  const activeClasses: any[] = scopeRec(st.classes);
  const activeClassIdSet = new Set(activeClasses.map((c: any) => Number(c?.class_id)));
  const activeClassNameSet = new Set(
    activeClasses.map((c: any) => `${String(c?.class_name || '').trim().toLowerCase()}::${String(c?.section || '').trim().toLowerCase()}`)
  );
  const activePlainNameSet = new Set(activeClasses.map((c: any) => String(c?.class_name || '').trim().toLowerCase()));
  const rawStudents: any[] = scopeRec(st.students);
  const studentById = new Map<number, any>();
  rawStudents.forEach((s) => studentById.set(Number(s?.student_id), s));

  const isUnassigned = (s: any) => s?.class_id === null || s?.class_id === undefined || !activeClassIdSet.has(Number(s?.class_id));
  const currentLabel = (s: any) => {
    if (s?.class_id !== null && s?.class_id !== undefined && activeClassIdSet.has(Number(s.class_id))) {
      const cls = activeClasses.find((c: any) => Number(c.class_id) === Number(s.class_id));
      return cls ? `${cls.class_name} (${cls.section || 'A'})` : `Class #${s.class_id}`;
    }
    return 'Unassigned';
  };

  const rawArchives: any[] = scopeRec(st.deleted_classes);
  const archivedClassIds = new Set<number>();
  const archives = rawArchives.map((arch: any) => {
    archivedClassIds.add(Number(arch.class_id));
    const matchedIdSet = new Set<number>((arch.former_student_ids || []).map(Number));
    rawStudents.forEach((s: any) => {
      if (s?.last_class_id && Number(s.last_class_id) === Number(arch.class_id)) {
        matchedIdSet.add(Number(s.student_id));
      }
    });
    const matchedStudents = Array.from(matchedIdSet)
      .map((sid) => {
        const stu = studentById.get(sid);
        if (stu) {
          return {
            student_id: Number(stu.student_id),
            first_name: stu.first_name,
            last_name: stu.last_name,
            admission_no: stu.admission_no,
            currently_unassigned: isUnassigned(stu),
            current_class_label: currentLabel(stu),
          };
        }
        const prev = (arch.former_students_preview || []).find((p: any) => Number(p.student_id) === sid);
        return prev
          ? {
              student_id: Number(prev.student_id),
              first_name: prev.first_name,
              last_name: prev.last_name,
              admission_no: prev.admission_no,
              currently_unassigned: false,
              current_class_label: 'Removed Student Record',
            }
          : null;
      })
      .filter(Boolean);

    return {
      key: `arch:${arch.archive_id}`,
      source: 'archive',
      archive_id: arch.archive_id,
      class_id: arch.class_id,
      class_name: arch.class_name,
      section: arch.section || 'A',
      room_number: arch.room_number,
      capacity: arch.capacity || Math.max(35, matchedStudents.length),
      batch_name: arch.batch_name,
      academic_year: arch.academic_year,
      shift: arch.shift,
      section_division: arch.section_division,
      class_teacher_id: arch.class_teacher_id,
      class_teacher_name: arch.class_teacher_name,
      campus_id: arch.campus_id,
      description: arch.description,
      deleted_at: arch.deleted_at,
      evidence_sources: ['Server Saved Class Archive'],
      matched_student_ids: matchedStudents.map((m: any) => m.student_id),
      matched_students: matchedStudents,
      former_subject_assignments: arch.former_subject_assignments || [],
    };
  });

  const buckets = new Map<
    string,
    { key: string; class_id: number | null; class_name: string; section: string; evidence: Set<string>; studentIds: Set<number>; academic_year?: string }
  >();
  const getOrCreateBucket = (rawCid: any, rawName: any, rawSec?: any) => {
    const cid = rawCid !== null && rawCid !== undefined && Number.isFinite(Number(rawCid)) && Number(rawCid) > 0 ? Number(rawCid) : null;
    const cleanName = String(rawName || '').trim();
    const isBad = !cleanName || /^unassigned$/i.test(cleanName) || /^all$/i.test(cleanName);
    if (cid !== null && (activeClassIdSet.has(cid) || archivedClassIds.has(cid))) return null;
    if (cid === null && isBad) return null;
    const cleanSec = String(rawSec || '').trim();
    if (cid === null && !isBad) {
      const lower = cleanName.toLowerCase();
      if (cleanSec && activeClassNameSet.has(`${lower}::${cleanSec.toLowerCase()}`)) return null;
      if (!cleanSec && activePlainNameSet.has(lower)) return null;
    }
    const key = cid !== null ? `id:${cid}` : `name:${cleanName.toLowerCase()}::${cleanSec.toLowerCase()}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        key,
        class_id: cid,
        class_name: !isBad ? cleanName : `Recovered Class #${cid}`,
        section: cleanSec || 'A',
        evidence: new Set<string>(),
        studentIds: new Set<number>(),
      };
      buckets.set(key, b);
    } else {
      if (/^Recovered Class #/i.test(b.class_name) && !isBad) b.class_name = cleanName;
      if ((b.section === 'A' || !b.section) && cleanSec) b.section = cleanSec;
    }
    return b;
  };

  const perStudentClues = new Map<number, { clues: Set<string>; suggestedName?: string; suggestedSec?: string }>();
  const addStudentClue = (sid: number, clue: string, clsName?: string, sec?: string) => {
    let entry = perStudentClues.get(sid);
    if (!entry) {
      entry = { clues: new Set<string>() };
      perStudentClues.set(sid, entry);
    }
    entry.clues.add(clue);
    if (clsName && !/^unassigned$/i.test(clsName) && !entry.suggestedName) {
      entry.suggestedName = clsName;
      entry.suggestedSec = sec;
    }
  };

  rawStudents.forEach((s: any) => {
    const orphanedCid =
      s?.class_id !== null && s?.class_id !== undefined && !activeClassIdSet.has(Number(s.class_id))
        ? Number(s.class_id)
        : s?.last_class_id || null;
    const storedName = s?.last_class_name || (s?.class_name && !/^unassigned$/i.test(s.class_name) ? s.class_name : undefined);
    const storedSec = s?.last_section || s?.section;
    if (orphanedCid || storedName) {
      const b = getOrCreateBucket(orphanedCid, storedName, storedSec);
      if (b) {
        b.evidence.add('Database Pupil Record');
        b.studentIds.add(Number(s.student_id));
      }
      if (storedName) {
        addStudentClue(Number(s.student_id), `Pupil record (${storedName}${storedSec ? ` ${storedSec}` : ''})`, storedName, storedSec);
      }
    }
  });

  const scopedExams = scopeRec(st.exams);
  const scopedExamMarks = scopeRec(st.exam_marks);
  scopedExams.forEach((ex: any) => {
    const marks = scopedExamMarks.filter((em: any) => Number(em.exam_id) === Number(ex.exam_id));
    const b = getOrCreateBucket(ex.class_id, ex.class_name);
    if (b) {
      b.evidence.add(marks.length > 0 ? `Exam "${ex.title}" (${marks.length} marks)` : `Exam "${ex.title}"`);
      if (ex.academic_year) b.academic_year = ex.academic_year;
      marks.forEach((em: any) => {
        b.studentIds.add(Number(em.student_id));
        addStudentClue(Number(em.student_id), `Exam "${ex.title}" (${ex.class_name || `Class #${ex.class_id}`})`, ex.class_name);
      });
    }
  });

  const scopedOnlineExamSubs = scopeRec(st.online_exam_submissions);
  scopeRec(st.online_exams).forEach((oe: any) => {
    const subs = scopedOnlineExamSubs.filter((sub: any) => sub.exam_id === oe.exam_id);
    const b = getOrCreateBucket(oe.class_id, oe.class_name);
    if (b) {
      b.evidence.add(`Online Exam "${oe.title}"`);
      subs.forEach((sub: any) => {
        b.studentIds.add(Number(sub.student_id));
        addStudentClue(Number(sub.student_id), `CBT "${oe.title}" (${oe.class_name || `Class #${oe.class_id}`})`, oe.class_name);
      });
    }
  });

  const scopedHomeworkSubs = scopeRec(st.homework_submissions);
  scopeRec(st.learning_materials).forEach((lm: any) => {
    const subs = scopedHomeworkSubs.filter((sub: any) => sub.material_id === lm.material_id);
    const b = getOrCreateBucket(lm.class_id, lm.class_name);
    if (b) {
      b.evidence.add(`Study Material "${lm.title}"`);
      subs.forEach((sub: any) => {
        b.studentIds.add(Number(sub.student_id));
        addStudentClue(Number(sub.student_id), `Homework (${lm.class_name || `Class #${lm.class_id}`})`, lm.class_name);
      });
    }
  });

  scopeRec(st.fees).forEach((f: any) => {
    const b = getOrCreateBucket(undefined, f.class_name, f.section);
    if (b) {
      b.evidence.add('Fee Invoices');
      b.studentIds.add(Number(f.student_id));
    }
    if (f.class_name && !/^unassigned$/i.test(f.class_name)) {
      addStudentClue(Number(f.student_id), `Fee invoice (${f.class_name}${f.section ? ` ${f.section}` : ''})`, f.class_name, f.section);
    }
  });

  scopeRec(st.fee_transactions).forEach((ft: any) => {
    const b = getOrCreateBucket(undefined, ft.class_name);
    if (b) {
      b.evidence.add('Fee Receipts');
      b.studentIds.add(Number(ft.student_id));
    }
    if (ft.class_name && !/^unassigned$/i.test(ft.class_name)) {
      addStudentClue(Number(ft.student_id), `Payment receipt (${ft.class_name})`, ft.class_name);
    }
  });

  scopeRec(st.subject_assignments).forEach((sa: any) => {
    const b = getOrCreateBucket(sa.class_id, sa.class_name, sa.section);
    if (b) b.evidence.add(`Subject Allocation (${sa.subject_name})`);
  });

  scopeRec(st.jolly_phonics_plans).forEach((jp: any) => {
    const b = getOrCreateBucket(jp.class_id, undefined);
    if (b) {
      b.evidence.add('Phonics Progress Plan');
      b.studentIds.add(Number(jp.student_id));
    }
  });

  scopeRec(st.timetable).forEach((tt: any) => {
    const b = getOrCreateBucket(tt.class_id, undefined);
    if (b) b.evidence.add(`Timetable (${tt.subject})`);
  });

  scopeRec(st.notices).forEach((n: any) => {
    if (n.target_class_id || n.target_class_name) {
      const b = getOrCreateBucket(n.target_class_id, n.target_class_name);
      if (b) b.evidence.add('School Notices');
    }
  });

  scopeRec(st.live_lessons).forEach((ll: any) => {
    const b = getOrCreateBucket(ll.class_id, ll.class_name);
    if (b) b.evidence.add(`Live Lesson "${ll.title}"`);
  });

  scopeRec(st.syllabus_topics).forEach((stItem: any) => {
    const b = getOrCreateBucket(stItem.class_id, stItem.class_name);
    if (b) b.evidence.add(`Syllabus "${stItem.title}"`);
  });

  scopeRec(st.grade_resource_attachments).forEach((att: any) => {
    if (att.class_id !== 'all') {
      const b = getOrCreateBucket(att.class_id, att.class_name);
      if (b) b.evidence.add('Curriculum Attachments');
    }
  });

  scopeRec(st.fee_structures).forEach((fs: any) => {
    if (fs.class_id !== 'all') {
      const b = getOrCreateBucket(Number(fs.class_id), fs.class_name);
      if (b) b.evidence.add(`Fee Structure "${fs.name}"`);
    }
  });

  scopeRec(st.student_admissions).forEach((adm: any) => {
    const b = getOrCreateBucket(adm.applying_class_id, adm.applying_class_name);
    if (b) {
      b.evidence.add('Admissions Registry');
      if (adm.enrolled_student_id) {
        b.studentIds.add(Number(adm.enrolled_student_id));
        if (adm.applying_class_name) {
          addStudentClue(Number(adm.enrolled_student_id), `Admission (${adm.applying_class_name})`, adm.applying_class_name);
        }
      }
    }
  });

  scopeRec(st.result_download_logs).forEach((rl: any) => {
    if (rl.target_class_name) {
      const b = getOrCreateBucket(undefined, rl.target_class_name);
      if (b) {
        b.evidence.add('Report Card Logs');
        if (rl.target_student_id) {
          b.studentIds.add(Number(rl.target_student_id));
          addStudentClue(Number(rl.target_student_id), `Report card log (${rl.target_class_name})`, rl.target_class_name);
        }
      }
    }
  });

  scopeRec(st.batches).forEach((batch: any) => {
    (batch.class_ids || []).forEach((cid: any) => {
      const b = getOrCreateBucket(cid, undefined);
      if (b) b.evidence.add(`Batch "${batch.batch_name}"`);
    });
  });

  const forensicCandidates = Array.from(buckets.values()).map((b) => {
    const matchedStudents = Array.from(b.studentIds)
      .map((sid) => studentById.get(sid))
      .filter(Boolean)
      .map((stu: any) => ({
        student_id: Number(stu.student_id),
        first_name: stu.first_name,
        last_name: stu.last_name,
        admission_no: stu.admission_no,
        currently_unassigned: isUnassigned(stu),
        current_class_label: currentLabel(stu),
      }));
    return {
      key: `srv-forensic:${b.key}`,
      source: 'database_scan',
      class_id: b.class_id,
      class_name: b.class_name,
      section: b.section || 'A',
      capacity: Math.max(35, matchedStudents.length),
      academic_year: b.academic_year || '2026',
      evidence_sources: Array.from(b.evidence).slice(0, 6),
      matched_student_ids: matchedStudents.map((m: any) => m.student_id),
      matched_students: matchedStudents,
    };
  });

  const unassignedStudents = rawStudents
    .filter((s: any) => isUnassigned(s))
    .map((s: any) => {
      const clueObj = perStudentClues.get(Number(s.student_id));
      return {
        student_id: Number(s.student_id),
        first_name: s.first_name,
        last_name: s.last_name,
        admission_no: s.admission_no,
        clues: clueObj ? Array.from(clueObj.clues) : [],
        suggested_class_name: clueObj?.suggestedName,
        suggested_section: clueObj?.suggestedSec,
      };
    });

  return res.json({
    success: true,
    source: isPostgresConfigured() ? 'postgres+node_json' : 'node_json',
    updated_at: cachedEnvelope.updated_at,
    archives,
    forensicCandidates,
    unassignedStudents,
  });
});

let onLiveStateSynced: (() => void) | null = null;

// Audit Endpoints: Record Result Downloads (any authenticated user) & Fetch/Clear Logs (Leadership Admins only)
app.post('/api/node-audit/download', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const body = req.body || {};
  const allowedTypes = ['single_pdf', 'class_folder_zip', 'batch_pdf', 'print_slip', 'csv_spreadsheet', 'cbt_csv'];
  const actionType = allowedTypes.includes(String(body.action_type || '')) ? String(body.action_type) : 'single_pdf';
  const primaryId = getPrimaryCampusId(cachedEnvelope.state);
  const resolvedCampus = resolveEffectiveCampusId(user, body.campus_id, primaryId);
  const stampedCampus = resolvedCampus === 'ALL' ? primaryId : resolvedCampus;
  const entry = {
    log_id: `dl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    downloaded_by_user_id: Number(user.id),
    downloaded_by_username: String(user.username || ''),
    downloaded_by_name: String(user.privileges?.full_name || user.username || ''),
    downloaded_by_role: String(user.role || ''),
    action_type: actionType,
    ...(body.target_student_id !== undefined ? { target_student_id: Number(body.target_student_id) } : {}),
    ...(body.target_student_name ? { target_student_name: String(body.target_student_name).slice(0, 120) } : {}),
    ...(body.target_admission_no ? { target_admission_no: String(body.target_admission_no).slice(0, 60) } : {}),
    ...(body.target_class_name ? { target_class_name: String(body.target_class_name).slice(0, 80) } : {}),
    ...(body.student_count !== undefined ? { student_count: Math.max(1, Number(body.student_count) || 1) } : {}),
    term: String(body.term || overlayCampusSettingsForPull(cachedEnvelope.state, stampedCampus).system_info?.current_term || cachedEnvelope.state.system_info?.current_term || 'Current Term').slice(0, 60),
    ...(body.details ? { details: String(body.details).slice(0, 200) } : {}),
    campus_id: stampedCampus,
    timestamp: new Date().toISOString(),
  };

  const existingLogs: any[] = Array.isArray(cachedEnvelope.state.result_download_logs)
    ? [...cachedEnvelope.state.result_download_logs]
    : [];
  existingLogs.unshift(entry);
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: new Date().toISOString(),
    state: {
      ...cachedEnvelope.state,
      result_download_logs: existingLogs.slice(0, 500),
    },
  });

  return res.json({ success: true, entry });
});

app.get('/api/node-audit/logs', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !LEADERSHIP_RESET_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Administrator authorization required to view audit logs.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const requestedCampus = typeof req.query.campus_id === 'string' ? req.query.campus_id.trim() : '';
  const effectiveCampusId = resolveEffectiveCampusId(user, requestedCampus, primaryId);
  return res.json({
    success: true,
    login_audit_logs: filterRecordsStrictlyByTenant(
      Array.isArray(st.login_audit_logs) ? st.login_audit_logs : [],
      effectiveCampusId,
      { allowUnassigned }
    ),
    result_download_logs: filterRecordsStrictlyByTenant(
      Array.isArray(st.result_download_logs) ? st.result_download_logs : [],
      effectiveCampusId,
      { allowUnassigned }
    ),
  });
});

app.post('/api/node-audit/clear', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !LEADERSHIP_RESET_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Administrator authorization required.' });
  }
  const scope = String(req.body?.scope || 'all');
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const effectiveCampusId = resolveEffectiveCampusId(user, req.body?.campus_id, primaryId);
  const keepOtherTenantLogs = (arr: any[]) =>
    effectiveCampusId === 'ALL'
      ? []
      : (Array.isArray(arr) ? arr : []).filter((entry: any) => !isRecordVisibleInCampus(entry, effectiveCampusId, allowUnassigned));
  const nextState = { ...st };
  if (scope === 'login' || scope === 'all') nextState.login_audit_logs = keepOtherTenantLogs(st.login_audit_logs);
  if (scope === 'download' || scope === 'all') nextState.result_download_logs = keepOtherTenantLogs(st.result_download_logs);
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: new Date().toISOString(),
    state: nextState,
  });
  return res.json({ success: true });
});

app.post('/api/node-sync/query', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !['superadmin', 'admin'].includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Administrator authentication required.' });
  }
  const sql = String(req.body?.query || '').trim();
  if (!sql) {
    return res.status(400).json({ success: false, message: 'Query string is required.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const isCrossTenant = hasCrossCampusAuthority(user);
  const effectiveCampusId = resolveEffectiveCampusId(user, req.body?.campus_id, primaryId);
  const scopeQueryTable = (tbl: string): any[] => {
    const rawArr = Array.isArray(st[tbl]) ? st[tbl] : [];
    if (tbl === 'users') {
      const noPwd = stripPasswordHashes(rawArr).filter(
        (u: any) => isCrossTenant || String(u.role || '').toLowerCase() !== 'superadmin'
      );
      if (effectiveCampusId === 'ALL') return noPwd;
      return noPwd.filter((u: any) => {
        if (String(u.role || '').toLowerCase() === 'superadmin') return isCrossTenant;
        const owner = getRecordTenantId(u);
        return !owner ? allowUnassigned : owner === effectiveCampusId;
      });
    }
    if (tbl === 'campuses') {
      if (isCrossTenant && effectiveCampusId === 'ALL') return rawArr;
      return rawArr.filter((c: any) => String(c?.campus_id) === effectiveCampusId);
    }
    const allowGlobalMarker = ['subjects', 'academic_pathways', 'subject_combinations', 'school_sections', 'calendar_events'].includes(tbl);
    return filterRecordsStrictlyByTenant(rawArr, effectiveCampusId, { allowUnassigned, allowGlobalMarker });
  };

  const arrayTables = Object.keys(st).filter((k) => Array.isArray(st[k]));
  const cleanSql = sql.replace(/;+$/, '').trim();

  if (/^SHOW\s+TABLES$/i.test(cleanSql)) {
    const rows = arrayTables.map((t) => ({ table_name: t, row_count: scopeQueryTable(t).length }));
    return res.json({ success: true, is_select: true, columns: ['table_name', 'row_count'], rows });
  }

  const descMatch = cleanSql.match(/^(?:DESCRIBE|SHOW\s+COLUMNS\s+FROM)\s+`?([a-zA-Z0-9_]+)`?$/i);
  if (descMatch) {
    const tbl = descMatch[1];
    if (!Array.isArray(st[tbl])) {
      return res.status(400).json({ success: false, message: `Collection "${tbl}" not found in Node store.` });
    }
    const scoped = scopeQueryTable(tbl);
    const sample = scoped[0] || {};
    const rows = Object.keys(sample).map((col) => ({ field: col, sample_type: typeof sample[col] }));
    return res.json({ success: true, is_select: true, columns: ['field', 'sample_type'], rows });
  }

  const countMatch = cleanSql.match(/^SELECT\s+COUNT\(\*\)(?:\s+AS\s+([a-zA-Z0-9_]+))?\s+FROM\s+`?([a-zA-Z0-9_]+)`?$/i);
  if (countMatch) {
    const alias = countMatch[1] || 'total';
    const tbl = countMatch[2];
    if (!Array.isArray(st[tbl])) {
      return res.status(400).json({ success: false, message: `Collection "${tbl}" not found in Node store.` });
    }
    return res.json({ success: true, is_select: true, columns: [alias], rows: [{ [alias]: scopeQueryTable(tbl).length }] });
  }

  const selectMatch = cleanSql.match(/^SELECT\s+\*\s+FROM\s+`?([a-zA-Z0-9_]+)`?(?:\s+LIMIT\s+(\d+))?$/i);
  if (selectMatch) {
    const tbl = selectMatch[1];
    const limit = Math.min(200, Math.max(1, parseInt(selectMatch[2] || '50', 10)));
    if (!Array.isArray(st[tbl])) {
      return res.status(400).json({ success: false, message: `Collection "${tbl}" not found in Node store.` });
    }
    const rows: any[] = scopeQueryTable(tbl).slice(0, limit);
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
    return res.json({ success: true, is_select: true, columns, rows });
  }

  return res.status(400).json({
    success: false,
    message: 'Node Storage supports read-only inspection queries: SHOW TABLES, DESCRIBE <table>, SELECT COUNT(*) FROM <table>, or SELECT * FROM <table> LIMIT N. Connect PHP/MySQL for full SQL.',
  });
});

app.post('/api/node-sync/student-activity', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || user.role !== 'student') {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Student session required.' });
  }
  if (!cachedEnvelope.initialized) {
    return res.json({ success: true });
  }
  const students: any[] = cachedEnvelope.state.students || [];
  const myStudent = students.find(
    (s) =>
      (user.student_id != null && Number(s.student_id) === Number(user.student_id)) ||
      (s.user_id != null && Number(s.user_id) === Number(user.id))
  );
  if (!myStudent) {
    return res.status(404).json({ success: false, message: 'Student profile not linked.' });
  }
  const mySid = Number(myStudent.student_id);
  const {
    homework_submissions,
    online_exam_submissions,
    student_topic_progress,
    jolly_phonics_plans,
    live_lesson_attendance,
    live_lesson_join_requests,
    passport_photo_url,
  } = req.body || {};

  const mergeById = (existing: any[], incoming: any[], idKey: string) => {
    const ownedIncoming = (Array.isArray(incoming) ? incoming : []).filter((r) => Number(r.student_id) === mySid);
    const others = (existing || []).filter((r) => Number(r.student_id) !== mySid);
    const map = new Map<string, any>();
    (existing || [])
      .filter((r) => Number(r.student_id) === mySid)
      .forEach((r) => map.set(String(r[idKey]), r));
    ownedIncoming.forEach((r) => map.set(String(r[idKey]), r));
    return [...others, ...Array.from(map.values())];
  };

  const nextState = { ...cachedEnvelope.state };
  if (Array.isArray(homework_submissions)) {
    nextState.homework_submissions = mergeById(nextState.homework_submissions || [], homework_submissions, 'submission_id');
  }
  if (Array.isArray(online_exam_submissions)) {
    const serverExams: any[] = Array.isArray(nextState.online_exams) ? nextState.online_exams : [];
    const examSessions: Record<string, any> =
      nextState.online_exam_sessions && typeof nextState.online_exam_sessions === 'object'
        ? nextState.online_exam_sessions
        : {};
    const serverRegradedSubmissions = online_exam_submissions
      .filter((r: any) => r && Number(r.student_id) === mySid && r.exam_id)
      .map((sub: any) => {
        const srvExam = serverExams.find((ex: any) => String(ex.exam_id) === String(sub.exam_id));
        if (!srvExam) return sub;
        const sessKey = `${srvExam.exam_id}::${mySid}`;
        const sessionRec = examSessions[sessKey];
        const submittedAt = sub.submitted_at || new Date().toISOString();
        const timerCheck = isExamSubmissionWithinWindow(
          sessionRec?.started_at,
          Number(srvExam.duration_minutes || 30),
          submittedAt,
          60
        );
        const graded = gradeCbtSubmissionServerSide(srvExam, Array.isArray(sub.answers) ? sub.answers : []);
        return {
          ...sub,
          student_id: mySid,
          answers: graded.graded_answers,
          auto_graded_score: graded.auto_graded_score,
          total_score: graded.total_score,
          total_possible: graded.total_possible,
          percentage: graded.percentage,
          grading_status: graded.grading_status,
          server_graded: true,
          within_time_window: timerCheck.allowed,
          submitted_at: submittedAt,
        };
      });
    nextState.online_exam_submissions = mergeById(
      nextState.online_exam_submissions || [],
      serverRegradedSubmissions,
      'exam_id'
    );
  }
  if (Array.isArray(student_topic_progress)) {
    nextState.student_topic_progress = mergeById(nextState.student_topic_progress || [], student_topic_progress, 'progress_id');
  }
  if (Array.isArray(jolly_phonics_plans)) {
    const incomingMine = jolly_phonics_plans.find((jp: any) => jp && Number(jp.student_id) === mySid);
    if (incomingMine) {
      const existingList: any[] = Array.isArray(nextState.jolly_phonics_plans) ? [...nextState.jolly_phonics_plans] : [];
      const existingIdx = existingList.findIndex((jp: any) => Number(jp.student_id) === mySid);
      if (existingIdx !== -1 && existingList[existingIdx].unlocked) {
        const srv = existingList[existingIdx];
        const cap = Math.max(1, Math.min(12, Number(srv.unlocked_up_to_step || 12)));
        existingList[existingIdx] = {
          ...srv,
          current_step: Math.max(1, Math.min(cap, Number(incomingMine.current_step || srv.current_step || 1))),
          completed_steps: Array.isArray(incomingMine.completed_steps)
            ? incomingMine.completed_steps.map((n: any) => Number(n)).filter((n: number) => n >= 1 && n <= cap)
            : srv.completed_steps || [],
          mastered_sounds: Array.isArray(incomingMine.mastered_sounds)
            ? incomingMine.mastered_sounds
            : srv.mastered_sounds || [],
          step_check_scores: incomingMine.step_check_scores && typeof incomingMine.step_check_scores === 'object'
            ? incomingMine.step_check_scores
            : srv.step_check_scores || {},
          mastered_reading_stages: Array.isArray(incomingMine.mastered_reading_stages)
            ? incomingMine.mastered_reading_stages
            : srv.mastered_reading_stages || [],
          stage_check_scores: incomingMine.stage_check_scores && typeof incomingMine.stage_check_scores === 'object'
            ? incomingMine.stage_check_scores
            : srv.stage_check_scores || {},
          word_builder_words: Array.isArray(incomingMine.word_builder_words)
            ? incomingMine.word_builder_words
            : srv.word_builder_words || [],
          last_practiced_at: incomingMine.last_practiced_at || srv.last_practiced_at,
        };
        nextState.jolly_phonics_plans = existingList;
      }
    }
  }
  if (Array.isArray(live_lesson_attendance)) {
    nextState.live_lesson_attendance = mergeById(nextState.live_lesson_attendance || [], live_lesson_attendance, 'attendance_key');
  }

  // Student can create or refresh pending lesson join requests for their own student/user ID, never self-approve
  if (Array.isArray(live_lesson_join_requests)) {
    const existingReqs: any[] = Array.isArray(nextState.live_lesson_join_requests)
      ? [...nextState.live_lesson_join_requests]
      : [];
    const reqMap = new Map<string, any>();
    existingReqs.forEach((r) => {
      const k = String(r?.request_key || r?.request_id || (r?.lesson_id && r?.user_id ? `${r.lesson_id}::${r.user_id}` : '')).trim();
      if (k) reqMap.set(k, { ...r, request_key: k, request_id: k });
    });
    live_lesson_join_requests.forEach((r: any) => {
      if (!r || !r.lesson_id) return;
      const key = `${r.lesson_id}::${user.id}`;
      const existing = reqMap.get(key);
      if (existing && (existing.status === 'approved' || existing.status === 'rejected')) {
        return; // Preserve teacher decision unless teacher resets it
      }
      reqMap.set(key, {
        request_key: key,
        request_id: key,
        lesson_id: String(r.lesson_id),
        user_id: Number(user.id),
        student_id: mySid,
        requester_name: `${myStudent.first_name || ''} ${myStudent.last_name || ''}`.trim() || String(r.requester_name || user.username),
        student_name: `${myStudent.first_name || ''} ${myStudent.last_name || ''}`.trim() || String(r.student_name || user.username),
        requester_role: 'student',
        admission_no: String(myStudent.admission_no || ''),
        class_id: Number(myStudent.class_id || 0),
        class_name: String(r.class_name || myStudent.class_name || ''),
        status: 'pending',
        requested_at: existing?.requested_at || r.requested_at || new Date().toISOString(),
      });
    });
    nextState.live_lesson_join_requests = Array.from(reqMap.values());
  }

  // Student can update or clear their own passport-size photo (validated data URL only)
  if (passport_photo_url !== undefined) {
    if (passport_photo_url === null || passport_photo_url === '') {
      nextState.students = students.map((s) =>
        Number(s.student_id) === mySid ? { ...s, passport_photo_url: undefined } : s
      );
    } else if (
      typeof passport_photo_url === 'string' &&
      /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(passport_photo_url) &&
      passport_photo_url.length <= 280000
    ) {
      nextState.students = students.map((s) =>
        Number(s.student_id) === mySid ? { ...s, passport_photo_url } : s
      );
    } else {
      return res.status(400).json({ success: false, message: 'Invalid or oversized passport photo (max ~200 KB JPEG/PNG).' });
    }
  }

  writePersistedEnvelope({
    initialized: true,
    updated_at: new Date().toISOString(),
    state: nextState,
  });

  if (typeof onLiveStateSynced === 'function') {
    onLiveStateSynced();
  }
  broadcastSchoolEvent('state_updated', {
    updated_at: cachedEnvelope.updated_at,
  });

  return res.json({ success: true, updated_at: cachedEnvelope.updated_at });
});

// Communication & Collaboration: Bulk SMS Dispatch (Staff only)
app.post('/api/node-communication/send-sms', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authorization required to send bulk SMS.' });
  }
  const body = req.body || {};
  const title = String(body.title || '').trim().slice(0, 140);
  const message = String(body.message || '').trim().slice(0, 1600);
  const audience = String(body.audience || 'everyone').slice(0, 40);
  const rawRecipients = Array.isArray(body.recipients) ? body.recipients : [];
  const normalizedRecipients = rawRecipients
    .map((r: any) => ({
      name: String(r?.name || 'Recipient').trim().slice(0, 100),
      phone: String(r?.phone || '').replace(/[^\d+]/g, '').slice(0, 24),
      role: String(r?.role || '').slice(0, 40),
    }))
    .filter((r: any) => r.phone.replace(/\D/g, '').length >= 7)
    .slice(0, 500);

  if (!title || !message) {
    return res.status(400).json({ success: false, message: 'Campaign title and SMS message text are required.' });
  }
  if (normalizedRecipients.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one valid phone number is required.' });
  }

  const twilioSid = String(process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = String(process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = String(process.env.TWILIO_FROM || '').trim();
  const smsWebhook = String(process.env.SMS_WEBHOOK_URL || '').trim();

  let providerStatus: 'sent' | 'partial' | 'logged_locally' | 'failed' = 'logged_locally';
  let sentCount = 0;
  let failedCount = 0;
  let gatewayConfigured = false;
  let gatewayNote = 'Logged in school history. Configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM or SMS_WEBHOOK_URL in environment secrets for live carrier delivery.';

  if (twilioSid && twilioToken && twilioFrom) {
    gatewayConfigured = true;
    const authHeader = 'Basic ' + Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    for (const r of normalizedRecipients.slice(0, 100)) {
      try {
        const params = new URLSearchParams({ To: r.phone, From: twilioFrom, Body: message });
        const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`, {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        if (resp.ok) sentCount++;
        else failedCount++;
      } catch {
        failedCount++;
      }
    }
    providerStatus = sentCount === 0 ? 'failed' : failedCount > 0 ? 'partial' : 'sent';
    gatewayNote = `Dispatched ${sentCount}/${normalizedRecipients.length} SMS message(s) via Twilio.`;
  } else if (smsWebhook && isSafeExternalWebhookUrl(smsWebhook)) {
    gatewayConfigured = true;
    try {
      const resp = await fetch(smsWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          message,
          audience,
          recipients: normalizedRecipients,
          sender: user.privileges?.full_name || user.username,
        }),
      });
      if (resp.ok) {
        sentCount = normalizedRecipients.length;
        providerStatus = 'sent';
        gatewayNote = `Forwarded ${sentCount} SMS recipient(s) to configured SMS webhook.`;
      } else {
        failedCount = normalizedRecipients.length;
        providerStatus = 'failed';
        gatewayNote = `SMS webhook returned HTTP ${resp.status}.`;
      }
    } catch {
      failedCount = normalizedRecipients.length;
      providerStatus = 'failed';
      gatewayNote = 'Failed to reach SMS webhook.';
    }
  }

  const segmentCount = Math.max(1, Math.ceil(message.length / 160));
  const primaryId = getPrimaryCampusId(cachedEnvelope.state);
  const resolvedCampus = resolveEffectiveCampusId(user, body.campus_id, primaryId);
  const stampedCampus = resolvedCampus === 'ALL' ? primaryId : resolvedCampus;
  const campaign = {
    campaign_id: `sms_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    title,
    message,
    audience_scope: audience,
    ...(body.target_class_id ? { target_class_id: Number(body.target_class_id) } : {}),
    ...(body.target_class_name ? { target_class_name: String(body.target_class_name).slice(0, 80) } : {}),
    recipient_phones: normalizedRecipients.map((r: any) => r.phone),
    recipient_labels: normalizedRecipients.map((r: any) => `${r.name} (${r.phone})`).slice(0, 50),
    recipient_count: normalizedRecipients.length,
    sms_segments: segmentCount,
    provider_status: providerStatus,
    provider_detail: gatewayNote,
    sent_by_user_id: Number(user.id),
    sent_by_name: String(user.privileges?.full_name || user.username || 'Staff'),
    campus_id: stampedCampus,
    sent_at: new Date().toISOString(),
  };

  const existing: any[] = Array.isArray(cachedEnvelope.state.sms_campaigns) ? [...cachedEnvelope.state.sms_campaigns] : [];
  existing.unshift(campaign);
  writePersistedEnvelope({
    initialized: true,
    updated_at: new Date().toISOString(),
    state: {
      ...cachedEnvelope.state,
      sms_campaigns: existing.slice(0, 500),
    },
  });

  return res.json({
    success: true,
    campaign,
    gateway_configured: gatewayConfigured,
    updated_at: cachedEnvelope.updated_at,
    message: gatewayNote,
  });
});

app.post('/api/node-communication/retry-sms', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authorization required.' });
  }
  const campaignId = String(req.body?.campaign_id || '').trim();
  const list: any[] = Array.isArray(cachedEnvelope.state.sms_campaigns) ? [...cachedEnvelope.state.sms_campaigns] : [];
  const idx = list.findIndex((c: any) => String(c.campaign_id) === campaignId);
  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'SMS campaign not found.' });
  }
  const item = list[idx];
  const targetCampus = item.campus_id || getPrimaryCampusId(cachedEnvelope.state);
  if (!assertTenantAccess(user, targetCampus)) {
    return res.status(403).json({ success: false, message: 'Forbidden: SMS campaign belongs to another school tenant.' });
  }
  const twilioSid = String(process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = String(process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFrom = String(process.env.TWILIO_FROM || '').trim();
  const smsWebhook = String(process.env.SMS_WEBHOOK_URL || '').trim();
  const phones: string[] = Array.isArray(item.recipient_phones) ? item.recipient_phones : [];

  let nextStatus: 'sent' | 'partial' | 'logged_locally' | 'failed' = item.provider_status || 'logged_locally';
  let detail = 'Carrier gateway still unconfigured on server.';
  let gatewayConfigured = false;
  if (twilioSid && twilioToken && twilioFrom && phones.length > 0) {
    gatewayConfigured = true;
    let ok = 0;
    const authHeader = 'Basic ' + Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    for (const p of phones.slice(0, 100)) {
      try {
        const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`, {
          method: 'POST',
          headers: { Authorization: authHeader, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ To: p, From: twilioFrom, Body: String(item.message || '') }).toString(),
        });
        if (resp.ok) ok++;
      } catch {}
    }
    nextStatus = ok === 0 ? 'failed' : ok < phones.length ? 'partial' : 'sent';
    detail = `Retry dispatched ${ok}/${phones.length} SMS via Twilio.`;
  } else if (smsWebhook && isSafeExternalWebhookUrl(smsWebhook)) {
    gatewayConfigured = true;
    try {
      const resp = await fetch(smsWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: item.title, message: item.message, recipients: phones.map((p) => ({ phone: p })) }),
      });
      nextStatus = resp.ok ? 'sent' : 'failed';
      detail = resp.ok ? `Retry forwarded ${phones.length} SMS to webhook.` : `Webhook returned HTTP ${resp.status}.`;
    } catch {
      nextStatus = 'failed';
      detail = 'Failed to reach SMS webhook on retry.';
    }
  }
  const nowIso = new Date().toISOString();
  list[idx] = { ...item, provider_status: nextStatus, provider_detail: detail, retried_at: nowIso };
  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: { ...cachedEnvelope.state, sms_campaigns: list },
  });
  return res.json({ success: true, campaign: list[idx], gateway_configured: gatewayConfigured, message: detail });
});

// Communication & Collaboration: Bulk Email Alerts (Staff only)
app.post('/api/node-communication/send-email', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authorization required to send email alerts.' });
  }
  const body = req.body || {};
  const subject = String(body.subject || '').trim().slice(0, 200);
  const bodyText = String(body.body || '').trim().slice(0, 8000);
  const category = String(body.category || 'General Alert').slice(0, 60);
  const audience = String(body.audience || 'everyone').slice(0, 40);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const rawRecipients = Array.isArray(body.recipients) ? body.recipients : [];
  const normalizedRecipients = rawRecipients
    .map((r: any) => ({
      name: String(r?.name || 'Recipient').trim().slice(0, 100),
      email: String(r?.email || '').trim().toLowerCase().slice(0, 120),
      role: String(r?.role || '').slice(0, 40),
    }))
    .filter((r: any) => emailRegex.test(r.email))
    .slice(0, 500);

  if (!subject || !bodyText) {
    return res.status(400).json({ success: false, message: 'Email subject and alert message body are required.' });
  }
  if (normalizedRecipients.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one valid recipient email address is required.' });
  }

  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  const fromAddr = String(process.env.EMAIL_FROM || 'noreply@rynsms.local').trim();
  const emailWebhook = String(process.env.EMAIL_WEBHOOK_URL || '').trim();

  let deliveryStatus: 'sent' | 'partial' | 'logged_locally' | 'failed' = 'logged_locally';
  let sentCount = 0;
  let failedCount = 0;
  let gatewayConfigured = false;
  let gatewayNote = 'Logged in school history. Configure RESEND_API_KEY (+ EMAIL_FROM) or EMAIL_WEBHOOK_URL in environment secrets for live inbox delivery.';

  if (resendKey) {
    gatewayConfigured = true;
    const emails = normalizedRecipients.map((r: any) => r.email);
    // Batch up to 50 recipients per Resend call
    for (let i = 0; i < emails.length; i += 50) {
      const batch = emails.slice(i, i + 50);
      try {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddr,
            to: batch,
            subject,
            text: bodyText,
          }),
        });
        if (resp.ok) sentCount += batch.length;
        else failedCount += batch.length;
      } catch {
        failedCount += batch.length;
      }
    }
    deliveryStatus = sentCount === 0 ? 'failed' : failedCount > 0 ? 'partial' : 'sent';
    gatewayNote = `Delivered ${sentCount}/${emails.length} email alert(s) via Resend.`;
  } else if (emailWebhook && isSafeExternalWebhookUrl(emailWebhook)) {
    gatewayConfigured = true;
    try {
      const resp = await fetch(emailWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          body: bodyText,
          category,
          audience,
          recipients: normalizedRecipients,
          sender: user.privileges?.full_name || user.username,
        }),
      });
      if (resp.ok) {
        sentCount = normalizedRecipients.length;
        deliveryStatus = 'sent';
        gatewayNote = `Forwarded ${sentCount} email alert(s) to configured email webhook.`;
      } else {
        failedCount = normalizedRecipients.length;
        deliveryStatus = 'failed';
        gatewayNote = `Email webhook returned HTTP ${resp.status}.`;
      }
    } catch {
      failedCount = normalizedRecipients.length;
      deliveryStatus = 'failed';
      gatewayNote = 'Failed to reach email webhook.';
    }
  }

  const primaryId = getPrimaryCampusId(cachedEnvelope.state);
  const resolvedCampus = resolveEffectiveCampusId(user, body.campus_id, primaryId);
  const stampedCampus = resolvedCampus === 'ALL' ? primaryId : resolvedCampus;
  const alertRecord = {
    alert_id: `em_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    subject,
    body: bodyText,
    category,
    audience_scope: audience,
    ...(body.target_class_id ? { target_class_id: Number(body.target_class_id) } : {}),
    ...(body.target_class_name ? { target_class_name: String(body.target_class_name).slice(0, 80) } : {}),
    recipient_emails: normalizedRecipients.map((r: any) => r.email).slice(0, 100),
    recipient_count: normalizedRecipients.length,
    delivery_status: deliveryStatus,
    delivery_detail: gatewayNote,
    sent_by_user_id: Number(user.id),
    sent_by_name: String(user.privileges?.full_name || user.username || 'Staff'),
    campus_id: stampedCampus,
    sent_at: new Date().toISOString(),
  };

  const existing: any[] = Array.isArray(cachedEnvelope.state.email_alerts) ? [...cachedEnvelope.state.email_alerts] : [];
  existing.unshift(alertRecord);
  writePersistedEnvelope({
    initialized: true,
    updated_at: new Date().toISOString(),
    state: {
      ...cachedEnvelope.state,
      email_alerts: existing.slice(0, 500),
    },
  });
  broadcastSchoolEvent('notice', { category: 'email_alert', subject, campus_id: stampedCampus });

  return res.json({
    success: true,
    alert: alertRecord,
    gateway_configured: gatewayConfigured,
    updated_at: cachedEnvelope.updated_at,
    message: gatewayNote,
  });
});

app.post('/api/node-communication/retry-email', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authorization required.' });
  }
  const alertId = String(req.body?.alert_id || '').trim();
  const list: any[] = Array.isArray(cachedEnvelope.state.email_alerts) ? [...cachedEnvelope.state.email_alerts] : [];
  const idx = list.findIndex((a: any) => String(a.alert_id) === alertId);
  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'Email alert not found.' });
  }
  const item = list[idx];
  const targetCampus = item.campus_id || getPrimaryCampusId(cachedEnvelope.state);
  if (!assertTenantAccess(user, targetCampus)) {
    return res.status(403).json({ success: false, message: 'Forbidden: Email alert belongs to another school tenant.' });
  }
  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  const fromAddr = String(process.env.EMAIL_FROM || 'noreply@rynsms.local').trim();
  const emailWebhook = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
  const emails: string[] = Array.isArray(item.recipient_emails) ? item.recipient_emails : [];

  let nextStatus: 'sent' | 'partial' | 'logged_locally' | 'failed' = item.delivery_status || 'logged_locally';
  let detail = 'Email gateway still unconfigured on server.';
  let gatewayConfigured = false;
  if (resendKey && emails.length > 0) {
    gatewayConfigured = true;
    let sent = 0;
    for (let i = 0; i < emails.length; i += 50) {
      const batch = emails.slice(i, i + 50);
      try {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: fromAddr, to: batch, subject: item.subject, text: item.body }),
        });
        if (resp.ok) sent += batch.length;
      } catch {}
    }
    nextStatus = sent === 0 ? 'failed' : sent < emails.length ? 'partial' : 'sent';
    detail = `Retry delivered ${sent}/${emails.length} email alert(s) via Resend.`;
  } else if (emailWebhook && isSafeExternalWebhookUrl(emailWebhook) && emails.length > 0) {
    gatewayConfigured = true;
    try {
      const resp = await fetch(emailWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: item.subject,
          body: item.body,
          category: item.category,
          recipients: emails.map((email) => ({ email })),
        }),
      });
      nextStatus = resp.ok ? 'sent' : 'failed';
      detail = resp.ok ? `Retry forwarded ${emails.length} email alert(s) to webhook.` : `Webhook returned HTTP ${resp.status}.`;
    } catch {
      nextStatus = 'failed';
      detail = 'Failed to reach email webhook on retry.';
    }
  }
  const nowIso = new Date().toISOString();
  list[idx] = { ...item, delivery_status: nextStatus, delivery_detail: detail, retried_at: nowIso };
  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: { ...cachedEnvelope.state, email_alerts: list },
  });
  return res.json({ success: true, alert: list[idx], gateway_configured: gatewayConfigured, message: detail });
});

// Communication & Collaboration: Authenticated Non-Staff Activity Sync (Students & Parents)
app.post('/api/node-communication/activity', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (!cachedEnvelope.initialized) {
    return res.json({ success: true });
  }
  const role = String(user.role || '');
  const uid = Number(user.id);
  const primaryId = getPrimaryCampusId(cachedEnvelope.state);
  const allowUnassigned = !isMultiTenantState(cachedEnvelope.state);
  const userCampusId = resolveEffectiveCampusId(user, req.body?.campus_id, primaryId);
  const stampedCampusId = userCampusId === 'ALL' ? primaryId : userCampusId;
  const sameSchoolUserIds = new Set<number>(
    filterRecordsStrictlyByTenant(cachedEnvelope.state.users || [], userCampusId, { allowUnassigned })
      .map((u: any) => Number(u.id))
  );

  const students: any[] = filterRecordsStrictlyByTenant(cachedEnvelope.state.students || [], userCampusId, { allowUnassigned });
  const myStudents = role === 'student'
    ? students.filter((s) => Number(s.user_id) === uid)
    : role === 'parent'
      ? students.filter((s) => Number(s.parent_id) === uid)
      : [];
  const myStudentIds = new Set(myStudents.map((s) => Number(s.student_id)));
  const myClassIds = new Set(myStudents.map((s) => Number(s.class_id)));

  const {
    internal_messages,
    parent_teacher_messages,
    discussion_posts,
    polls,
    event_reminders,
    school_tasks,
  } = req.body || {};

  const nextState = { ...cachedEnvelope.state };

  // 1. Internal messages: user may append messages sent as themselves within their school and mark their own read status
  if (Array.isArray(internal_messages)) {
    const existing: any[] = Array.isArray(nextState.internal_messages) ? [...nextState.internal_messages] : [];
    const byId = new Map<string, any>(existing.map((m) => [String(m.message_id), m]));
    for (const inc of internal_messages) {
      if (!inc?.message_id) continue;
      const mid = String(inc.message_id);
      const prev = byId.get(mid);
      if (prev) {
        if (!assertTenantAccess(user, prev.campus_id || primaryId)) continue;
        const isParticipant =
          Number(prev.sender_user_id) === uid ||
          (Array.isArray(prev.recipient_user_ids) && prev.recipient_user_ids.map(Number).includes(uid));
        if (isParticipant && Array.isArray(inc.read_by_user_ids) && inc.read_by_user_ids.map(Number).includes(uid)) {
          const readSet = new Set([...(Array.isArray(prev.read_by_user_ids) ? prev.read_by_user_ids.map(Number) : []), uid]);
          byId.set(mid, { ...prev, read_by_user_ids: Array.from(readSet) });
        }
      } else if (Number(inc.sender_user_id) === uid && Array.isArray(inc.recipient_user_ids) && inc.recipient_user_ids.length > 0) {
        const cleanRecipients = inc.recipient_user_ids
          .map(Number)
          .filter((n: number) => Number.isFinite(n) && n > 0 && (userCampusId === 'ALL' || sameSchoolUserIds.has(n)));
        if (cleanRecipients.length === 0) continue;
        byId.set(mid, {
          ...inc,
          sender_user_id: uid,
          sender_role: role,
          sender_name: String(user.privileges?.full_name || user.username || inc.sender_name || 'User'),
          recipient_user_ids: cleanRecipients,
          read_by_user_ids: [uid],
          campus_id: stampedCampusId,
          created_at: inc.created_at || new Date().toISOString(),
        });
      }
    }
    nextState.internal_messages = Array.from(byId.values()).slice(-1000);
  }

  // 2. Parent-teacher messages: parents may send/read-mark only for their linked student_id(s) in same school
  if (Array.isArray(parent_teacher_messages) && role === 'parent') {
    const existing: any[] = Array.isArray(nextState.parent_teacher_messages) ? [...nextState.parent_teacher_messages] : [];
    const byId = new Map<string, any>(existing.map((m) => [String(m.message_id), m]));
    for (const inc of parent_teacher_messages) {
      if (!inc?.message_id || !myStudentIds.has(Number(inc.student_id))) continue;
      const mid = String(inc.message_id);
      const prev = byId.get(mid);
      if (prev) {
        if (!assertTenantAccess(user, prev.campus_id || primaryId)) continue;
        if (Array.isArray(inc.read_by_user_ids) && inc.read_by_user_ids.map(Number).includes(uid)) {
          const readSet = new Set([...(Array.isArray(prev.read_by_user_ids) ? prev.read_by_user_ids.map(Number) : []), uid]);
          byId.set(mid, { ...prev, read_by_user_ids: Array.from(readSet) });
        }
      } else if (Number(inc.sender_user_id) === uid) {
        byId.set(mid, {
          ...inc,
          parent_user_id: uid,
          sender_user_id: uid,
          sender_role: 'parent',
          sender_name: String(user.privileges?.full_name || user.username || inc.sender_name || 'Parent'),
          read_by_user_ids: [uid],
          campus_id: stampedCampusId,
          created_at: inc.created_at || new Date().toISOString(),
        });
      }
    }
    nextState.parent_teacher_messages = Array.from(byId.values()).slice(-1000);
  }

  // 3. Discussion posts: non-staff can add posts authored as themselves into visible same-school groups
  if (Array.isArray(discussion_posts)) {
    const scopedGroups = filterRecordsStrictlyByTenant(nextState.discussion_groups || [], userCampusId, { allowUnassigned });
    const visibleGroupIds = new Set(
      scopedGroups
        .filter((g: any) => STAFF_ROLES.includes(role) || isAudienceVisibleForNonStaff(g.audience, g.target_class_id, role, myClassIds))
        .map((g: any) => String(g.group_id))
    );
    const existing: any[] = Array.isArray(nextState.discussion_posts) ? [...nextState.discussion_posts] : [];
    const byId = new Map<string, any>(existing.map((p) => [String(p.post_id), p]));
    for (const inc of discussion_posts) {
      if (!inc?.post_id || !visibleGroupIds.has(String(inc.group_id))) continue;
      const pid = String(inc.post_id);
      if (!byId.has(pid) && Number(inc.author_user_id) === uid) {
        byId.set(pid, {
          ...inc,
          author_user_id: uid,
          author_role: role,
          author_name: String(user.privileges?.full_name || user.username || inc.author_name || 'User'),
          is_pinned: false,
          campus_id: stampedCampusId,
          created_at: inc.created_at || new Date().toISOString(),
        });
      }
    }
    nextState.discussion_posts = Array.from(byId.values()).slice(-1500);
  }

  // 4. Polls: non-staff may only upsert their own vote on open visible same-school polls
  if (Array.isArray(polls)) {
    const incVoteByPoll = new Map<string, any>();
    for (const p of polls) {
      if (!p?.poll_id || !Array.isArray(p.votes)) continue;
      const myVote = p.votes.find((v: any) => v && Number(v.user_id) === uid);
      if (myVote && Array.isArray(myVote.option_ids) && myVote.option_ids.length > 0) {
        incVoteByPoll.set(String(p.poll_id), myVote);
      }
    }
    nextState.polls = (nextState.polls || []).map((srvPoll: any) => {
      const vote = incVoteByPoll.get(String(srvPoll.poll_id));
      if (!vote) return srvPoll;
      if (srvPoll.status !== 'open') return srvPoll;
      if (!isRecordVisibleInCampus(srvPoll, userCampusId, allowUnassigned)) return srvPoll;
      if (!STAFF_ROLES.includes(role) && !isAudienceVisibleForNonStaff(srvPoll.audience, srvPoll.target_class_id, role, myClassIds)) {
        return srvPoll;
      }
      const validOptIds = new Set((srvPoll.options || []).map((o: any) => String(o.option_id)));
      const cleanOpts = vote.option_ids.map(String).filter((id: string) => validOptIds.has(id));
      const finalOpts = srvPoll.allow_multiple ? cleanOpts : cleanOpts.slice(0, 1);
      if (finalOpts.length === 0) return srvPoll;
      const otherVotes = (srvPoll.votes || []).filter((v: any) => Number(v.user_id) !== uid);
      return {
        ...srvPoll,
        votes: [
          ...otherVotes,
          {
            user_id: uid,
            voter_name: String(user.privileges?.full_name || user.username || 'User'),
            voter_role: role,
            option_ids: finalOpts,
            voted_at: vote.voted_at || new Date().toISOString(),
          },
        ],
      };
    });
  }

  // 5. Event reminders: add own personal reminders and toggle own completion on visible same-school reminders
  if (Array.isArray(event_reminders)) {
    const existing: any[] = Array.isArray(nextState.event_reminders) ? [...nextState.event_reminders] : [];
    const incById = new Map<string, any>();
    event_reminders.forEach((r: any) => {
      if (r?.reminder_id) incById.set(String(r.reminder_id), r);
    });
    const mergedReminders = existing
      .filter((r: any) => {
        if (Number(r.created_by_user_id) === uid && r.audience === 'personal' && isRecordVisibleInCampus(r, userCampusId, allowUnassigned)) {
          return incById.has(String(r.reminder_id));
        }
        return true;
      })
      .map((r: any) => {
        const inc = incById.get(String(r.reminder_id));
        if (!inc) return r;
        if (!isRecordVisibleInCampus(r, userCampusId, allowUnassigned)) return r;
        const visible =
          Number(r.created_by_user_id) === uid ||
          (r.audience !== 'personal' && isAudienceVisibleForNonStaff(r.audience, r.target_class_id, role, myClassIds));
        if (!visible) return r;
        const incDone = Array.isArray(inc.completed_by_user_ids) && inc.completed_by_user_ids.map(Number).includes(uid);
        const curSet = new Set(Array.isArray(r.completed_by_user_ids) ? r.completed_by_user_ids.map(Number) : []);
        if (incDone) curSet.add(uid);
        else curSet.delete(uid);
        return { ...r, completed_by_user_ids: Array.from(curSet) };
      });
    const existingIds = new Set(mergedReminders.map((r: any) => String(r.reminder_id)));
    for (const inc of event_reminders) {
      if (!inc?.reminder_id || existingIds.has(String(inc.reminder_id))) continue;
      if (Number(inc.created_by_user_id) === uid) {
        mergedReminders.unshift({
          ...inc,
          audience: 'personal',
          created_by_user_id: uid,
          created_by_name: String(user.privileges?.full_name || user.username || inc.created_by_name || 'User'),
          campus_id: stampedCampusId,
          created_at: inc.created_at || new Date().toISOString(),
        });
      }
    }
    nextState.event_reminders = mergedReminders.slice(0, 1000);
  }

  // 6. Tasks: update progress/status/comments on tasks assigned to user/role/class in same school
  if (Array.isArray(school_tasks)) {
    const incById = new Map<string, any>();
    school_tasks.forEach((t: any) => {
      if (t?.task_id) incById.set(String(t.task_id), t);
    });
    nextState.school_tasks = (nextState.school_tasks || []).map((srvTask: any) => {
      const inc = incById.get(String(srvTask.task_id));
      if (!inc) return srvTask;
      if (!isRecordVisibleInCampus(srvTask, userCampusId, allowUnassigned)) return srvTask;
      const isAssigned =
        (srvTask.assignee_scope === 'user' && Array.isArray(srvTask.assignee_user_ids) && srvTask.assignee_user_ids.map(Number).includes(uid)) ||
        (srvTask.assignee_scope === 'role' &&
          ((role === 'parent' && (srvTask.assignee_role === 'parents' || srvTask.assignee_role === 'parent')) ||
            (role === 'student' && (srvTask.assignee_role === 'students' || srvTask.assignee_role === 'student')))) ||
        (srvTask.assignee_scope === 'class' && srvTask.target_class_id && myClassIds.has(Number(srvTask.target_class_id)));
      if (!isAssigned) return srvTask;

      const commentMap = new Map<string, any>();
      (Array.isArray(srvTask.comments) ? srvTask.comments : []).forEach((c: any) => {
        if (c?.comment_id) commentMap.set(String(c.comment_id), c);
      });
      (Array.isArray(inc.comments) ? inc.comments : []).forEach((c: any) => {
        if (c?.comment_id && !commentMap.has(String(c.comment_id)) && Number(c.author_user_id) === uid) {
          commentMap.set(String(c.comment_id), {
            ...c,
            author_user_id: uid,
            author_name: String(user.privileges?.full_name || user.username || c.author_name || 'User'),
            created_at: c.created_at || new Date().toISOString(),
          });
        }
      });
      const validStatuses = ['todo', 'in_progress', 'completed'];
      const nextStatus = validStatuses.includes(String(inc.status)) ? String(inc.status) : srvTask.status;
      const nextProgress = Math.max(0, Math.min(100, Number(inc.progress_pct ?? srvTask.progress_pct ?? 0)));
      return {
        ...srvTask,
        status: nextStatus,
        progress_pct: nextStatus === 'completed' ? 100 : nextProgress,
        comments: Array.from(commentMap.values()),
        updated_at: new Date().toISOString(),
      };
    });
  }

  writePersistedEnvelope({
    initialized: true,
    updated_at: new Date().toISOString(),
    state: nextState,
  });

  return res.json({ success: true, updated_at: cachedEnvelope.updated_at });
});

// Dedicated HR Leave Request endpoint (allows authenticated staff self-service submission/cancellation and leadership approval)
app.post('/api/node-hr/leave-request', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  const role = String(user?.role || '');
  if (!user || !STAFF_ROLES.includes(role)) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authentication required.' });
  }

  const isLeadership = LEADERSHIP_RESET_ROLES.includes(role);
  const uid = Number(user.id);
  const action = String(req.body?.action || '').trim();
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const effectiveCampusId = resolveEffectiveCampusId(user, req.body?.campus_id, primaryId);
  const allEmployees: any[] = Array.isArray(st.hr_employees) ? [...st.hr_employees] : [];
  const employees: any[] = filterRecordsStrictlyByTenant(allEmployees, effectiveCampusId, { allowUnassigned });
  const leaveRequests: any[] = Array.isArray(st.hr_leave_requests) ? [...st.hr_leave_requests] : [];

  if (action === 'submit') {
    const requestedEmpId = String(req.body?.employee_id || '').trim();
    const myEmp = employees.find(
      (e: any) =>
        Number(e.user_id) === uid ||
        (requestedEmpId && String(e.employee_id) === requestedEmpId && isLeadership)
    );
    const targetEmp = isLeadership && requestedEmpId
      ? employees.find((e: any) => String(e.employee_id) === requestedEmpId) || myEmp
      : myEmp;

    if (!targetEmp) {
      return res.status(404).json({ success: false, message: 'Matching employee HR record not found in your school tenant.' });
    }
    const leaveType = String(req.body?.leave_type || 'Annual Leave').trim();
    const startDate = String(req.body?.start_date || '').trim();
    const endDate = String(req.body?.end_date || '').trim();
    const reason = String(req.body?.reason || '').trim();
    const startMs = Date.parse(startDate);
    const endMs = Date.parse(endDate);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs || reason.length < 3) {
      return res.status(400).json({ success: false, message: 'Valid leave dates and reason are required.' });
    }
    const daysCount = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
    const stampedCampus = targetEmp.campus_id || (effectiveCampusId === 'ALL' ? primaryId : effectiveCampusId);
    const record = {
      leave_id: String(req.body?.leave_id || `lv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      employee_id: String(targetEmp.employee_id),
      user_id: Number(targetEmp.user_id || uid),
      employee_code: String(targetEmp.employee_code || ''),
      employee_name: `${targetEmp.first_name || ''} ${targetEmp.last_name || ''}`.trim() || String(user.username),
      department_name: targetEmp.department_name || '',
      leave_type: leaveType,
      start_date: startDate,
      end_date: endDate,
      days_count: daysCount,
      reason: reason.slice(0, 500),
      status: 'pending',
      campus_id: stampedCampus,
      created_at: new Date().toISOString(),
    };
    const nextLeaves = [record, ...leaveRequests.filter((l) => String(l.leave_id) !== record.leave_id)];
    writePersistedEnvelope({
      initialized: true,
      updated_at: new Date().toISOString(),
      state: { ...st, hr_leave_requests: nextLeaves },
    });
    return res.json({ success: true, leave: record, updated_at: cachedEnvelope.updated_at });
  }

  if (action === 'cancel' || action === 'approved' || action === 'rejected') {
    const leaveId = String(req.body?.leave_id || '').trim();
    const idx = leaveRequests.findIndex((l) => String(l.leave_id) === leaveId);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Leave request not found.' });
    }
    const existing = leaveRequests[idx];
    if (!assertTenantAccess(user, existing.campus_id || primaryId)) {
      return res.status(403).json({ success: false, message: 'Forbidden: leave request belongs to another school tenant.' });
    }
    if (action === 'approved' || action === 'rejected') {
      if (!isLeadership) {
        return res.status(403).json({ success: false, message: 'Only school leadership may approve or reject leave.' });
      }
    } else if (!isLeadership && Number(existing.user_id) !== uid) {
      return res.status(403).json({ success: false, message: 'You may only cancel your own leave requests.' });
    }
    const reviewerName = String(user.privileges?.full_name || user.username || 'Administrator');
    const updated = {
      ...existing,
      status: action === 'cancel' ? 'cancelled' : action,
      reviewed_by: reviewerName,
      reviewer_notes: String(req.body?.notes || existing.reviewer_notes || '').slice(0, 400),
      reviewed_at: new Date().toISOString(),
    };
    leaveRequests[idx] = updated;
    writePersistedEnvelope({
      initialized: true,
      updated_at: new Date().toISOString(),
      state: { ...st, hr_leave_requests: leaveRequests },
    });
    return res.json({ success: true, leave: updated, updated_at: cachedEnvelope.updated_at });
  }

  return res.status(400).json({ success: false, message: 'Unsupported HR leave action.' });
});

// Live Mobile Money Payment Verification & Auto-Clear / Auto-Unlock Endpoint
app.post('/api/node-finance/verify-mobile-money', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }

  const role = String(user.role || '');
  const feeId = Number(req.body?.fee_id);
  const channelRaw = String(req.body?.channel || '').trim();
  const allowedChannels = ['MTN Mobile Money', 'Airtel Money', 'Zamtel Kwacha'];
  if (!allowedChannels.includes(channelRaw)) {
    return res.status(400).json({ success: false, message: 'Unsupported mobile money channel selected.' });
  }
  const referenceNo = String(req.body?.reference_no || '').trim().toUpperCase();
  const payerPhone = String(req.body?.payer_phone || '').replace(/\s+/g, '').trim();
  const amount = Number(req.body?.amount);

  if (!feeId || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Valid fee invoice and positive payment amount are required.' });
  }
  if (!/^[A-Z0-9-]{6,40}$/.test(referenceNo)) {
    return res.status(400).json({
      success: false,
      message: 'Enter a valid mobile money Transaction ID (6-40 alphanumeric characters, e.g. MP260412-9914).',
    });
  }
  if (!/^(\+?260|0)?[579]\d{7,8}$/.test(payerPhone)) {
    return res.status(400).json({
      success: false,
      message: 'Enter a valid Zambian mobile money phone number (e.g. 0977123456 or +260966123456).',
    });
  }

  const st = cachedEnvelope.state || {};
  const fees: any[] = Array.isArray(st.fees) ? [...st.fees] : [];
  const students: any[] = Array.isArray(st.students) ? st.students : [];
  const transactions: any[] = Array.isArray(st.fee_transactions) ? [...st.fee_transactions] : [];
  const verifications: any[] = Array.isArray(st.mobile_money_verifications)
    ? [...st.mobile_money_verifications]
    : [];

  const feeIdx = fees.findIndex((f: any) => Number(f.fee_id) === feeId);
  if (feeIdx === -1) {
    return res.status(404).json({ success: false, message: 'Fee invoice not found.' });
  }
  const feeItem = fees[feeIdx];
  const student = students.find((s: any) => Number(s.student_id) === Number(feeItem.student_id));
  if (!student) {
    return res.status(404).json({ success: false, message: 'Linked student record not found.' });
  }
  const primaryId = getPrimaryCampusId(st);
  const targetCampusId = getRecordTenantId(student) || getRecordTenantId(feeItem) || primaryId;
  if (!assertTenantAccess(user, targetCampusId)) {
    return res.status(403).json({ success: false, message: 'Forbidden: student invoice belongs to another school tenant.' });
  }
  const tenantSettings = overlayCampusSettingsForPull(st, targetCampusId);

  // Enforce authorization: Admin/Bursar OR Parent of linked child OR Student owning fee
  const isFinanceStaff =
    LEADERSHIP_RESET_ROLES.includes(role) || hasServerStaffPrivilege(user, 'can_manage_finance');
  const isOwnerParent = role === 'parent' && Number(student.parent_id) === Number(user.id);
  const isOwnerStudent = role === 'student' && Number(student.user_id) === Number(user.id);
  if (!isFinanceStaff && !isOwnerParent && !isOwnerStudent) {
    return res.status(403).json({
      success: false,
      message: 'You are not authorized to settle payments on this fee account.',
    });
  }

  // Prevent duplicate replay of an already verified transaction reference
  const duplicateTx =
    transactions.some((tx: any) => String(tx.reference_no || '').toUpperCase() === referenceNo) ||
    verifications.some((v: any) => String(v.reference_no || '').toUpperCase() === referenceNo && v.status === 'verified');
  if (duplicateTx) {
    return res.status(409).json({
      success: false,
      message: `Reference "${referenceNo}" has already been verified and credited.`,
    });
  }

  // Optional external live provider gateway webhook verification
  const momoWebhook = process.env.MOMO_VERIFY_WEBHOOK_URL;
  let gatewayConfirmed = false;
  if (momoWebhook && isSafeExternalWebhookUrl(momoWebhook)) {
    try {
      const resp = await fetch(momoWebhook, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.MOMO_API_KEY ? { Authorization: `Bearer ${process.env.MOMO_API_KEY}` } : {}),
        },
        body: JSON.stringify({
          channel: channelRaw,
          reference_no: referenceNo,
          payer_phone: payerPhone,
          amount,
          currency: tenantSettings.finance_settings?.currency_code || st.finance_settings?.currency_code || 'ZMW',
        }),
      });
      if (!resp.ok) {
        return res.status(402).json({
          success: false,
          message: 'Mobile money provider could not confirm this transaction reference.',
        });
      }
      gatewayConfirmed = true;
    } catch {
      return res.status(502).json({
        success: false,
        message: 'Mobile money verification gateway is temporarily unavailable.',
      });
    }
  }

  const remaining = Math.max(0, Number(feeItem.total_amount) - Number(feeItem.paid_amount));
  const appliedAmount = Math.min(amount, remaining > 0 ? remaining : amount);
  const nowIso = new Date().toISOString();
  const actorName = String(user.privileges?.full_name || user.username || 'Mobile Money Portal');

  // Security gate: When no live gateway webhook is configured, self-entered student/parent references
  // must wait in `pending_verification` until Bursar/Admin confirms receipt—preventing forged fee clearance.
  if (!gatewayConfirmed && !isFinanceStaff) {
    const duplicatePending = verifications.some(
      (v: any) => String(v.reference_no || '').toUpperCase() === referenceNo && v.status === 'pending_verification'
    );
    if (duplicatePending) {
      return res.status(409).json({
        success: false,
        message: `Reference "${referenceNo}" is already queued for Bursar verification.`,
      });
    }

    const pendingRecord = {
      verification_id: `momo_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      fee_id: feeId,
      student_id: Number(student.student_id),
      student_name: `${student.first_name} ${student.last_name}`.trim(),
      channel: channelRaw,
      reference_no: referenceNo,
      payer_phone: payerPhone,
      amount: appliedAmount,
      status: 'pending_verification',
      submitted_by_user_id: Number(user.id),
      submitted_by_role: role,
      verified_by: actorName,
      campus_id: targetCampusId,
      verified_at: nowIso,
    };
    verifications.unshift(pendingRecord);
    writePersistedEnvelope({
      initialized: true,
      updated_at: nowIso,
      state: {
        ...st,
        mobile_money_verifications: verifications.slice(0, 500),
      },
    });
    if (isPostgresConfigured()) {
      void recordSqlMobileMoneyPayment({
        verificationKey: pendingRecord.verification_id,
        feeId,
        studentId: Number(student.student_id),
        campusId: targetCampusId,
        channel: channelRaw,
        referenceNo,
        payerPhone,
        amount: appliedAmount,
        status: 'pending_verification',
      }).catch(() => {});
    }
    broadcastSchoolEvent('fee_receipt', { status: 'pending_verification', student_id: student.student_id, campus_id: targetCampusId });
    return res.status(202).json({
      success: true,
      pending_verification: true,
      verification: pendingRecord,
      updated_at: nowIso,
      message: `Reference ${referenceNo} received and queued for Bursar confirmation. Your fee balance and report card access will update once confirmed.`,
    });
  }

  const nextPaid = Number(feeItem.paid_amount) + appliedAmount;
  const nextStatus = nextPaid >= Number(feeItem.total_amount) ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
  const receiptNo = `RCPT-${new Date().getFullYear()}-${String(transactions.length + 101).padStart(4, '0')}`;

  fees[feeIdx] = {
    ...feeItem,
    paid_amount: nextPaid,
    status: nextStatus,
    receipt_no: receiptNo,
    payment_channel: channelRaw,
    reference_no: referenceNo,
    notes: `${channelRaw} verified (${payerPhone})`,
    updated_at: nowIso,
  };

  const txRecord = {
    transaction_id: `tx_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    fee_id: feeId,
    student_id: Number(student.student_id),
    student_name: `${student.first_name} ${student.last_name}`.trim(),
    admission_no: String(student.admission_no || ''),
    class_name: student.class_name || '',
    invoice_title: String(feeItem.title || 'School Fees'),
    term: String(feeItem.term || tenantSettings.system_info?.current_term || st.system_info?.current_term || 'Term 2 2026'),
    amount: appliedAmount,
    currency_code: tenantSettings.finance_settings?.currency_code || st.finance_settings?.currency_code || 'ZMW',
    payment_channel: channelRaw,
    reference_no: referenceNo,
    payer_phone_or_account: payerPhone,
    recorded_by: actorName,
    notes: 'Verified mobile money transaction',
    campus_id: targetCampusId,
    timestamp: nowIso,
  };
  transactions.unshift(txRecord);

  // Auto-unlock any student result lock categorized as fee_balance when all student fees hit 0 balance
  const studentOutstanding = fees
    .filter((f: any) => Number(f.student_id) === Number(student.student_id))
    .reduce((sum: number, f: any) => sum + Math.max(0, Number(f.total_amount) - Number(f.paid_amount)), 0);

  let autoUnlocked = false;
  const rawResultLock = tenantSettings.result_lock || st.result_lock;
  const resultLock = rawResultLock ? { ...rawResultLock } : undefined;
  if (studentOutstanding <= 0.01 && resultLock) {
    const sid = Number(student.student_id);
    if (resultLock.student_locks && resultLock.student_locks[sid]?.category === 'fee_balance') {
      const nextStudentLocks = { ...resultLock.student_locks };
      delete nextStudentLocks[sid];
      resultLock.student_locks = nextStudentLocks;
      autoUnlocked = true;
    }
    if (resultLock.term_student_locks && typeof resultLock.term_student_locks === 'object') {
      const nextTermStudentLocks = { ...resultLock.term_student_locks };
      for (const termKey of Object.keys(nextTermStudentLocks)) {
        const termMap = nextTermStudentLocks[termKey];
        if (termMap && termMap[sid]?.category === 'fee_balance') {
          const nextMap = { ...termMap };
          delete nextMap[sid];
          nextTermStudentLocks[termKey] = nextMap;
          autoUnlocked = true;
        }
      }
      resultLock.term_student_locks = nextTermStudentLocks;
    }
  }

  let nextCampuses = st.campuses;
  if (autoUnlocked && resultLock && Array.isArray(st.campuses)) {
    nextCampuses = st.campuses.map((c: any) =>
      String(c.campus_id) === String(targetCampusId) ? { ...c, result_lock: resultLock } : c
    );
  }

  const verificationRecord = {
    verification_id: `momo_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    fee_id: feeId,
    student_id: Number(student.student_id),
    student_name: txRecord.student_name,
    channel: channelRaw,
    reference_no: referenceNo,
    payer_phone: payerPhone,
    amount: appliedAmount,
    status: 'verified',
    auto_unlocked_results: autoUnlocked,
    verified_by: actorName,
    campus_id: targetCampusId,
    verified_at: nowIso,
  };
  verifications.unshift(verificationRecord);

  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: {
      ...st,
      fees,
      fee_transactions: transactions,
      mobile_money_verifications: verifications.slice(0, 500),
      ...(nextCampuses ? { campuses: nextCampuses } : {}),
      ...(resultLock && targetCampusId === primaryId ? { result_lock: resultLock } : {}),
    },
  });

  if (isPostgresConfigured()) {
    void recordSqlMobileMoneyPayment({
      verificationKey: verificationRecord.verification_id,
      feeId,
      studentId: Number(student.student_id),
      campusId: targetCampusId,
      channel: channelRaw,
      referenceNo,
      payerPhone,
      amount: appliedAmount,
      status: 'verified',
    }).catch(() => {});
  }
  broadcastSchoolEvent('fee_receipt', { status: 'verified', student_id: student.student_id, receipt_no: receiptNo, campus_id: targetCampusId });

  return res.json({
    success: true,
    fee: fees[feeIdx],
    transaction: txRecord,
    verification: verificationRecord,
    auto_unlocked_results: autoUnlocked,
    updated_at: nowIso,
    message: autoUnlocked
      ? `Payment of ${appliedAmount} verified! Fee balance cleared and withheld results unlocked automatically.`
      : `Payment of ${appliedAmount} verified and receipt ${receiptNo} issued.`,
  });
});

// Bursar / Finance Staff approval or rejection of queued parent/student Mobile Money claims
app.post('/api/node-finance/confirm-pending-momo', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  const role = String(user?.role || '');
  const isFinanceStaff =
    user && (LEADERSHIP_RESET_ROLES.includes(role) || hasServerStaffPrivilege(user, 'can_manage_finance'));
  if (!isFinanceStaff) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Finance staff authorization required.' });
  }

  const verificationId = String(req.body?.verification_id || '').trim();
  const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
  if (!verificationId) {
    return res.status(400).json({ success: false, message: 'verification_id is required.' });
  }

  const st = cachedEnvelope.state || {};
  const verifications: any[] = Array.isArray(st.mobile_money_verifications)
    ? [...st.mobile_money_verifications]
    : [];
  const vIdx = verifications.findIndex((v: any) => String(v.verification_id) === verificationId);
  if (vIdx === -1) {
    return res.status(404).json({ success: false, message: 'Mobile money claim not found.' });
  }
  const claim = verifications[vIdx];
  const primaryId = getPrimaryCampusId(st);
  const targetCampusId = getRecordTenantId(claim) || primaryId;
  if (!assertTenantAccess(user, targetCampusId)) {
    return res.status(403).json({ success: false, message: 'Forbidden: mobile money claim belongs to another school tenant.' });
  }
  if (claim.status !== 'pending_verification') {
    return res.status(409).json({ success: false, message: 'This claim has already been processed.' });
  }

  const nowIso = new Date().toISOString();
  const actorName = String(user.privileges?.full_name || user.username || 'Bursar');

  if (decision === 'reject') {
    verifications[vIdx] = {
      ...claim,
      status: 'rejected',
      verified_by: actorName,
      verified_at: nowIso,
    };
    writePersistedEnvelope({
      initialized: true,
      updated_at: nowIso,
      state: { ...st, mobile_money_verifications: verifications },
    });
    return res.json({ success: true, verification: verifications[vIdx], message: 'Mobile money claim rejected.' });
  }

  const fees: any[] = Array.isArray(st.fees) ? [...st.fees] : [];
  const students: any[] = Array.isArray(st.students) ? st.students : [];
  const transactions: any[] = Array.isArray(st.fee_transactions) ? [...st.fee_transactions] : [];
  const feeIdx = fees.findIndex((f: any) => Number(f.fee_id) === Number(claim.fee_id));
  if (feeIdx === -1) {
    return res.status(404).json({ success: false, message: 'Linked fee invoice not found.' });
  }
  const feeItem = fees[feeIdx];
  const student = students.find((s: any) => Number(s.student_id) === Number(claim.student_id));
  const finalCampusId = getRecordTenantId(student) || targetCampusId;
  const tenantSettings = overlayCampusSettingsForPull(st, finalCampusId);
  const appliedAmount = Number(claim.amount || 0);
  const nextPaid = Number(feeItem.paid_amount || 0) + appliedAmount;
  const nextStatus = nextPaid >= Number(feeItem.total_amount) ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
  const receiptNo = `RCPT-${new Date().getFullYear()}-${String(transactions.length + 101).padStart(4, '0')}`;

  fees[feeIdx] = {
    ...feeItem,
    paid_amount: nextPaid,
    status: nextStatus,
    receipt_no: receiptNo,
    payment_channel: claim.channel,
    reference_no: claim.reference_no,
    notes: `${claim.channel} confirmed by ${actorName} (${claim.payer_phone})`,
    updated_at: nowIso,
  };

  const txRecord = {
    transaction_id: `tx_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    fee_id: Number(claim.fee_id),
    student_id: Number(claim.student_id),
    student_name: claim.student_name,
    admission_no: String(student?.admission_no || ''),
    class_name: student?.class_name || '',
    invoice_title: String(feeItem.title || 'School Fees'),
    term: String(feeItem.term || tenantSettings.system_info?.current_term || st.system_info?.current_term || 'Term 2 2026'),
    amount: appliedAmount,
    currency_code: tenantSettings.finance_settings?.currency_code || st.finance_settings?.currency_code || 'ZMW',
    payment_channel: claim.channel,
    reference_no: claim.reference_no,
    payer_phone_or_account: claim.payer_phone,
    recorded_by: actorName,
    notes: 'Confirmed pending mobile money transaction',
    campus_id: finalCampusId,
    timestamp: nowIso,
  };
  transactions.unshift(txRecord);

  const studentOutstanding = fees
    .filter((f: any) => Number(f.student_id) === Number(claim.student_id))
    .reduce((sum: number, f: any) => sum + Math.max(0, Number(f.total_amount) - Number(f.paid_amount)), 0);

  let autoUnlocked = false;
  const rawResultLock = tenantSettings.result_lock || st.result_lock;
  const resultLock = rawResultLock ? { ...rawResultLock } : undefined;
  if (studentOutstanding <= 0.01 && resultLock) {
    const sid = Number(claim.student_id);
    if (resultLock.student_locks && resultLock.student_locks[sid]?.category === 'fee_balance') {
      const nextStudentLocks = { ...resultLock.student_locks };
      delete nextStudentLocks[sid];
      resultLock.student_locks = nextStudentLocks;
      autoUnlocked = true;
    }
    if (resultLock.term_student_locks && typeof resultLock.term_student_locks === 'object') {
      const nextTermStudentLocks = { ...resultLock.term_student_locks };
      for (const termKey of Object.keys(nextTermStudentLocks)) {
        const termMap = nextTermStudentLocks[termKey];
        if (termMap && termMap[sid]?.category === 'fee_balance') {
          const nextMap = { ...termMap };
          delete nextMap[sid];
          nextTermStudentLocks[termKey] = nextMap;
          autoUnlocked = true;
        }
      }
      resultLock.term_student_locks = nextTermStudentLocks;
    }
  }

  let nextCampuses = st.campuses;
  if (autoUnlocked && resultLock && Array.isArray(st.campuses)) {
    nextCampuses = st.campuses.map((c: any) =>
      String(c.campus_id) === String(finalCampusId) ? { ...c, result_lock: resultLock } : c
    );
  }

  verifications[vIdx] = {
    ...claim,
    status: 'verified',
    auto_unlocked_results: autoUnlocked,
    verified_by: actorName,
    verified_at: nowIso,
  };

  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: {
      ...st,
      fees,
      fee_transactions: transactions,
      mobile_money_verifications: verifications,
      ...(nextCampuses ? { campuses: nextCampuses } : {}),
      ...(resultLock && finalCampusId === primaryId ? { result_lock: resultLock } : {}),
    },
  });
  broadcastSchoolEvent('fee_receipt', { status: 'verified', student_id: claim.student_id, receipt_no: receiptNo, campus_id: finalCampusId });
  return res.json({
    success: true,
    fee: fees[feeIdx],
    transaction: txRecord,
    verification: verifications[vIdx],
    auto_unlocked_results: autoUnlocked,
    updated_at: nowIso,
    message: `Payment ${claim.reference_no} confirmed and receipt ${receiptNo} issued.`,
  });
});

app.get('/api/node-finance/quickbooks-status', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  const role = String(user?.role || '');
  const isFinanceStaff =
    user && (LEADERSHIP_RESET_ROLES.includes(role) || hasServerStaffPrivilege(user, 'can_manage_finance'));
  if (!isFinanceStaff) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Finance staff authorization required.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const reqCampus = typeof req.query.campus_id === 'string' ? req.query.campus_id.trim() : '';
  const effCampus = resolveEffectiveCampusId(user, reqCampus, primaryId);
  const storeKey = effCampus === 'ALL' ? primaryId : effCampus;
  const tenantTokens = quickbooksTokenStore.get(storeKey) || {};
  const clientId = String(process.env.QUICKBOOKS_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.QUICKBOOKS_CLIENT_SECRET || '').trim();
  const realmId = String(tenantTokens.realmId || (storeKey === primaryId ? process.env.QUICKBOOKS_REALM_ID : '') || '').trim();
  const configured = Boolean(clientId && clientSecret);
  return res.json({
    success: true,
    configured,
    connected: Boolean(tenantTokens.accessToken && realmId),
    realm_id_masked: realmId ? `...${realmId.slice(-4)}` : null,
    mode: tenantTokens.accessToken && realmId ? 'oauth2_connected' : configured ? 'oauth2_api_ready' : 'journal_export_mode',
  });
});

// Server-side in-memory QuickBooks OAuth token vault keyed by campus_id (never exported via sync/pull)
type QuickBooksTokenEntry = {
  accessToken?: string;
  refreshToken?: string;
  realmId?: string;
  expiresAt?: number;
};
const quickbooksTokenStore = new Map<string, QuickBooksTokenEntry>();

function verifyTimingSafeSecret(provided: string, expected: string): boolean {
  if (!expected) return false;
  const a = Buffer.from(provided || '', 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

app.get('/api/node-finance/zra-status', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  const role = String(user?.role || '');
  const isFinanceStaff =
    user && (LEADERSHIP_RESET_ROLES.includes(role) || hasServerStaffPrivilege(user, 'can_manage_finance'));
  if (!isFinanceStaff) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Finance authorization required.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const reqCampus = typeof req.query.campus_id === 'string' ? req.query.campus_id.trim() : '';
  const effCampus = resolveEffectiveCampusId(user, reqCampus, primaryId);
  const tenantFin = overlayCampusSettingsForPull(st, effCampus).finance_settings || st.finance_settings || {};
  const vsdcUrl = String(process.env.ZRA_VSDC_URL || '').trim();
  const tpin = String(process.env.ZRA_TPIN || tenantFin?.zra_tpin || '').trim();
  const branchId = String(process.env.ZRA_BRANCH_ID || tenantFin?.zra_branch_id || '000').trim();
  const deviceSerial = String(process.env.ZRA_DEVICE_SERIAL || tenantFin?.zra_device_serial || 'VSDC-RYN-001').trim();
  const configured = Boolean(vsdcUrl && isSafeExternalWebhookUrl(vsdcUrl) && tpin);
  return res.json({
    success: true,
    configured,
    tpin,
    branch_id: branchId,
    device_serial: deviceSerial,
    mode: configured ? 'live_vsdc' : 'sandbox_preview',
  });
});

app.post('/api/node-finance/zra-fiscalize', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  const role = String(user?.role || '');
  const isFinanceStaff =
    user && (LEADERSHIP_RESET_ROLES.includes(role) || hasServerStaffPrivilege(user, 'can_manage_finance'));
  if (!isFinanceStaff) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Finance authorization required to issue ZRA fiscal invoices.' });
  }

  const body = req.body || {};
  const lines = Array.isArray(body.lines) ? body.lines : [];
  if (lines.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one invoice line item is required for ZRA fiscalization.' });
  }

  const breakdown = computeZraTaxBreakdown(
    lines.map((l: any) => ({
      amount_zmw: Number(l?.amount_zmw) || 0,
      tax_category: l?.tax_category,
    }))
  );
  if (breakdown.total_zmw <= 0) {
    return res.status(400).json({ success: false, message: 'Total invoice amount must be greater than zero.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const resolvedCampus = resolveEffectiveCampusId(user, body.campus_id, primaryId);
  const stampedCampus = resolvedCampus === 'ALL' ? primaryId : resolvedCampus;
  const stSettings = overlayCampusSettingsForPull(st, stampedCampus).finance_settings || st.finance_settings || {};
  const tpin = String(process.env.ZRA_TPIN || body.tpin || stSettings.zra_tpin || '1000000000').trim().slice(0, 20);
  const branchId = String(process.env.ZRA_BRANCH_ID || body.branch_id || stSettings.zra_branch_id || '000').trim().slice(0, 10);
  const deviceSerial = String(process.env.ZRA_DEVICE_SERIAL || body.device_serial || stSettings.zra_device_serial || 'VSDC-RYN-001').trim().slice(0, 40);
  const vsdcUrl = String(process.env.ZRA_VSDC_URL || '').trim();
  const nowIso = new Date().toISOString();
  const existingInvoices: any[] = Array.isArray(st.zra_fiscal_invoices)
    ? [...st.zra_fiscal_invoices]
    : [];

  let zraReceiptNo = `ZRA-${branchId}-${Date.now().toString().slice(-6)}`;
  let fiscalSignature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`zra:${tpin}:${branchId}:${zraReceiptNo}:${breakdown.total_zmw}`)
    .digest('hex')
    .slice(0, 32)
    .toUpperCase();
  let qrUrl = `https://portal.zra.org.zm/verify?tpin=${encodeURIComponent(tpin)}&bhf=${encodeURIComponent(branchId)}&rcpt=${encodeURIComponent(zraReceiptNo)}&sig=${encodeURIComponent(fiscalSignature)}`;
  let transmissionMode: 'live_vsdc' | 'sandbox_preview' = 'sandbox_preview';

  if (vsdcUrl && isSafeExternalWebhookUrl(vsdcUrl)) {
    try {
      const resp = await fetch(vsdcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tpin,
          bhfId: branchId,
          dvcSrlNo: deviceSerial,
          custNm: String(body.customer_name || 'Walk-in').slice(0, 120),
          custTpin: body.customer_tpin ? String(body.customer_tpin).slice(0, 20) : undefined,
          totAmt: breakdown.total_zmw,
          totTaxAmt: breakdown.vat_amount_zmw,
          itemList: lines.slice(0, 100),
          taxSummary: breakdown.tax_summary,
        }),
      });
      if (resp.ok) {
        const data: any = await resp.json().catch(() => ({}));
        if (data?.rcptNo || data?.receiptNo) zraReceiptNo = String(data.rcptNo || data.receiptNo);
        if (data?.intrlData || data?.signature) fiscalSignature = String(data.intrlData || data.signature);
        if (data?.qrCodeUrl) qrUrl = String(data.qrCodeUrl);
        transmissionMode = 'live_vsdc';
      }
    } catch {
      // Keep local signed fallback queue notice if VSDC unreachable
    }
  }

  const invoice = {
    fiscal_id: `zra_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    source_type: body.source_type === 'pos_sale' || body.source_type === 'manual_invoice' ? body.source_type : 'fee_transaction',
    source_id: String(body.source_id || ''),
    customer_name: String(body.customer_name || 'Walk-in Customer').trim().slice(0, 120),
    customer_tpin: body.customer_tpin ? String(body.customer_tpin).trim().slice(0, 20) : undefined,
    tpin,
    branch_id: branchId,
    device_serial: deviceSerial,
    zra_receipt_no: zraReceiptNo,
    fiscal_signature: fiscalSignature,
    qr_verification_url: qrUrl,
    subtotal_zmw: breakdown.subtotal_zmw,
    vat_amount_zmw: breakdown.vat_amount_zmw,
    total_zmw: breakdown.total_zmw,
    tax_summary: breakdown.tax_summary,
    transmission_mode: transmissionMode,
    status: 'fiscalized' as const,
    issued_at: nowIso,
    issued_by: String(user.privileges?.full_name || user.username || 'Finance'),
    campus_id: stampedCampus,
    updated_at: nowIso,
  };

  existingInvoices.unshift(invoice);
  const posSales: any[] = Array.isArray(st.pos_sales) ? [...st.pos_sales] : [];
  if (invoice.source_type === 'pos_sale' && invoice.source_id) {
    const pIdx = posSales.findIndex((p: any) => p.sale_id === invoice.source_id && assertTenantAccess(user, p.campus_id || primaryId));
    if (pIdx !== -1) {
      posSales[pIdx] = {
        ...posSales[pIdx],
        zra_invoice_id: invoice.fiscal_id,
        zra_receipt_no: invoice.zra_receipt_no,
        updated_at: nowIso,
      };
    }
  }

  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: {
      ...cachedEnvelope.state,
      zra_fiscal_invoices: existingInvoices.slice(0, 1000),
      pos_sales: posSales,
    },
  });

  return res.json({
    success: true,
    invoice,
    message:
      transmissionMode === 'live_vsdc'
        ? `Fiscalized live with ZRA VSDC (${zraReceiptNo}).`
        : `Generated signed ZRA Smart Invoice preview (${zraReceiptNo}). Set ZRA_VSDC_URL and ZRA_TPIN to transmit to live ZRA VSDC.`,
  });
});

app.get('/api/node-finance/quickbooks/connect', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  const role = String(user?.role || '');
  const isFinanceStaff =
    user && (LEADERSHIP_RESET_ROLES.includes(role) || hasServerStaffPrivilege(user, 'can_manage_finance'));
  if (!isFinanceStaff) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Finance authorization required.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const reqCampus = typeof req.query.campus_id === 'string' ? req.query.campus_id.trim() : '';
  const effCampus = resolveEffectiveCampusId(user, reqCampus, primaryId);
  const storeKey = effCampus === 'ALL' ? primaryId : effCampus;
  const tenantTokens = quickbooksTokenStore.get(storeKey) || {};

  const clientId = String(process.env.QUICKBOOKS_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.QUICKBOOKS_CLIENT_SECRET || '').trim();
  const appUrl = String(process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  const redirectUri = String(process.env.QUICKBOOKS_REDIRECT_URI || `${appUrl}/api/node-finance/quickbooks/callback`).trim();
  if (!clientId || !clientSecret) {
    return res.json({
      success: true,
      configured: false,
      connected: false,
      message: 'Configure QUICKBOOKS_CLIENT_ID and QUICKBOOKS_CLIENT_SECRET in environment secrets to enable live Intuit OAuth 2.0.',
    });
  }

  const safeCampusState = storeKey.replace(/[:.]/g, '_');
  const rawState = `${user.id}:${safeCampusState}:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(`qb:${rawState}`).digest('hex').slice(0, 24);
  const stateToken = `${rawState}.${sig}`;
  const authUrl = new URL('https://appcenter.intuit.com/connect/oauth2');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('scope', 'com.intuit.quickbooks.accounting');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', stateToken);

  return res.json({
    success: true,
    configured: true,
    connected: Boolean(tenantTokens.accessToken && tenantTokens.realmId),
    realm_id: tenantTokens.realmId,
    authorize_url: authUrl.toString(),
  });
});

app.get('/api/node-finance/quickbooks/callback', async (req, res) => {
  const code = String(req.query.code || '').trim();
  const realmId = String(req.query.realmId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const stateToken = String(req.query.state || '').trim();
  const dotIdx = stateToken.lastIndexOf('.');
  if (!code || !realmId || dotIdx <= 0) {
    return res.status(400).send('Invalid QuickBooks callback parameters.');
  }
  const rawState = stateToken.slice(0, dotIdx);
  const sig = stateToken.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(`qb:${rawState}`).digest('hex').slice(0, 24);
  if (!verifyTimingSafeSecret(sig, expectedSig)) {
    return res.status(403).send('Invalid QuickBooks OAuth state signature.');
  }
  const stateParts = rawState.split(':');
  const primaryId = getPrimaryCampusId(cachedEnvelope.state);
  const callbackCampusId = stateParts.length >= 4 ? stateParts[1] : primaryId;
  const issuedAtMs = Number(stateParts.length >= 4 ? stateParts[2] : stateParts[1] || 0);
  if (!issuedAtMs || Date.now() - issuedAtMs > 15 * 60 * 1000) {
    return res.status(403).send('QuickBooks OAuth state token has expired. Please restart connection.');
  }

  const clientId = String(process.env.QUICKBOOKS_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.QUICKBOOKS_CLIENT_SECRET || '').trim();
  const appUrl = String(process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  const redirectUri = String(process.env.QUICKBOOKS_REDIRECT_URI || `${appUrl}/api/node-finance/quickbooks/callback`).trim();
  if (!clientId || !clientSecret) {
    return res.status(500).send('QuickBooks OAuth credentials are not configured on server.');
  }

  try {
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenRes = await fetch('https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }).toString(),
    });
    if (!tokenRes.ok) {
      return res.status(502).send('Failed to exchange QuickBooks authorization code.');
    }
    const tokenData: any = await tokenRes.json();
    quickbooksTokenStore.set(callbackCampusId, {
      accessToken: String(tokenData.access_token || ''),
      refreshToken: String(tokenData.refresh_token || ''),
      realmId,
      expiresAt: Date.now() + (Number(tokenData.expires_in) || 3600) * 1000,
    });

    const nowIso = new Date().toISOString();
    const prevSt = cachedEnvelope.state || {};
    const nextCampuses = Array.isArray(prevSt.campuses)
      ? prevSt.campuses.map((c: any) =>
          String(c.campus_id) === String(callbackCampusId)
            ? {
                ...c,
                finance_settings: {
                  ...(c.finance_settings || {}),
                  quickbooks_connected_realm_id: realmId,
                  quickbooks_oauth_connected_at: nowIso,
                },
              }
            : c
        )
      : prevSt.campuses;

    writePersistedEnvelope({
      initialized: true,
      updated_at: nowIso,
      state: {
        ...prevSt,
        ...(nextCampuses ? { campuses: nextCampuses } : {}),
        ...(callbackCampusId === primaryId
          ? {
              finance_settings: {
                ...(prevSt.finance_settings || {}),
                quickbooks_connected_realm_id: realmId,
                quickbooks_oauth_connected_at: nowIso,
              },
            }
          : {}),
      },
    });
    const safeRealm = JSON.stringify(realmId);
    return res.send(
      `<!doctype html><html><body><p>QuickBooks Online connected. You may close this window.</p><script>if(window.opener){window.opener.postMessage({type:'qb_oauth_connected',realmId:${safeRealm}},window.location.origin);}window.close();</script></body></html>`
    );
  } catch {
    return res.status(502).send('QuickBooks OAuth exchange encountered a network error.');
  }
});

app.post('/api/node-finance/quickbooks/push', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  const role = String(user?.role || '');
  const isFinanceStaff =
    user && (LEADERSHIP_RESET_ROLES.includes(role) || hasServerStaffPrivilege(user, 'can_manage_finance'));
  if (!isFinanceStaff) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Finance authorization required.' });
  }

  const lines = Array.isArray(req.body?.lines) ? req.body.lines : [];
  if (lines.length < 2) {
    return res.status(400).json({ success: false, message: 'Balanced Debit and Credit journal lines are required.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const effCampus = resolveEffectiveCampusId(user, req.body?.campus_id, primaryId);
  const storeKey = effCampus === 'ALL' ? primaryId : effCampus;
  const tenantTokens = quickbooksTokenStore.get(storeKey) || {};

  const realmId = String(tenantTokens.realmId || (storeKey === primaryId ? process.env.QUICKBOOKS_REALM_ID : '') || '').trim();
  const accessToken = tenantTokens.accessToken;
  if (!accessToken || !realmId) {
    return res.json({
      success: false,
      mode: 'unconnected',
      message: 'Connect QuickBooks Online via OAuth 2.0 first (or configure QUICKBOOKS_CLIENT_ID/SECRET and click Connect QuickBooks).',
    });
  }

  try {
    const qbRes = await fetch(`https://quickbooks.api.intuit.com/v3/company/${encodeURIComponent(realmId)}/journalentry`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        TxnDate: String(req.body?.txn_date || new Date().toISOString().split('T')[0]),
        PrivateNote: String(req.body?.private_note || 'RYN School Finance Journal Push').slice(0, 400),
        Line: lines.slice(0, 100).map((l: any, i: number) => ({
          Id: String(i + 1),
          Description: String(l.description || 'School Transaction').slice(0, 200),
          Amount: Math.abs(Number(l.amount) || 0),
          DetailType: 'JournalEntryLineDetail',
          JournalEntryLineDetail: {
            PostingType: l.posting_type === 'Credit' ? 'Credit' : 'Debit',
            AccountRef: { name: String(l.account_name || 'School Fees Income').slice(0, 100) },
          },
        })),
      }),
    });
    if (!qbRes.ok) {
      return res.json({
        success: false,
        mode: 'api_error',
        message: `QuickBooks API returned HTTP ${qbRes.status}. Verify Chart of Accounts mapping and OAuth token.`,
      });
    }
    const qbData: any = await qbRes.json().catch(() => ({}));
    return res.json({
      success: true,
      mode: 'live_api_pushed',
      qb_doc_id: String(qbData?.JournalEntry?.Id || `QB-${Date.now()}`),
      message: 'Balanced journal entries pushed directly to QuickBooks Online.',
    });
  } catch {
    return res.json({
      success: false,
      mode: 'network_error',
      message: 'Failed to reach Intuit QuickBooks API.',
    });
  }
});

app.post('/api/node-finance/momo-stk-push', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Login required to initiate Mobile Money STK Push.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  if (req.body?.student_id) {
    const stu = (st.students || []).find((s: any) => Number(s.student_id) === Number(req.body.student_id));
    if (stu && !assertTenantAccess(user, getRecordTenantId(stu) || primaryId)) {
      return res.status(403).json({ success: false, message: 'Forbidden: student belongs to another school tenant.' });
    }
    if (String(user.role || '') === 'student' && stu && Number(stu.user_id) !== Number(user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: cannot initiate STK push for another student.' });
    }
    if (String(user.role || '') === 'parent' && stu && Number(stu.parent_id) !== Number(user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: student is not linked to your parent account.' });
    }
  }
  const channel = String(req.body?.channel || 'MTN Mobile Money');
  const phone = String(req.body?.phone_number || '').replace(/[^\d+]/g, '').slice(0, 20);
  const amount = Number(req.body?.amount) || 0;
  if (phone.replace(/\D/g, '').length < 9 || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Valid Zambian Mobile Money number and positive ZMW amount required.' });
  }

  const refNo = `STK-${channel.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`;
  const stkUrl = String(process.env.MOMO_STK_PUSH_URL || '').trim();
  const apiKey = String(process.env.MOMO_API_KEY || '').trim();
  let mode: 'dispatched' | 'queued_preview' = 'queued_preview';

  if (stkUrl && isSafeExternalWebhookUrl(stkUrl)) {
    try {
      const resp = await fetch(stkUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          channel,
          phone_number: phone,
          amount,
          currency: 'ZMW',
          reference_no: refNo,
          student_id: req.body?.student_id,
          fee_id: req.body?.fee_id,
        }),
      });
      if (resp.ok) mode = 'dispatched';
    } catch {
      // Fallback to pending MoMo verification queue
    }
  }

  return res.json({
    success: true,
    status: mode,
    reference_no: refNo,
    message:
      mode === 'dispatched'
        ? `STK PIN prompt sent to ${phone} via ${channel} (${refNo}).`
        : `STK request queued (${refNo}). Enter transaction ID once confirmed, or set MOMO_STK_PUSH_URL for live USSD PIN push.`,
  });
});

app.post('/api/node-communication/send-whatsapp', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authorization required for WhatsApp broadcasts.' });
  }
  const title = String(req.body?.title || '').trim().slice(0, 140);
  const recipientGroup = String(req.body?.recipient_group || 'Parents').trim().slice(0, 80);
  const messageBody = String(req.body?.message_body || '').trim().slice(0, 1600);
  const templateName = req.body?.template_name ? String(req.body.template_name).trim().slice(0, 80) : undefined;
  const phones = (Array.isArray(req.body?.recipient_phones) ? req.body.recipient_phones : [])
    .map((p: any) => String(p || '').replace(/[^\d+]/g, '').slice(0, 20))
    .filter((p: string) => p.replace(/\D/g, '').length >= 9)
    .slice(0, 250);

  if (!title || !messageBody || phones.length === 0) {
    return res.status(400).json({ success: false, message: 'Title, message body, and at least one valid phone number are required.' });
  }

  const waToken = String(process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const waPhoneId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  let deliveredCount = 0;
  let providerMode: 'meta_cloud_api' | 'preview_queue' = 'preview_queue';

  if (waToken && waPhoneId) {
    providerMode = 'meta_cloud_api';
    for (const rawPhone of phones.slice(0, 50)) {
      const normalized = rawPhone.replace(/\D/g, '').replace(/^0/, '260');
      try {
        const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalized,
            type: 'text',
            text: { body: messageBody },
          }),
        });
        if (resp.ok) deliveredCount++;
      } catch {
        // Count remaining failures naturally
      }
    }
  }

  const nowIso = new Date().toISOString();
  const primaryId = getPrimaryCampusId(cachedEnvelope.state);
  const resolvedCampus = resolveEffectiveCampusId(user, req.body?.campus_id, primaryId);
  const stampedCampus = resolvedCampus === 'ALL' ? primaryId : resolvedCampus;
  const campaign = {
    campaign_id: `wa_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    title,
    recipient_group: recipientGroup,
    recipient_phones: phones,
    recipient_count: phones.length,
    message_body: messageBody,
    template_name: templateName,
    provider_mode: providerMode,
    status:
      providerMode === 'preview_queue'
        ? 'queued'
        : deliveredCount === phones.length
        ? 'sent'
        : 'partial_failed',
    delivered_count: providerMode === 'meta_cloud_api' ? deliveredCount : 0,
    sent_by: String(user.privileges?.full_name || user.username || 'Staff'),
    campus_id: stampedCampus,
    sent_at: nowIso,
    updated_at: nowIso,
  };

  const list: any[] = Array.isArray(cachedEnvelope.state.whatsapp_campaigns)
    ? [...cachedEnvelope.state.whatsapp_campaigns]
    : [];
  list.unshift(campaign);
  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: {
      ...cachedEnvelope.state,
      whatsapp_campaigns: list.slice(0, 300),
    },
  });

  return res.json({
    success: true,
    campaign,
    provider_mode: providerMode,
    message:
      providerMode === 'meta_cloud_api'
        ? `Sent WhatsApp message to ${deliveredCount}/${phones.length} recipient(s) via Meta Cloud API.`
        : 'WhatsApp broadcast logged in queue. Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID for live WhatsApp delivery.',
  });
});

app.post('/api/node-gate/hardware-attendance', async (req, res) => {
  await ensureSqlHydrated();
  const secret = String(process.env.BIOMETRIC_WEBHOOK_SECRET || '').trim();
  const headerSecret = String(req.headers['x-webhook-secret'] || '').trim();
  const user = getAuthenticatedNodeUser(req);
  const authorizedBySession = Boolean(user && STAFF_ROLES.includes(String(user.role || '')));
  const authorizedBySecret = Boolean(secret && verifyTimingSafeSecret(headerSecret, secret));
  if (!authorizedBySession && !authorizedBySecret) {
    return res.status(401).json({ success: false, message: 'Staff session or valid biometric webhook secret required.' });
  }

  const identifier = String(req.body?.identifier || req.body?.rfid_uid || req.body?.admission_no || '').trim();
  if (!identifier) {
    return res.status(400).json({ success: false, message: 'RFID UID or Admission Number is required.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const reqCampus = req.body?.campus_id ? normalizeTenantId(String(req.body.campus_id)) : '';
  const effectiveCampusId = authorizedBySession && user
    ? resolveEffectiveCampusId(user, reqCampus, primaryId)
    : (reqCampus || 'ALL');
  const students: any[] = filterRecordsStrictlyByTenant(
    Array.isArray(st.students) ? st.students : [],
    effectiveCampusId,
    { allowUnassigned }
  );
  const stu = matchStudentByIdentifier(students, identifier);
  const nowIso = new Date().toISOString();
  const today = nowIso.split('T')[0];
  const derivedStatus = req.body?.status === 'late' ? 'late' : 'present';
  const attendanceArr: any[] = Array.isArray(st.attendance) ? [...st.attendance] : [];
  const eventsArr: any[] = Array.isArray(st.hardware_attendance_events) ? [...st.hardware_attendance_events] : [];
  const eventCampusId = stu?.campus_id || (effectiveCampusId === 'ALL' ? primaryId : effectiveCampusId);
  const tenantOverlay = overlayCampusSettingsForPull(st, eventCampusId);

  if (stu) {
    const idx = attendanceArr.findIndex((a: any) => Number(a.student_id) === Number(stu.student_id) && a.date === today);
    if (idx !== -1) {
      attendanceArr[idx] = { ...attendanceArr[idx], status: derivedStatus, updated_at: nowIso };
    } else {
      const nextId = Math.max(0, ...attendanceArr.map((a: any) => Number(a.attendance_id) || 0)) + 1;
      attendanceArr.push({
        attendance_id: nextId,
        student_id: Number(stu.student_id),
        date: today,
        status: derivedStatus,
        remarks: `${String(req.body?.source || 'Biometric Terminal')} (${String(req.body?.device_id || 'GATE-01')})`,
        term: tenantOverlay.system_info?.current_term || st.system_info?.current_term || 'Term 1',
        academic_year: tenantOverlay.system_info?.academic_year || st.system_info?.academic_year || '2026',
        campus_id: eventCampusId,
      });
    }
  }

  const event = {
    event_id: `hwe_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    source: String(req.body?.source || 'Biometric Terminal').slice(0, 40),
    device_id: String(req.body?.device_id || 'GATE-01').slice(0, 40),
    identifier,
    student_id: stu ? Number(stu.student_id) : undefined,
    student_name: stu ? `${stu.first_name} ${stu.last_name}`.trim() : undefined,
    admission_no: stu?.admission_no,
    status_recorded: derivedStatus,
    matched: Boolean(stu),
    timestamp: nowIso,
    campus_id: eventCampusId,
    updated_at: nowIso,
  };
  eventsArr.unshift(event);

  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: {
      ...st,
      attendance: attendanceArr,
      hardware_attendance_events: eventsArr.slice(0, 300),
    },
  });
  broadcastSchoolEvent('attendance_tap', { matched: Boolean(stu), student_id: stu?.student_id, campus_id: eventCampusId });
  return res.json({
    success: true,
    matched: Boolean(stu),
    event,
    message: stu ? `Marked ${event.student_name} ${derivedStatus.toUpperCase()}.` : `Unmatched identifier "${identifier}".`,
  });
});

app.post('/api/node-transport/gps-ping', async (req, res) => {
  await ensureSqlHydrated();
  const secret = String(process.env.GPS_TELEMATICS_SECRET || '').trim();
  const headerSecret = String(req.headers['x-webhook-secret'] || '').trim();
  const user = getAuthenticatedNodeUser(req);
  const authorizedBySession = Boolean(user && STAFF_ROLES.includes(String(user.role || '')));
  const authorizedBySecret = Boolean(secret && verifyTimingSafeSecret(headerSecret, secret));
  if (!authorizedBySession && !authorizedBySecret) {
    return res.status(401).json({ success: false, message: 'Staff session or valid GPS telematics secret required.' });
  }

  const vehicleId = String(req.body?.vehicle_id || '').trim();
  const latitude = Number(req.body?.latitude);
  const longitude = Number(req.body?.longitude);
  if (!vehicleId || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return res.status(400).json({ success: false, message: 'vehicle_id, latitude, and longitude are required.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const effectiveCampusId = authorizedBySession && user
    ? resolveEffectiveCampusId(user, req.body?.campus_id, primaryId)
    : (req.body?.campus_id ? normalizeTenantId(String(req.body.campus_id)) : 'ALL');
  const scopedVehicles = filterRecordsStrictlyByTenant<any>(st.vehicles || [], effectiveCampusId, { allowUnassigned });
  const veh = scopedVehicles.find(
    (v: any) => String(v.vehicle_id) === vehicleId || String(v.plate_number || '').toUpperCase() === vehicleId.toUpperCase()
  );
  if (authorizedBySession && user && !veh && (st.vehicles || []).some((v: any) => String(v.vehicle_id) === vehicleId || String(v.plate_number || '').toUpperCase() === vehicleId.toUpperCase())) {
    return res.status(403).json({ success: false, message: 'Forbidden: vehicle belongs to another school tenant.' });
  }
  const route = veh ? (st.routes || []).find((r: any) => r.route_id === veh.assigned_route_id) : undefined;
  const nowIso = new Date().toISOString();
  const stampedCampus = veh?.campus_id || (effectiveCampusId === 'ALL' ? primaryId : effectiveCampusId);
  const ping = {
    ping_id: `gps_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    vehicle_id: veh ? veh.vehicle_id : vehicleId,
    registration_number: veh ? veh.plate_number : vehicleId,
    route_name: route?.route_name,
    latitude,
    longitude,
    speed_kmh: Math.max(0, Number(req.body?.speed_kmh) || 0),
    status: String(req.body?.status || 'En Route').slice(0, 40),
    driver_note: req.body?.driver_note ? String(req.body.driver_note).slice(0, 140) : undefined,
    recorded_at: nowIso,
    campus_id: stampedCampus,
    updated_at: nowIso,
  };
  const pings: any[] = Array.isArray(st.transport_gps_pings) ? [...st.transport_gps_pings] : [];
  pings.unshift(ping);
  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: {
      ...st,
      transport_gps_pings: pings.slice(0, 200),
    },
  });
  return res.json({ success: true, ping });
});

app.post('/api/node-ussd/callback', async (req, res) => {
  await ensureSqlHydrated();
  const secret = String(process.env.USSD_WEBHOOK_SECRET || '').trim();
  if (secret) {
    const headerSecret = String(req.headers['x-webhook-secret'] || req.headers['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
    if (!verifyTimingSafeSecret(headerSecret, secret)) {
      return res.status(401).type('text/plain').send('END Unauthorized USSD gateway');
    }
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const phoneNumber = String(req.body?.phoneNumber || req.body?.msisdn || '').trim();
  const text = String(req.body?.text || '').trim();
  const sessionId = String(req.body?.sessionId || `ussd_${Date.now()}`).trim();
  const serviceCode = String(req.body?.serviceCode || process.env.USSD_SERVICE_CODE || '*384*796#').trim();
  const cleanDigits = phoneNumber.replace(/\D/g, '').slice(-9);
  const reqCampus = req.body?.campus_id ? normalizeTenantId(String(req.body.campus_id)) : '';
  const allStudents = Array.isArray(st.students) ? st.students.filter((s: any) => !s?._deleted) : [];
  const matchedStu = cleanDigits
    ? allStudents.find((s: any) =>
        [s.parent_phone, s.guardian_phone, s.phone].some((p) => String(p || '').replace(/\D/g, '').endsWith(cleanDigits))
      )
    : undefined;
  const resolvedCampus = reqCampus || (matchedStu ? (getRecordTenantId(matchedStu) || primaryId) : primaryId);
  const overlay = overlayCampusSettingsForPull(st, resolvedCampus);
  const scopeUssd = (arr: any) =>
    reqCampus || matchedStu
      ? filterRecordsStrictlyByTenant(arr, resolvedCampus, { allowUnassigned })
      : (Array.isArray(arr) ? arr : []);

  const result = processUssdParentMenu(
    { phoneNumber, text },
    {
      schoolName: overlay.system_info?.school_name || st.system_info?.school_name || 'RYN School',
      currencySymbol: overlay.finance_settings?.currency_symbol || overlay.system_info?.currency_symbol || 'K',
      students: scopeUssd(st.students),
      fees: scopeUssd(st.fees),
      exams: scopeUssd(st.exams),
      examMarks: scopeUssd(st.exam_marks),
      attendance: scopeUssd(st.attendance),
    }
  );
  const logs: any[] = Array.isArray(st.ussd_session_logs) ? [...st.ussd_session_logs] : [];
  logs.unshift({
    session_id: sessionId,
    phone_number: phoneNumber,
    service_code: serviceCode,
    input_text: text,
    response_text: result.responseText,
    student_admission_no: result.matchedAdmissionNo,
    campus_id: resolvedCampus,
    created_at: new Date().toISOString(),
  });
  writePersistedEnvelope({
    initialized: true,
    updated_at: new Date().toISOString(),
    state: {
      ...st,
      ussd_session_logs: logs.slice(0, 100),
    },
  });
  return res.type('text/plain').send(result.responseText);
});

app.post('/api/node-ussd/preview-simulate', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authorization required.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const effectiveCampusId = resolveEffectiveCampusId(user, req.body?.campus_id, primaryId);
  const overlay = overlayCampusSettingsForPull(st, effectiveCampusId);
  const scopeSim = (arr: any) =>
    filterRecordsStrictlyByTenant(Array.isArray(arr) ? arr : [], effectiveCampusId, { allowUnassigned });

  const result = processUssdParentMenu(
    {
      phoneNumber: String(req.body?.phoneNumber || ''),
      text: String(req.body?.text || ''),
    },
    {
      schoolName: overlay.system_info?.school_name || st.system_info?.school_name || 'RYN School',
      currencySymbol: overlay.finance_settings?.currency_symbol || overlay.system_info?.currency_symbol || 'K',
      students: scopeSim(st.students),
      fees: scopeSim(st.fees),
      exams: scopeSim(st.exams),
      examMarks: scopeSim(st.exam_marks),
      attendance: scopeSim(st.attendance),
    }
  );
  return res.json({ success: true, ...result });
});

// Server-Authoritative CBT Exam Start (locks start time & timer window)
app.post('/api/node-exam/start', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || user.role !== 'student') {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Student session required.' });
  }
  const examId = String(req.body?.exam_id || '').trim();
  if (!examId) {
    return res.status(400).json({ success: false, message: 'exam_id is required.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const student = (st.students || []).find(
    (s: any) =>
      (user.student_id != null && Number(s.student_id) === Number(user.student_id)) ||
      (s.user_id != null && Number(s.user_id) === Number(user.id))
  );
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student profile not found.' });
  }
  const exam = (st.online_exams || []).find((e: any) => String(e.exam_id) === examId && !e._deleted);
  if (!exam) {
    return res.status(404).json({ success: false, message: 'Online exam not found.' });
  }
  if (!assertTenantAccess(user, exam.campus_id || primaryId) || !assertTenantAccess(user, student.campus_id || primaryId)) {
    return res.status(403).json({ success: false, message: 'Forbidden: exam belongs to another school tenant.' });
  }
  if (exam.class_id && Number(exam.class_id) > 0 && Number(exam.class_id) !== Number(student.class_id)) {
    return res.status(403).json({ success: false, message: 'This exam is assigned to another class.' });
  }

  const sessions: Record<string, any> =
    st.online_exam_sessions && typeof st.online_exam_sessions === 'object' ? { ...st.online_exam_sessions } : {};
  const sessKey = `${examId}::${student.student_id}`;
  const durationMinutes = Math.max(1, Number(exam.duration_minutes || 30));
  if (!sessions[sessKey]) {
    const startedMs = Date.now();
    sessions[sessKey] = {
      exam_id: examId,
      student_id: Number(student.student_id),
      started_at: new Date(startedMs).toISOString(),
      expires_at: new Date(startedMs + durationMinutes * 60 * 1000).toISOString(),
    };
    writePersistedEnvelope({
      initialized: true,
      updated_at: new Date().toISOString(),
      state: { ...st, online_exam_sessions: sessions },
    });
  }
  const sess = sessions[sessKey];
  const remainingSeconds = Math.max(0, Math.round((Date.parse(sess.expires_at) - Date.now()) / 1000));
  return res.json({
    success: true,
    started_at: sess.started_at,
    expires_at: sess.expires_at,
    remaining_seconds: remainingSeconds,
  });
});

// Server-Authoritative CBT Exam Submit (grades objective questions & verifies timer)
app.post('/api/node-exam/submit', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || user.role !== 'student') {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Student session required.' });
  }
  const examId = String(req.body?.exam_id || '').trim();
  const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
  if (!examId) {
    return res.status(400).json({ success: false, message: 'exam_id is required.' });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const student = (st.students || []).find(
    (s: any) =>
      (user.student_id != null && Number(s.student_id) === Number(user.student_id)) ||
      (s.user_id != null && Number(s.user_id) === Number(user.id))
  );
  if (!student) {
    return res.status(404).json({ success: false, message: 'Student profile not found.' });
  }
  const exam = (st.online_exams || []).find((e: any) => String(e.exam_id) === examId && !e._deleted);
  if (!exam) {
    return res.status(404).json({ success: false, message: 'Online exam not found.' });
  }
  if (!assertTenantAccess(user, exam.campus_id || primaryId) || !assertTenantAccess(user, student.campus_id || primaryId)) {
    return res.status(403).json({ success: false, message: 'Forbidden: exam belongs to another school tenant.' });
  }

  const sessions: Record<string, any> = st.online_exam_sessions || {};
  const sess = sessions[`${examId}::${student.student_id}`];
  const nowIso = new Date().toISOString();
  const timerCheck = isExamSubmissionWithinWindow(sess?.started_at, Number(exam.duration_minutes || 30), nowIso, 60);
  const graded = gradeCbtSubmissionServerSide(exam, answers);

  const stampedCampus = getRecordTenantId(student) || getRecordTenantId(exam) || primaryId;
  const submissionRecord = {
    submission_id: String(req.body?.submission_id || `sub_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`),
    exam_id: examId,
    student_id: Number(student.student_id),
    student_name: `${student.first_name || ''} ${student.last_name || ''}`.trim() || String(user.username),
    admission_no: String(student.admission_no || ''),
    submitted_at: nowIso,
    answers: graded.graded_answers,
    auto_graded_score: graded.auto_graded_score,
    total_score: graded.total_score,
    total_possible: graded.total_possible,
    percentage: graded.percentage,
    grading_status: graded.grading_status,
    time_spent_seconds: timerCheck.elapsedSeconds || Number(req.body?.time_spent_seconds || 0),
    tab_switch_count: Number(req.body?.tab_switch_count || 0),
    server_graded: true,
    within_time_window: timerCheck.allowed,
    campus_id: stampedCampus,
  };

  const existingSubs: any[] = Array.isArray(st.online_exam_submissions) ? [...st.online_exam_submissions] : [];
  const filteredSubs = existingSubs.filter(
    (s: any) => !(String(s.exam_id) === examId && Number(s.student_id) === Number(student.student_id))
  );
  filteredSubs.unshift(submissionRecord);

  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: { ...st, online_exam_submissions: filteredSubs },
  });
  broadcastSchoolEvent('state_updated', { updated_at: nowIso, campus_id: stampedCampus });

  return res.json({
    success: true,
    submission: submissionRecord,
    updated_at: nowIso,
  });
});

// Secure Server File Uploads (replaces base64 bloat in localStorage/JSON snapshot)
app.post('/api/node-uploads', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required to upload files.' });
  }
  const rawName = String(req.body?.filename || 'attachment.bin').trim();
  const dataBase64 = String(req.body?.data_base64 || '').trim();
  const mimeType = String(req.body?.mime_type || 'application/octet-stream').trim().slice(0, 120);
  if (!dataBase64) {
    return res.status(400).json({ success: false, message: 'No file content provided.' });
  }

  const base64Clean = dataBase64.includes(',') ? dataBase64.split(',').pop() || '' : dataBase64;
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Clean, 'base64');
  } catch {
    return res.status(400).json({ success: false, message: 'Invalid base64 file encoding.' });
  }
  if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) {
    return res.status(400).json({ success: false, message: 'File size must be between 1 byte and 15 MB.' });
  }

  const extMatch = path.extname(rawName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const allowedExts = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.webm', '.mp4', '.mp3', '.wav', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv'];
  const safeExt = allowedExts.includes(extMatch) ? extMatch : '.bin';
  const storedFilename = `upl_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${safeExt}`;

  ensureUploadsDir();
  const targetPath = path.resolve(UPLOADS_DIR, storedFilename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    return res.status(400).json({ success: false, message: 'Invalid upload path.' });
  }
  fs.writeFileSync(targetPath, buffer);

  return res.json({
    success: true,
    url: `/uploads/${storedFilename}`,
    file_name: rawName.slice(0, 140),
    mime_type: mimeType,
    size_bytes: buffer.length,
  });
});

app.get('/uploads/:filename', (req, res) => {
  const filename = String(req.params.filename || '').trim();
  if (!/^[a-zA-Z0-9._-]{4,140}$/.test(filename)) {
    return res.status(404).send('File not found.');
  }
  ensureUploadsDir();
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    return res.status(404).send('File not found.');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=604800');
  return res.sendFile(resolved);
});

// WebRTC ICE/TURN Config for Live Video Classroom
app.get('/api/node-live/ice-config', (req, res) => {
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const iceServers: any[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const turnUrl = String(process.env.TURN_URL || '').trim();
  const turnUser = String(process.env.TURN_USERNAME || '').trim();
  const turnCred = String(process.env.TURN_CREDENTIAL || '').trim();
  if (turnUrl) {
    iceServers.push({
      urls: turnUrl,
      ...(turnUser ? { username: turnUser } : {}),
      ...(turnCred ? { credential: turnCred } : {}),
    });
  }
  return res.json({
    success: true,
    iceServers,
    turnConfigured: Boolean(turnUrl),
    recommendedMaxP2pParticipants: 8,
  });
});

// Live Classroom Lesson Recordings Archive
app.get('/api/node-live/recordings', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const allowUnassigned = !isMultiTenantState(st);
  const reqCampus = typeof req.query.campus_id === 'string' ? req.query.campus_id.trim() : '';
  const effectiveCampusId = resolveEffectiveCampusId(user, reqCampus, primaryId);
  const recs: any[] = filterRecordsStrictlyByTenant(
    (Array.isArray(st.lesson_recordings) ? st.lesson_recordings : []).filter((r: any) => !r?._deleted),
    effectiveCampusId,
    { allowUnassigned }
  );
  return res.json({ success: true, recordings: recs });
});

app.post('/api/node-live/recordings', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !STAFF_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Staff authentication required.' });
  }
  const body = req.body || {};
  const lessonId = String(body.lesson_id || '').trim();
  const videoUrl = String(body.video_url || '').trim();
  if (!lessonId || !videoUrl) {
    return res.status(400).json({ success: false, message: 'lesson_id and video_url are required.' });
  }
  const nowIso = new Date().toISOString();
  const primaryId = getPrimaryCampusId(cachedEnvelope.state);
  const resolvedCampus = resolveEffectiveCampusId(user, body.campus_id, primaryId);
  const stampedCampus = resolvedCampus === 'ALL' ? primaryId : resolvedCampus;
  const rec = {
    recording_id: String(body.recording_id || `rec_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`),
    lesson_id: lessonId,
    title: String(body.title || 'Recorded Lesson').slice(0, 140),
    subject: String(body.subject || 'General').slice(0, 80),
    class_id: body.class_id ? Number(body.class_id) : undefined,
    class_name: body.class_name ? String(body.class_name).slice(0, 80) : undefined,
    video_url: videoUrl,
    duration_seconds: Math.max(0, Number(body.duration_seconds || 0)),
    whiteboard_snapshot: Array.isArray(body.whiteboard_snapshot) ? body.whiteboard_snapshot.slice(0, 500) : [],
    recorded_by_name: String(user.privileges?.full_name || user.username || 'Teacher'),
    campus_id: stampedCampus,
    recorded_at: nowIso,
  };
  const existing: any[] = Array.isArray(cachedEnvelope.state.lesson_recordings) ? [...cachedEnvelope.state.lesson_recordings] : [];
  existing.unshift(rec);
  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: { ...cachedEnvelope.state, lesson_recordings: existing.slice(0, 200) },
  });
  broadcastSchoolEvent('state_updated', { updated_at: nowIso, campus_id: stampedCampus });
  return res.json({ success: true, recording: rec, updated_at: nowIso });
});

// Real-Time Server-Sent Events Stream for instant Notices, Messages, Receipts & Discipline Alerts
app.get('/api/node-events/stream', async (req, res) => {
  await ensureSqlHydrated();
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : undefined;
  let user = getAuthenticatedNodeUser(req);
  if (!user && queryToken) {
    const verified = verifySessionToken(queryToken);
    if (verified) {
      const users: any[] = cachedEnvelope.state.users?.length ? cachedEnvelope.state.users : DEFAULT_SEED_USERS;
      user = users.find((u) => Number(u.id) === Number(verified.uid)) || null;
    }
  }
  if (!user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const entry: SseClientEntry = {
    clientId: crypto.randomUUID(),
    userId: Number(user.id),
    role: String(user.role || ''),
    campusId: resolveEffectiveCampusId(user),
    res,
  };
  sseClients.add(entry);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, updated_at: cachedEnvelope.updated_at })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(entry);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(entry);
  });
});

// Parent-Managed Sibling Linking & Co-Guardian Update
app.post('/api/node-parent/link-child', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || user.role !== 'parent') {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Parent authentication required.' });
  }
  const admissionNo = String(req.body?.admission_no || '').trim().toLowerCase();
  const dob = String(req.body?.dob || '').trim();
  if (!admissionNo || !dob) {
    return res.status(400).json({ success: false, message: 'Student admission number and date of birth are required for verification.' });
  }
  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const students: any[] = Array.isArray(st.students) ? [...st.students] : [];
  const idx = students.findIndex(
    (s: any) =>
      !s._deleted &&
      String(s.admission_no || '').trim().toLowerCase() === admissionNo &&
      String(s.dob || '').trim().slice(0, 10) === dob.slice(0, 10)
  );
  if (idx === -1) {
    return res.status(404).json({ success: false, message: 'No student matched that admission number and date of birth.' });
  }
  if (!assertTenantAccess(user, students[idx].campus_id || primaryId)) {
    return res.status(403).json({ success: false, message: 'That admission record belongs to another school tenant.' });
  }
  const nowIso = new Date().toISOString();
  const parentName = String(user.privileges?.full_name || user.username || 'Parent');
  students[idx] = {
    ...students[idx],
    parent_id: Number(user.id),
    parent_name: parentName,
    updated_at: nowIso,
  };
  writePersistedEnvelope({
    initialized: true,
    updated_at: nowIso,
    state: { ...st, students },
  });
  return res.json({
    success: true,
    student: students[idx],
    message: `${students[idx].first_name} ${students[idx].last_name} linked to your parent portal.`,
    updated_at: nowIso,
  });
});

// Public Self-Service Admissions Inquiry & Status Tracker (Pre-Login)
app.get('/api/node-public/admissions-options', async (req, res) => {
  await ensureSqlHydrated();
  const st = cachedEnvelope.state || {};
  const reqCampus = typeof req.query.campus_id === 'string' ? normalizeTenantId(req.query.campus_id) : '';
  const allowUnassigned = !isMultiTenantState(st);
  const campuses = (Array.isArray(st.campuses) ? st.campuses : []).map((c: any) => ({
    campus_id: String(c.campus_id),
    name: String(c.name),
    code: c.code ? String(c.code) : undefined,
  }));
  const rawClasses = (Array.isArray(st.classes) ? st.classes : []).filter((c: any) => !c._deleted);
  const scopedClasses =
    reqCampus && reqCampus !== 'ALL'
      ? filterRecordsStrictlyByTenant(rawClasses, reqCampus, { allowUnassigned })
      : rawClasses;
  const classes = scopedClasses.map((c: any) => ({
    class_id: Number(c.class_id),
    class_name: String(c.class_name),
    section: String(c.section || 'A'),
    campus_id: c.campus_id ? String(c.campus_id) : undefined,
  }));
  return res.json({ success: true, campuses, classes });
});

app.post('/api/node-public/admission-inquiry', async (req, res) => {
  await ensureSqlHydrated();
  const b = req.body || {};
  const firstName = String(b.first_name || '').trim().slice(0, 60);
  const lastName = String(b.last_name || '').trim().slice(0, 60);
  const gender = ['Male', 'Female', 'Other'].includes(String(b.gender)) ? String(b.gender) : 'Male';
  const dob = String(b.dob || '').trim().slice(0, 10);
  const applyingClassId = Number(b.applying_class_id || 1);
  const guardianName = String(b.guardian_name || '').trim().slice(0, 100);
  const guardianPhone = String(b.guardian_phone || '').trim().slice(0, 30);
  const guardianEmail = String(b.guardian_email || '').trim().slice(0, 120);
  const campusId = String(b.campus_id || 'campus_main').trim().slice(0, 60);
  const previousSchool = String(b.previous_school || '').trim().slice(0, 120);

  if (firstName.length < 2 || lastName.length < 2 || guardianName.length < 2 || guardianPhone.replace(/\D/g, '').length < 7) {
    return res.status(400).json({
      success: false,
      message: 'Please enter pupil full name, guardian name, and a valid guardian phone number.',
    });
  }

  const st = cachedEnvelope.state || {};
  const primaryId = getPrimaryCampusId(st);
  const classes: any[] = Array.isArray(st.classes) ? st.classes : [];
  const matchedClass = classes.find((c: any) => Number(c.class_id) === applyingClassId);
  const reqCampusNormalized = b.campus_id ? normalizeTenantId(String(b.campus_id)) : '';
  if (matchedClass?.campus_id && reqCampusNormalized && reqCampusNormalized !== 'ALL' && String(matchedClass.campus_id) !== reqCampusNormalized) {
    return res.status(400).json({
      success: false,
      message: 'Selected class does not belong to the chosen school.',
    });
  }
  const targetCampusId = String(matchedClass?.campus_id || (reqCampusNormalized && reqCampusNormalized !== 'ALL' ? reqCampusNormalized : '') || primaryId || campusId);
  const admissions: any[] = Array.isArray(st.student_admissions) ? [...st.student_admissions] : [];
  const tenantAdmissionsCount = admissions.filter(
    (a: any) => String(a?.campus_id || primaryId) === targetCampusId
  ).length;
  const year = new Date().getFullYear();
  const applicationNo = `APP-${year}-${String(1001 + tenantAdmissionsCount + Math.floor(Math.random() * 90))}`;
  const nowIso = new Date().toISOString();

  const band = resolveApplicantGradeBand(
    matchedClass?.class_name || String(b.applying_class_name || ''),
    matchedClass?.section_division
  );

  const record = {
    admission_id: `adm_pub_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    application_no: applicationNo,
    first_name: firstName,
    last_name: lastName,
    gender,
    dob: dob || '2014-01-01',
    applying_class_id: applyingClassId,
    applying_class_name: matchedClass ? `${matchedClass.class_name} (${matchedClass.section || 'A'})` : String(b.applying_class_name || 'Grade 1'),
    campus_id: targetCampusId,
    guardian_name: guardianName,
    guardian_phone: guardianPhone,
    ...(guardianEmail ? { guardian_email: guardianEmail } : {}),
    ...(previousSchool ? { previous_school: previousSchool } : {}),
    application_date: nowIso.slice(0, 10),
    status: 'pending',
    entrance_exam_status: 'pending',
    entrance_exam_band: band,
    updated_at: nowIso,
  };

  admissions.unshift(record);
  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: { ...st, student_admissions: admissions },
  });
  broadcastSchoolEvent('admission_inquiry', { application_no: applicationNo, campus_id: record.campus_id });

  return res.json({
    success: true,
    application_no: applicationNo,
    status: 'pending',
    applying_class_name: record.applying_class_name,
    entrance_exam_status: 'pending',
    entrance_exam_band: band,
    message: `Application ${applicationNo} submitted! Please complete the compulsory Reading & Calculation entrance exam for ${record.applying_class_name}.`,
  });
});

app.get('/api/node-public/admission-status', async (req, res) => {
  await ensureSqlHydrated();
  const appNo = String(req.query.application_no || '').trim().toUpperCase();
  const phoneDigits = String(req.query.phone || '').replace(/\D/g, '');
  if (!appNo || phoneDigits.length < 4) {
    return res.status(400).json({
      success: false,
      message: 'Provide your application number and at least the last 4 digits of the guardian phone number.',
    });
  }
  const admissions: any[] = Array.isArray(cachedEnvelope.state?.student_admissions)
    ? cachedEnvelope.state.student_admissions
    : [];
  const match = admissions.find((a: any) => {
    const aNo = String(a.application_no || '').trim().toUpperCase();
    const gDigits = String(a.guardian_phone || '').replace(/\D/g, '');
    return aNo === appNo && gDigits.endsWith(phoneDigits.slice(-4));
  });
  if (!match) {
    return res.status(404).json({
      success: false,
      found: false,
      message: 'No matching application found for that reference and guardian phone.',
    });
  }
  return res.json({
    success: true,
    found: true,
    application_no: match.application_no,
    applicant_name: `${match.first_name} ${match.last_name}`.trim(),
    applying_class_name: match.applying_class_name || `Class #${match.applying_class_id}`,
    status: match.status,
    application_date: match.application_date,
    review_notes: match.review_notes || null,
    enrolled_admission_no: match.enrolled_admission_no || null,
    entrance_exam_status: match.entrance_exam_status || 'pending',
    entrance_exam_band: match.entrance_exam_band || resolveApplicantGradeBand(match.applying_class_name),
    entrance_exam_band_label: match.entrance_exam_band_label || null,
    entrance_exam_score: match.entrance_exam_score ?? null,
    entrance_exam_total: match.entrance_exam_total ?? null,
    entrance_exam_percentage: match.entrance_exam_percentage ?? null,
    entrance_exam_reading_score: match.entrance_exam_reading_score ?? null,
    entrance_exam_reading_total: match.entrance_exam_reading_total ?? null,
    entrance_exam_reading_percentage: match.entrance_exam_reading_percentage ?? null,
    entrance_exam_calculation_score: match.entrance_exam_calculation_score ?? null,
    entrance_exam_calculation_total: match.entrance_exam_calculation_total ?? null,
    entrance_exam_calculation_percentage: match.entrance_exam_calculation_percentage ?? null,
    entrance_exam_passed: typeof match.entrance_exam_passed === 'boolean' ? match.entrance_exam_passed : null,
    entrance_exam_recommendation: match.entrance_exam_recommendation || null,
    entrance_exam_completed_at: match.entrance_exam_completed_at || null,
  });
});

app.get('/api/node-public/entrance-exam', async (req, res) => {
  await ensureSqlHydrated();
  const appNo = String(req.query.application_no || '').trim().toUpperCase();
  const phoneDigits = String(req.query.phone || '').replace(/\D/g, '');
  if (!appNo || phoneDigits.length < 4) {
    return res.status(400).json({
      success: false,
      message: 'Application number and at least the last 4 digits of guardian phone are required to open the entrance exam.',
    });
  }
  const st = cachedEnvelope.state || {};
  const admissions: any[] = Array.isArray(st.student_admissions) ? st.student_admissions : [];
  const classes: any[] = Array.isArray(st.classes) ? st.classes : [];
  const match = admissions.find((a: any) => {
    const aNo = String(a.application_no || '').trim().toUpperCase();
    const gDigits = String(a.guardian_phone || '').replace(/\D/g, '');
    return aNo === appNo && gDigits.endsWith(phoneDigits.slice(-4));
  });
  if (!match) {
    return res.status(404).json({
      success: false,
      message: 'No matching applicant record found for that reference number and guardian phone.',
    });
  }
  const matchedClass = classes.find((c: any) => Number(c.class_id) === Number(match.applying_class_id));
  const fullPaper = getFullEntranceExamPaper({
    applyingClassName: matchedClass?.class_name || match.applying_class_name,
    sectionDivision: matchedClass?.section_division,
  });
  const strippedPaper = stripEntranceExamPaper(fullPaper);
  const completedResult =
    match.entrance_exam_status === 'completed'
      ? {
          band: match.entrance_exam_band || fullPaper.band,
          band_label: match.entrance_exam_band_label || fullPaper.band_label,
          reading_score: Number(match.entrance_exam_reading_score || 0),
          reading_total: Number(match.entrance_exam_reading_total || 20),
          reading_percentage: Number(match.entrance_exam_reading_percentage || 0),
          calculation_score: Number(match.entrance_exam_calculation_score || 0),
          calculation_total: Number(match.entrance_exam_calculation_total || 20),
          calculation_percentage: Number(match.entrance_exam_calculation_percentage || 0),
          total_score: Number(match.entrance_exam_score || 0),
          total_possible: Number(match.entrance_exam_total || 40),
          overall_percentage: Number(match.entrance_exam_percentage || 0),
          passed: Boolean(match.entrance_exam_passed),
          recommended_placement: String(match.entrance_exam_recommendation || ''),
          completed_at: match.entrance_exam_completed_at || null,
        }
      : null;

  return res.json({
    success: true,
    application_no: match.application_no,
    applicant_name: `${match.first_name} ${match.last_name}`.trim(),
    applying_class_name: match.applying_class_name || matchedClass?.class_name || `Class #${match.applying_class_id}`,
    entrance_exam_status: match.entrance_exam_status === 'completed' ? 'completed' : 'pending',
    exam: strippedPaper,
    result: completedResult,
  });
});

app.post('/api/node-public/entrance-exam/submit', async (req, res) => {
  await ensureSqlHydrated();
  const b = req.body || {};
  const appNo = String(b.application_no || '').trim().toUpperCase();
  const phoneDigits = String(b.phone || '').replace(/\D/g, '');
  const answers = b.answers;

  if (!appNo || phoneDigits.length < 4) {
    return res.status(400).json({
      success: false,
      message: 'Valid application number and guardian phone digits are required.',
    });
  }

  const st = cachedEnvelope.state || {};
  const admissions: any[] = Array.isArray(st.student_admissions) ? [...st.student_admissions] : [];
  const classes: any[] = Array.isArray(st.classes) ? st.classes : [];
  const idx = admissions.findIndex((a: any) => {
    const aNo = String(a.application_no || '').trim().toUpperCase();
    const gDigits = String(a.guardian_phone || '').replace(/\D/g, '');
    return aNo === appNo && gDigits.endsWith(phoneDigits.slice(-4));
  });
  if (idx === -1) {
    return res.status(404).json({
      success: false,
      message: 'Applicant record not found for that application number and guardian phone.',
    });
  }

  const existing = admissions[idx];
  if (existing.entrance_exam_status === 'completed') {
    return res.status(409).json({
      success: false,
      already_completed: true,
      message: 'This applicant has already submitted their compulsory entrance exam.',
      result: {
        band: existing.entrance_exam_band,
        band_label: existing.entrance_exam_band_label,
        reading_score: existing.entrance_exam_reading_score,
        reading_total: existing.entrance_exam_reading_total,
        reading_percentage: existing.entrance_exam_reading_percentage,
        calculation_score: existing.entrance_exam_calculation_score,
        calculation_total: existing.entrance_exam_calculation_total,
        calculation_percentage: existing.entrance_exam_calculation_percentage,
        total_score: existing.entrance_exam_score,
        total_possible: existing.entrance_exam_total,
        overall_percentage: existing.entrance_exam_percentage,
        passed: existing.entrance_exam_passed,
        recommended_placement: existing.entrance_exam_recommendation,
      },
    });
  }

  const matchedClass = classes.find((c: any) => Number(c.class_id) === Number(existing.applying_class_id));
  const fullPaper = getFullEntranceExamPaper({
    applyingClassName: matchedClass?.class_name || existing.applying_class_name,
    sectionDivision: matchedClass?.section_division,
  });
  const validation = validateCompulsoryExamAnswers(fullPaper, answers || []);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      message: validation.message || 'Both Reading and Calculation sections are compulsory.',
      validation,
    });
  }

  const graded = gradeEntranceExamSubmission(fullPaper, answers);
  const nowIso = new Date().toISOString();
  admissions[idx] = {
    ...existing,
    entrance_exam_status: 'completed',
    entrance_exam_band: graded.band,
    entrance_exam_band_label: graded.band_label,
    entrance_exam_score: graded.total_score,
    entrance_exam_total: graded.total_possible,
    entrance_exam_percentage: graded.overall_percentage,
    entrance_exam_reading_score: graded.reading_score,
    entrance_exam_reading_total: graded.reading_total,
    entrance_exam_reading_percentage: graded.reading_percentage,
    entrance_exam_calculation_score: graded.calculation_score,
    entrance_exam_calculation_total: graded.calculation_total,
    entrance_exam_calculation_percentage: graded.calculation_percentage,
    entrance_exam_passed: graded.passed,
    entrance_exam_recommendation: graded.recommended_placement,
    entrance_exam_completed_at: nowIso,
    entrance_exam_answers: graded.graded_answers,
    updated_at: nowIso,
  };

  writePersistedEnvelope({
    initialized: cachedEnvelope.initialized,
    updated_at: nowIso,
    state: { ...st, student_admissions: admissions },
  });
  broadcastSchoolEvent('admission_inquiry', {
    application_no: existing.application_no,
    campus_id: existing.campus_id,
    entrance_exam_completed: true,
  });

  return res.json({
    success: true,
    application_no: existing.application_no,
    entrance_exam_status: 'completed',
    result: graded,
    message: `Entrance exam submitted! Overall Score: ${graded.overall_percentage}% (Reading: ${graded.reading_percentage}%, Calculation: ${graded.calculation_percentage}%).`,
  });
});

// Persist term rollover audit log to relational PostgreSQL table
app.post('/api/node-finance/rollover-log', async (req, res) => {
  await ensureSqlHydrated();
  const user = getAuthenticatedNodeUser(req);
  if (!user || !LEADERSHIP_RESET_ROLES.includes(String(user.role || ''))) {
    return res.status(user ? 403 : 401).json({ success: false, message: 'Leadership admin authorization required.' });
  }
  const log = req.body;
  if (!log?.rollover_id || !log?.from_term || !log?.to_term) {
    return res.status(400).json({ success: false, message: 'Valid rollover summary payload is required.' });
  }
  if (isPostgresConfigured()) {
    try {
      const primaryId = getPrimaryCampusId(cachedEnvelope.state);
      const effCampus = resolveEffectiveCampusId(user, log.campus_id, primaryId);
      await recordSqlTermRolloverLog({
        rolloverKey: String(log.rollover_id),
        campusId: effCampus === 'ALL' ? primaryId : effCampus,
        fromAcademicYear: String(log.from_academic_year || ''),
        fromTerm: String(log.from_term),
        toAcademicYear: String(log.to_academic_year || ''),
        toTerm: String(log.to_term),
        promotedCount: Number(log.promoted_count || 0),
        graduatedCount: Number(log.graduated_count || 0),
        arrearsCarriedCount: Number(log.arrears_carried_count || 0),
        invoicesGeneratedCount: Number(log.invoices_generated_count || 0),
        performedByName: String(log.performed_by || user.username),
      });
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to store rollover log.' });
    }
  }
  return res.json({ success: true });
});

// Lazy Google GenAI client factory so GEMINI_API_KEY updates are read cleanly
function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Dedicated v1beta client for Gemini Text-to-Speech (required for speechMetadata & speechConfig)
let cachedTtsAi: { apiKey: string; client: GoogleGenAI } | null = null;
function getTtsGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!cachedTtsAi || cachedTtsAi.apiKey !== apiKey) {
    cachedTtsAi = {
      apiKey,
      client: new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedTtsAi.client;
}

const PHONEME_TTS_GUIDES: Record<string, { spoken: string; styleCue: string }> = {
  s: { spoken: 'sssss', styleCue: 'Make ONLY the pure continuous soft unvoiced hissing /s/ sound like a snake, with zero vowel after it.' },
  ss: { spoken: 'sssss', styleCue: 'Make ONLY the pure continuous soft unvoiced /s/ sound.' },
  ce: { spoken: 'sssss', styleCue: 'Make ONLY the pure continuous soft /s/ sound as in "city".' },
  ci: { spoken: 'sssss', styleCue: 'Make ONLY the pure continuous soft /s/ sound as in "city".' },
  cy: { spoken: 'sssss', styleCue: 'Make ONLY the pure continuous soft /s/ sound as in "cycle".' },
  'c (soft)': { spoken: 'sssss', styleCue: 'Make ONLY the pure continuous soft /s/ sound as in "city".' },
  a: { spoken: 'a', styleCue: 'Say ONLY the crisp short front British English /æ/ vowel sound as at the start of "ant" and middle of "cat".' },
  t: { spoken: 'tuh', styleCue: 'Make ONLY the ultra-crisp, dry, unvoiced alveolar /t/ consonant release as at the start of "tap", stopping immediately.' },
  tt: { spoken: 'tuh', styleCue: 'Make ONLY the crisp unvoiced /t/ consonant release with minimal breath.' },
  i: { spoken: 'i', styleCue: 'Say ONLY the crisp short British English /ɪ/ vowel sound as at the start of "ink" and middle of "pin".' },
  p: { spoken: 'p', styleCue: 'Make ONLY a soft, light unvoiced bilabial /p/ consonant puff as at the end of "cup", stopping immediately with zero vowel.' },
  pp: { spoken: 'p', styleCue: 'Make ONLY a light unvoiced /p/ lip puff with zero trailing vowel.' },
  n: { spoken: 'nnnnn', styleCue: 'Hum ONLY the steady voiced alveolar nasal /n/ sound as at the start of "net".' },
  nn: { spoken: 'nnnnn', styleCue: 'Hum ONLY the steady voiced /n/ sound.' },
  kn: { spoken: 'nnnnn', styleCue: 'Hum ONLY the steady voiced /n/ sound as at the start of "knee" (the k is silent).' },
  c: { spoken: 'k', styleCue: 'Make ONLY the crisp unvoiced velar /k/ consonant click as at the start of "cat", stopping cleanly right after the burst.' },
  k: { spoken: 'k', styleCue: 'Make ONLY the ultra-short crisp unvoiced /k/ consonant burst as at the start of "kick", stopping immediately.' },
  ck: { spoken: 'k', styleCue: 'Make ONLY the crisp unvoiced /k/ consonant burst as at the end of "kick", stopping immediately.' },
  q: { spoken: 'kwuh', styleCue: 'Make ONLY the crisp blended /kw/ consonant onset as at the start of "queen".' },
  e: { spoken: 'eh', styleCue: 'Say ONLY the short British English /e/ vowel sound as at the start of "egg" and middle of "pen".' },
  'ea (short /e/)': { spoken: 'eh', styleCue: 'Say ONLY the short British English /e/ vowel sound as in "bread".' },
  h: { spoken: 'hhh', styleCue: 'Make ONLY the soft breathy unvoiced /h/ airflow sound as at the start of "hop".' },
  r: { spoken: 'rrr', styleCue: 'Produce a warm, bright, natural British English teacher voiced /r/ glide as at the very start of "red" and "rain".' },
  rr: { spoken: 'rrr', styleCue: 'Make a warm smooth British English /r/ onset sound as in "red".' },
  wr: { spoken: 'rrr', styleCue: 'Make a warm smooth British English /r/ onset sound as at the start of "write".' },
  m: { spoken: 'mmmmm', styleCue: 'Hum ONLY the gentle closed-lip /m/ sound as in "mat".' },
  mm: { spoken: 'mmmmm', styleCue: 'Hum ONLY the gentle closed-lip /m/ sound.' },
  mb: { spoken: 'mmmmm', styleCue: 'Hum ONLY the gentle /m/ sound as at the end of "lamb".' },
  d: { spoken: 'd', styleCue: 'Pronounce ONLY a clean, crisp, light British voiced alveolar tap /d/ as at the end of "red" and start of "dog", stopping cleanly right after the consonant release.' },
  dd: { spoken: 'd', styleCue: 'Pronounce ONLY the clean crisp voiced alveolar /d/ consonant release.' },
  g: { spoken: 'g', styleCue: 'Pronounce ONLY a crisp, light voiced velar hard /g/ consonant release as at the start of "go" and end of "dog", stopping cleanly right after the burst.' },
  gg: { spoken: 'g', styleCue: 'Pronounce ONLY the crisp light hard /g/ consonant burst.' },
  o: { spoken: 'o', styleCue: 'Say ONLY the short rounded British English RP /ɒ/ vowel sound as at the start of "on" and middle of "dog" and "hot".' },
  u: { spoken: 'u', styleCue: 'Say ONLY the short central British English /ʌ/ vowel sound as at the start of "up" and middle of "sun" and "cup".' },
  l: { spoken: 'llll', styleCue: 'Hold a clear, steady, tongue-behind-teeth voiced lateral /l/ sound as at the start of "leg" and "leaf".' },
  ll: { spoken: 'llll', styleCue: 'Make ONLY the smooth continuous voiced /l/ sound as in "bell".' },
  le: { spoken: 'ul', styleCue: 'Make ONLY the soft syllabic /əl/ ending sound as at the end of "apple".' },
  f: { spoken: 'fffff', styleCue: 'Make ONLY the soft continuous unvoiced airflow /f/ sound as in "fan", with zero vowel.' },
  ff: { spoken: 'fffff', styleCue: 'Make ONLY the soft unvoiced /f/ sound.' },
  ph: { spoken: 'fffff', styleCue: 'Make ONLY the soft unvoiced /f/ sound as in "phone".' },
  b: { spoken: 'b', styleCue: 'Make ONLY a crisp, light, voiced bilabial /b/ lip pop as at the start of "bat" and end of "cab", stopping cleanly right after the release.' },
  bb: { spoken: 'b', styleCue: 'Make ONLY the crisp voiced /b/ lip pop.' },
  ai: { spoken: 'ay', styleCue: 'Say ONLY the smooth British English long /eɪ/ vowel sound as in "rain".' },
  ay: { spoken: 'ay', styleCue: 'Say ONLY the smooth British English long /eɪ/ vowel sound as in "play".' },
  a_e: { spoken: 'ay', styleCue: 'Say ONLY the smooth British English long /eɪ/ vowel sound as in "cake".' },
  'a-e': { spoken: 'ay', styleCue: 'Say ONLY the smooth British English long /eɪ/ vowel sound as in "cake".' },
  j: { spoken: 'j', styleCue: 'Make ONLY the crisp voiced /dʒ/ sound as at the start of "jam", keeping it short and clean.' },
  dge: { spoken: 'j', styleCue: 'Make ONLY the crisp voiced /dʒ/ sound as at the end of "bridge".' },
  ge: { spoken: 'j', styleCue: 'Make ONLY the voiced /dʒ/ sound as in "cage".' },
  'g (soft)': { spoken: 'j', styleCue: 'Make ONLY the soft /dʒ/ sound as in "gem".' },
  oa: { spoken: 'oh', styleCue: 'Say ONLY the smooth British English RP /əʊ/ vowel sound as in "boat".' },
  o_e: { spoken: 'oh', styleCue: 'Say ONLY the smooth British English RP /əʊ/ vowel sound as in "home".' },
  'o-e': { spoken: 'oh', styleCue: 'Say ONLY the smooth British English RP /əʊ/ vowel sound as in "home".' },
  'ow (long)': { spoken: 'oh', styleCue: 'Say ONLY the smooth British English RP /əʊ/ vowel sound as in "snow".' },
  ie: { spoken: 'igh', styleCue: 'Say ONLY the smooth British English /aɪ/ sound as in "tie".' },
  igh: { spoken: 'igh', styleCue: 'Say ONLY the smooth British English /aɪ/ sound as in "light".' },
  i_e: { spoken: 'igh', styleCue: 'Say ONLY the smooth British English /aɪ/ sound as in "kite".' },
  'i-e': { spoken: 'igh', styleCue: 'Say ONLY the smooth British English /aɪ/ sound as in "kite".' },
  'y (as /ie/)': { spoken: 'igh', styleCue: 'Say ONLY the smooth /aɪ/ sound as in "fly".' },
  ee: { spoken: 'eee', styleCue: 'Say ONLY the smooth British English long /iː/ vowel sound as in "bee".' },
  ea: { spoken: 'eee', styleCue: 'Say ONLY the smooth British English long /iː/ vowel sound as in "read" and "sea".' },
  e_e: { spoken: 'eee', styleCue: 'Say ONLY the smooth British English long /iː/ vowel sound as in "these".' },
  'y (as /ee/)': { spoken: 'eee', styleCue: 'Say ONLY the smooth long /iː/ sound as at the end of "sunny" and "happy".' },
  or: { spoken: 'aw', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɔː/ vowel sound as in "fork" and "saw".' },
  aw: { spoken: 'aw', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɔː/ vowel sound as in "saw".' },
  au: { spoken: 'aw', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɔː/ vowel sound as in "haul".' },
  ore: { spoken: 'aw', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɔː/ vowel sound as in "more".' },
  z: { spoken: 'zzzzz', styleCue: 'Make ONLY the continuous voiced buzzing /z/ sound like a bee.' },
  zz: { spoken: 'zzzzz', styleCue: 'Make ONLY the continuous buzzing /z/ sound.' },
  w: { spoken: 'wuh', styleCue: 'Make ONLY the soft rounded voiced /w/ glide as at the start of "wind", keeping it light.' },
  wh: { spoken: 'wuh', styleCue: 'Make ONLY the soft rounded /w/ sound as at the start of "wheel".' },
  ng: { spoken: 'ng', styleCue: 'Hum ONLY the steady back-of-tongue velar nasal /ŋ/ sound as at the end of "sing", "ring", and "long", with the mouth slightly open.' },
  v: { spoken: 'vvvvv', styleCue: 'Make ONLY the continuous voiced lip-buzzing /v/ sound as in "van".' },
  ve: { spoken: 'vvvvv', styleCue: 'Make ONLY the voiced /v/ sound as at the end of "have".' },
  'oo (short)': { spoken: 'oo', styleCue: 'Say ONLY the short relaxed rounded British English /ʊ/ vowel sound as in "book", "good", and "foot".' },
  'oo (long)': { spoken: 'ooo', styleCue: 'Say ONLY the long rounded British English /uː/ vowel sound as in "moon" and "spoon".' },
  oo: { spoken: 'ooo', styleCue: 'Say ONLY the long rounded British English /uː/ vowel sound as in "moon".' },
  ew: { spoken: 'ooo', styleCue: 'Say ONLY the long /uː/ sound as in "grew" and "flew".' },
  ue: { spoken: 'yoo', styleCue: 'Say ONLY the smooth /juː/ sound as in "cue".' },
  u_e: { spoken: 'yoo', styleCue: 'Say ONLY the smooth long u sound as in "cube".' },
  'u-e': { spoken: 'yoo', styleCue: 'Say ONLY the smooth long u sound as in "cube".' },
  y: { spoken: 'yuh', styleCue: 'Make ONLY the soft palatal /j/ consonant glide as at the very start of "yes" and "yellow", keeping the ending super short.' },
  x: { spoken: 'ksss', styleCue: 'Make ONLY the crisp unvoiced consonant blend /ks/ as at the very end of "box" and "six".' },
  ch: { spoken: 'ch', styleCue: 'Make ONLY the crisp unvoiced /tʃ/ train sound as at the start of "chin", with zero trailing vowel.' },
  tch: { spoken: 'ch', styleCue: 'Make ONLY the crisp unvoiced /tʃ/ sound as at the end of "catch".' },
  sh: { spoken: 'shhhh', styleCue: 'Make ONLY the soft continuous quiet unvoiced /ʃ/ hush sound as in "shop", with zero vowel.' },
  'th (unvoiced)': { spoken: 'thhhh', styleCue: 'Make ONLY the soft continuous unvoiced /θ/ dental airflow sound as in "thin", with zero vowel.' },
  'th (voiced)': { spoken: 'thhhh', styleCue: 'Make ONLY the gentle voiced /ð/ dental sound as at the start of "this" and "that".' },
  th: { spoken: 'thhhh', styleCue: 'Make ONLY the soft unvoiced /θ/ sound as in "thin".' },
  qu: { spoken: 'kw', styleCue: 'Make ONLY the quick blended /kw/ sound as at the start of "queen".' },
  ou: { spoken: 'ow', styleCue: 'Say ONLY the smooth British English /aʊ/ diphthong sound as in "cloud".' },
  ow: { spoken: 'ow', styleCue: 'Say ONLY the smooth British English /aʊ/ diphthong sound as in "cow".' },
  oi: { spoken: 'oy', styleCue: 'Say ONLY the pure British English /ɔɪ/ diphthong vowel sound as in the middle of "coin" and end of "boy", with ZERO consonant before it (NOT "coy").' },
  oy: { spoken: 'oy', styleCue: 'Say ONLY the pure British English /ɔɪ/ diphthong vowel sound as at the end of "toy" and "boy", with zero consonant before it.' },
  er: { spoken: 'er', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɜː/ central vowel as in "fern" and "her" (no American r).' },
  ir: { spoken: 'er', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɜː/ central vowel as in "bird".' },
  ur: { spoken: 'er', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɜː/ central vowel as in "turn".' },
  ar: { spoken: 'ah', styleCue: 'Say ONLY the pure non-rhotic British English RP /ɑː/ open vowel as in "star" and "car" (smooth open "ah", NO American r).' },
  air: { spoken: 'air', styleCue: 'Say ONLY the smooth non-rhotic British English RP /eə/ sound as in "chair".' },
  ear: { spoken: 'ear', styleCue: 'Say ONLY the smooth non-rhotic British English RP /ɪə/ sound as in "ear" and "clear".' },
  tion: { spoken: 'shun', styleCue: 'Say ONLY the smooth British English /ʃən/ ending syllable as in "station".' },
  bl: { spoken: 'bl', styleCue: 'Blend ONLY the crisp /bl/ consonant cluster smoothly as at the start of "black", never spelling out letter names.' },
  cl: { spoken: 'kl', styleCue: 'Blend ONLY the crisp /kl/ consonant cluster smoothly as at the start of "clap", never letter names.' },
  fl: { spoken: 'fl', styleCue: 'Blend ONLY the smooth /fl/ consonant cluster as at the start of "flag".' },
  gl: { spoken: 'gl', styleCue: 'Blend ONLY the smooth /gl/ consonant cluster as at the start of "glue".' },
  pl: { spoken: 'pl', styleCue: 'Blend ONLY the smooth /pl/ consonant cluster as at the start of "plum".' },
  sl: { spoken: 'sl', styleCue: 'Blend ONLY the smooth /sl/ consonant cluster as at the start of "slip".' },
  br: { spoken: 'br', styleCue: 'Blend ONLY the smooth /br/ consonant cluster as at the start of "bright".' },
  cr: { spoken: 'kr', styleCue: 'Blend ONLY the crisp /kr/ consonant cluster as at the start of "crab".' },
  dr: { spoken: 'dr', styleCue: 'Blend ONLY the crisp /dr/ consonant cluster as at the start of "drum".' },
  fr: { spoken: 'fr', styleCue: 'Blend ONLY the smooth /fr/ consonant cluster as at the start of "frog".' },
  gr: { spoken: 'gr', styleCue: 'Blend ONLY the smooth /gr/ consonant cluster as at the start of "green".' },
  pr: { spoken: 'pr', styleCue: 'Blend ONLY the smooth /pr/ consonant cluster as at the start of "proud".' },
  tr: { spoken: 'tr', styleCue: 'Blend ONLY the crisp /tr/ consonant cluster as at the start of "train".' },
  sc: { spoken: 'sk', styleCue: 'Blend ONLY the crisp /sk/ consonant cluster as at the start of "school".' },
  sk: { spoken: 'sk', styleCue: 'Blend ONLY the crisp /sk/ consonant cluster as at the start of "sky".' },
  sm: { spoken: 'sm', styleCue: 'Blend ONLY the smooth /sm/ consonant cluster as at the start of "smile".' },
  sn: { spoken: 'sn', styleCue: 'Blend ONLY the smooth /sn/ consonant cluster as at the start of "snap".' },
  sp: { spoken: 'sp', styleCue: 'Blend ONLY the crisp /sp/ consonant cluster as at the start of "spoon".' },
  st: { spoken: 'st', styleCue: 'Blend ONLY the crisp /st/ consonant cluster as at the start of "stop".' },
  sw: { spoken: 'sw', styleCue: 'Blend ONLY the smooth /sw/ consonant cluster as at the start of "swim".' },
  tw: { spoken: 'tw', styleCue: 'Blend ONLY the crisp /tw/ consonant cluster as at the start of "twin".' },
  scr: { spoken: 'skr', styleCue: 'Blend ONLY the smooth /skr/ three-consonant cluster.' },
  spl: { spoken: 'spl', styleCue: 'Blend ONLY the smooth /spl/ three-consonant cluster.' },
  spr: { spoken: 'spr', styleCue: 'Blend ONLY the smooth /spr/ three-consonant cluster.' },
  str: { spoken: 'str', styleCue: 'Blend ONLY the smooth /str/ three-consonant cluster as at the start of "strong".' },
  nd: { spoken: 'nd', styleCue: 'Blend ONLY the soft /nd/ ending sound as at the end of "hand".' },
  nt: { spoken: 'nt', styleCue: 'Blend ONLY the soft /nt/ ending sound as at the end of "plant".' },
  mp: { spoken: 'mp', styleCue: 'Blend ONLY the soft /mp/ ending sound as at the end of "camp".' },
  nk: { spoken: 'nk', styleCue: 'Blend ONLY the nasal /ŋk/ ending sound as at the end of "pink".' },
  ft: { spoken: 'ft', styleCue: 'Blend ONLY the soft /ft/ ending sound as at the end of "soft".' },
  lt: { spoken: 'lt', styleCue: 'Blend ONLY the soft /lt/ ending sound as at the end of "belt".' },
  pt: { spoken: 'pt', styleCue: 'Blend ONLY the crisp /pt/ ending sound as at the end of "kept".' },
  lk: { spoken: 'lk', styleCue: 'Blend ONLY the crisp /lk/ ending sound as at the end of "milk".' },
  un: { spoken: 'un', styleCue: 'Say ONLY the short prefix sound "un" as at the start of "unlock".' },
  re: { spoken: 'ree', styleCue: 'Say ONLY the short prefix sound "re" as at the start of "reread".' },
  ing: { spoken: 'ing', styleCue: 'Say ONLY the smooth suffix sound "ing" as at the end of "singing".' },
  ed: { spoken: 'ed', styleCue: 'Say ONLY the short syllable "ed" as in "bed".' },
  ful: { spoken: 'full', styleCue: 'Say ONLY the smooth suffix sound "ful" as at the end of "helpful".' },
  a_short: { spoken: 'a', styleCue: 'Say ONLY the crisp short front British English /æ/ vowel sound as at the start of "ant" and middle of "cat", never "ay" and never broad "ah".' },
  e_short: { spoken: 'eh', styleCue: 'Say ONLY the short British English /e/ vowel sound as at the start of "egg" and middle of "pen", never "ee".' },
  i_short: { spoken: 'i', styleCue: 'Say ONLY the crisp short British English /ɪ/ vowel sound as at the start of "ink" and middle of "pin", never "eye".' },
  o_short: { spoken: 'o', styleCue: 'Say ONLY the short rounded British English RP /ɒ/ vowel sound as at the start of "on" and middle of "dog", never "oh" and never American "ah".' },
  u_short: { spoken: 'u', styleCue: 'Say ONLY the short central British English /ʌ/ vowel sound as at the start of "up" and middle of "sun", never "you".' },
  a_long: { spoken: 'ay', styleCue: 'Say ONLY the smooth British English long /eɪ/ vowel sound as in "rain" and "cake".' },
  e_long: { spoken: 'eee', styleCue: 'Say ONLY the smooth British English long /iː/ vowel sound as in "bee" and "tree".' },
  i_long: { spoken: 'igh', styleCue: 'Say ONLY the smooth British English /aɪ/ long vowel sound as in "tie" and "kite".' },
  o_long: { spoken: 'oh', styleCue: 'Say ONLY the smooth British English RP /əʊ/ long vowel sound as in "boat" and "home".' },
  u_long: { spoken: 'yoo', styleCue: 'Say ONLY the smooth British English /juː/ long vowel sound as in "cue" and "blue".' },
  oo_short: { spoken: 'oo', styleCue: 'Say ONLY the short relaxed rounded British English /ʊ/ vowel sound as in "book" and "foot".' },
  oo_long: { spoken: 'ooo', styleCue: 'Say ONLY the long rounded British English /uː/ vowel sound as in "moon" and "spoon".' },
  th_unvoiced: { spoken: 'thhhh', styleCue: 'Make ONLY the soft continuous unvoiced /θ/ dental airflow sound as in "thin", with zero vowel.' },
  th_voiced: { spoken: 'thhhh', styleCue: 'Make ONLY the gentle voiced /ð/ dental sound as at the start of "this" and "that".' },
  shun: { spoken: 'shun', styleCue: 'Say ONLY the smooth British English /ʃən/ ending syllable as in "station".' },
};

const phonicsTtsCache = new Map<string, { audioBase64: string; createdAt: number }>();
let phonicsTts429CooldownUntil = 0;
const PHONICS_DISK_CACHE_DIR = path.join(DATA_DIR, 'phonics-cache');
const PUBLIC_PHONICS_DIR = path.resolve(__dirname, 'public', 'phonics-audio');
const DIST_PHONICS_DIR = path.resolve(__dirname, 'dist', 'phonics-audio');
const STATIC_PHONICS_DIR = fs.existsSync(PUBLIC_PHONICS_DIR) ? PUBLIC_PHONICS_DIR : DIST_PHONICS_DIR;

function resolveSafePhonicsPath(...segments: string[]): string | null {
  const cleanSegments = segments.map((s) => path.basename(String(s || '')));
  if (cleanSegments.some((s) => !s || s === '.' || s === '..')) return null;
  const resolved = path.resolve(STATIC_PHONICS_DIR, ...cleanSegments);
  if (!resolved.startsWith(STATIC_PHONICS_DIR + path.sep)) return null;
  return resolved;
}

const STATIC_PHONEME_FILE_MAP: Record<string, string> = {
  s: 's', ss: 's', ce: 's', ci: 's', cy: 's', 'c (soft)': 's',
  a: 'a_short', a_short: 'a_short', t: 't', tt: 't', i: 'i_short', i_short: 'i_short', p: 'p', pp: 'p',
  n: 'n', nn: 'n', kn: 'n', c: 'k', k: 'k', ck: 'k',
  e: 'e_short', e_short: 'e_short', 'ea (short /e/)': 'e_short', h: 'h', r: 'r', rr: 'r', wr: 'r',
  m: 'm', mm: 'm', mb: 'm', d: 'd', dd: 'd', g: 'g', gg: 'g',
  o: 'o_short', o_short: 'o_short', u: 'u_short', u_short: 'u_short', l: 'l', ll: 'l', le: 'l',
  f: 'f', ff: 'f', ph: 'f', b: 'b', bb: 'b',
  ai: 'ai', ay: 'ai', a_e: 'ai', 'a-e': 'ai', a_long: 'ai',
  j: 'j', dge: 'j', ge: 'j', 'g (soft)': 'j',
  oa: 'oa', o_e: 'oa', 'o-e': 'oa', 'ow (long)': 'oa', o_long: 'oa',
  ie: 'ie', igh: 'ie', i_e: 'ie', 'i-e': 'ie', 'y (as /ie/)': 'ie', i_long: 'ie',
  ee: 'ee', ea: 'ee', e_e: 'ee', 'y (as /ee/)': 'ee', e_long: 'ee',
  or: 'or', aw: 'or', au: 'or', ore: 'or',
  z: 'z', zz: 'z', w: 'w', wh: 'w', ng: 'ng', v: 'v', ve: 'v',
  'oo (short)': 'oo_short', oo_short: 'oo_short', 'oo (long)': 'oo_long', oo_long: 'oo_long', oo: 'oo_long', ew: 'oo_long',
  u_e: 'ue', 'u-e': 'ue', u_long: 'ue', y: 'y', x: 'x', ch: 'ch', tch: 'ch', sh: 'sh',
  'th (unvoiced)': 'th_unvoiced', th_unvoiced: 'th_unvoiced', 'th (voiced)': 'th_voiced', th_voiced: 'th_voiced', th: 'th_unvoiced',
  q: 'qu', qu: 'qu', ou: 'ou', ow: 'ou', oi: 'oi', oy: 'oi', ue: 'ue',
  er: 'er', ir: 'er', ur: 'er', ar: 'ar', air: 'air', ear: 'ear', tion: 'shun', shun: 'shun',
  bl: 'bl', cl: 'cl', fl: 'fl', gl: 'gl', pl: 'pl', sl: 'sl',
  br: 'br', cr: 'cr', dr: 'dr', fr: 'fr', gr: 'gr', pr: 'pr', tr: 'tr',
  sc: 'sc', sk: 'sk', sm: 'sm', sn: 'sn', sp: 'sp', st: 'st', sw: 'sw', tw: 'tw',
  scr: 'scr', spl: 'spl', spr: 'spr', str: 'str',
  nd: 'nd', nt: 'nt', mp: 'mp', nk: 'nk', ft: 'ft', lt: 'lt', pt: 'pt', lk: 'lk',
  un: 'un', re: 're', ing: 'ing', ed: 'ed', ful: 'ful',
  rab: 'rab', bit: 'bit', mar: 'mar', ket: 'ket',
  sun: 'sun', shine: 'shine', win: 'win', ter: 'ter',
  help: 'help', gar: 'gar', den: 'den', kind: 'kind', play: 'play',
};

function getPhonicsTtsCache(key: string): string | null {
  const versionedKey = `v2:${key}`;
  const hit = phonicsTtsCache.get(versionedKey);
  if (hit) {
    phonicsTtsCache.delete(versionedKey);
    phonicsTtsCache.set(versionedKey, hit);
    return hit.audioBase64;
  }
  try {
    const hash = crypto.createHash('sha1').update(versionedKey).digest('hex');
    const diskPath = path.join(PHONICS_DISK_CACHE_DIR, `v2_${hash}.wav`);
    if (fs.existsSync(diskPath)) {
      const b64 = fs.readFileSync(diskPath).toString('base64');
      setPhonicsTtsCache(key, b64, false);
      return b64;
    }
  } catch {
    // ignore disk cache read errors
  }
  return null;
}

function setPhonicsTtsCache(key: string, audioBase64: string, persistToDisk = true) {
  const versionedKey = `v2:${key}`;
  if (phonicsTtsCache.size >= 450) {
    const oldestKey = phonicsTtsCache.keys().next().value;
    if (oldestKey) phonicsTtsCache.delete(oldestKey);
  }
  phonicsTtsCache.set(versionedKey, { audioBase64, createdAt: Date.now() });
  if (persistToDisk) {
    try {
      fs.mkdirSync(PHONICS_DISK_CACHE_DIR, { recursive: true });
      const hash = crypto.createHash('sha1').update(versionedKey).digest('hex');
      fs.writeFileSync(path.join(PHONICS_DISK_CACHE_DIR, `v2_${hash}.wav`), Buffer.from(audioBase64, 'base64'));
    } catch {
      // ignore disk cache write errors
    }
  }
}

function wrapPcm24kToWavBase64(pcmBuf: Buffer): string {
  const wav = Buffer.alloc(44 + pcmBuf.length);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + pcmBuf.length, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24);
  wav.writeUInt32LE(48000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(pcmBuf.length, 40);
  pcmBuf.copy(wav, 44);
  return wav.toString('base64');
}

function ensureValidWavBase64(rawBase64: string, mimeType?: string): string {
  const buf = Buffer.from(rawBase64, 'base64');
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    return rawBase64;
  }
  if (!mimeType || /l16|pcm/i.test(mimeType)) {
    return wrapPcm24kToWavBase64(buf);
  }
  return rawBase64;
}

async function generatePhonicsAudioViaLiveFallback(
  liveAi: GoogleGenAI,
  voiceName: 'Kore' | 'Zephyr',
  promptText: string,
  styleInstruction: string
): Promise<string | null> {
  const chunks: Buffer[] = [];
  let resolveTurn: (() => void) | null = null;
  const session = await liveAi.live.connect({
    model: 'gemini-4-live',
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName } },
      },
      systemInstruction: `${styleInstruction} Speak ONLY the requested British English phonics utterance clearly and naturally, with zero extra words or commentary.`,
    },
    callbacks: {
      onmessage: (msg: LiveServerMessage) => {
        for (const p of msg.serverContent?.modelTurn?.parts ?? []) {
          if (p.inlineData?.data) {
            chunks.push(Buffer.from(p.inlineData.data, 'base64'));
          }
        }
        if (msg.serverContent?.turnComplete && resolveTurn) {
          const fn = resolveTurn;
          resolveTurn = null;
          fn();
        }
      },
      onerror: () => {
        if (resolveTurn) {
          const fn = resolveTurn;
          resolveTurn = null;
          fn();
        }
      },
    },
  });

  try {
    const donePromise = new Promise<void>((resolve) => {
      resolveTurn = resolve;
    });
    session.sendClientContent({
      turns: [{ role: 'user', parts: [{ text: promptText }] }],
      turnComplete: true,
    });
    await Promise.race([
      donePromise,
      new Promise<void>((resolve) => setTimeout(resolve, 25000)),
    ]);
    const pcm = Buffer.concat(chunks);
    if (pcm.length < 1600) return null;
    return wrapPcm24kToWavBase64(pcm);
  } finally {
    try {
      session.close();
    } catch {
      // ignore close errors
    }
  }
}

// Health check endpoint
app.get('/api/health', async (_req, res) => {
  await ensureSqlHydrated();
  res.json({
    status: 'ok',
    has_api_key: getGeminiApiKey().length > 5,
    node_sync_initialized: cachedEnvelope.initialized,
    timestamp: new Date().toISOString(),
  });
});

// Human British English Primary Teacher Voice Text-to-Speech endpoint for Phonics & Guided Reading
app.post('/api/node-phonics/tts', async (req, res) => {
  try {
    await ensureSqlHydrated();
    const authedUser = getAuthenticatedNodeUser(req);
    if (!authedUser) {
      return res.status(401).json({
        success: false,
        message: 'Sign in is required to access voice audio.',
      });
    }

    const kindRaw = String(req.body?.kind || 'word').toLowerCase();
    const kind: 'phoneme' | 'word' | 'cue' =
      kindRaw === 'phoneme' ? 'phoneme' : kindRaw === 'cue' ? 'cue' : 'word';
    const graphemeRaw = String(req.body?.grapheme || '').trim().slice(0, 48);
    const textRaw = String(req.body?.text || '').trim().slice(0, 600);
    const anchorWordRaw = String(req.body?.anchorWord || '').trim().slice(0, 48);
    const voiceRaw = String(req.body?.voiceName || 'Kore').trim();
    const voiceName: 'Kore' | 'Zephyr' = voiceRaw === 'Zephyr' ? 'Zephyr' : 'Kore';
    const isAdminUser = ['superadmin', 'admin'].includes(String(authedUser.role || '').toLowerCase());
    const forceRegenerate = isAdminUser && Boolean(req.body?.forceRegenerate);

    if (!graphemeRaw && !textRaw) {
      return res.status(400).json({
        success: false,
        message: 'Phoneme grapheme or text is required.',
      });
    }

    // Serve static pre-recorded British English human WAV files immediately when available
    if (!forceRegenerate && kind === 'phoneme') {
      const normalizedKey = (graphemeRaw || textRaw).toLowerCase().split('/')[0].trim();
      const canonicalFile = STATIC_PHONEME_FILE_MAP[normalizedKey];
      const preferredDir = voiceName === 'Zephyr' ? 'zephyr' : 'kore';
      const altDir = voiceName === 'Zephyr' ? 'kore' : 'zephyr';
      if (canonicalFile) {
        const preferredPath = resolveSafePhonicsPath(preferredDir, `${canonicalFile}.wav`);
        const fallbackAltPath = resolveSafePhonicsPath(altDir, `${canonicalFile}.wav`);
        const resolvedPath = preferredPath && fs.existsSync(preferredPath) ? preferredPath : fallbackAltPath;
        if (resolvedPath && fs.existsSync(resolvedPath)) {
          return res.json({
            success: true,
            mimeType: 'audio/wav',
            audioBase64: fs.readFileSync(resolvedPath).toString('base64'),
            voiceName,
            cached: true,
          });
        }
      } else if (/^[a-z]{1,12}$/.test(normalizedKey)) {
        const preferredBlend = resolveSafePhonicsPath(preferredDir, `${normalizedKey}.wav`);
        const fallbackBlend = resolveSafePhonicsPath(altDir, `${normalizedKey}.wav`);
        const resolvedBlend = preferredBlend && fs.existsSync(preferredBlend) ? preferredBlend : fallbackBlend;
        if (resolvedBlend && fs.existsSync(resolvedBlend)) {
          return res.json({
            success: true,
            mimeType: 'audio/wav',
            audioBase64: fs.readFileSync(resolvedBlend).toString('base64'),
            voiceName,
            cached: true,
          });
        }
      }
    } else if (!forceRegenerate && kind === 'word') {
      const sentenceHash = crypto
        .createHash('sha1')
        .update(textRaw.trim().toLowerCase())
        .digest('hex')
        .slice(0, 16);
      const staticSentencePath = resolveSafePhonicsPath('sentences', `${sentenceHash}.wav`);
      if (staticSentencePath && fs.existsSync(staticSentencePath)) {
        return res.json({
          success: true,
          mimeType: 'audio/wav',
          audioBase64: fs.readFileSync(staticSentencePath).toString('base64'),
          voiceName,
          cached: true,
        });
      }
      const cleanSingleWord = textRaw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (cleanSingleWord && !/\s/.test(textRaw.trim())) {
        const staticWordPath = resolveSafePhonicsPath('words', `${cleanSingleWord}.wav`);
        if (staticWordPath && fs.existsSync(staticWordPath)) {
          return res.json({
            success: true,
            mimeType: 'audio/wav',
            audioBase64: fs.readFileSync(staticWordPath).toString('base64'),
            voiceName,
            cached: true,
          });
        }
      }
    }

    const isSingleWord = kind === 'word' && !/\s/.test(textRaw);
    const britishPersona =
      'Warm, caring, experienced female British primary school teacher (clear standard Southern British English / UK RP accent, gentle classroom pacing for 5 to 8 year old pupils, zero robotic tone).';
    let promptText = isSingleWord ? `${textRaw}.` : textRaw;
    let styleInstruction = isSingleWord
      ? `${britishPersona} Pronounce this single English word clearly and naturally with standard British English vowels and crisp diction.`
      : `${britishPersona} Read aloud smoothly with natural British English phrasing, clear articulation, and warm classroom expression.`;

    if (kind === 'phoneme' || kind === 'cue') {
      const normalizedKey = (graphemeRaw || textRaw).toLowerCase().split('/')[0].trim();
      const guide = PHONEME_TTS_GUIDES[normalizedKey];
      if (kind === 'cue' && anchorWordRaw) {
        const spokenHint = guide ? guide.spoken : normalizedKey;
        promptText = `${spokenHint}... as in ${anchorWordRaw}.`;
        styleInstruction = `${britishPersona} ${
          guide?.styleCue || `First make ONLY the pure British phoneme sound for "${normalizedKey}" without naming the alphabet letter,`
        } pause softly, and then say "as in ${anchorWordRaw}" in clear standard British English.`;
      } else if (guide) {
        promptText = guide.spoken;
        styleInstruction = `${britishPersona} Demonstrate ONE pure isolated British English phoneme for young learners. ${guide.styleCue} Sound completely human, natural, and relaxed.`;
      } else {
        promptText = normalizedKey;
        styleInstruction = `${britishPersona} Pronounce ONLY the pure blended British English phonetic sound "${normalizedKey}" smoothly as a human teacher, without spelling out individual alphabet letter names.`;
      }
    }

    const cacheKey = `en-GB-v2::${voiceName}::${kind}::${graphemeRaw.toLowerCase()}::${anchorWordRaw.toLowerCase()}::${textRaw.toLowerCase()}`;
    if (!forceRegenerate) {
      const cachedAudio = getPhonicsTtsCache(cacheKey);
      if (cachedAudio) {
        return res.json({
          success: true,
          mimeType: 'audio/wav',
          audioBase64: cachedAudio,
          voiceName,
          cached: true,
        });
      }
    }

    if (!getGeminiApiKey()) {
      return res.status(503).json({
        success: false,
        message: 'Voice synthesis service is not configured on the server.',
      });
    }

    const ttsAi = getTtsGeminiClient();
    let base64Audio: string | undefined;

    if (Date.now() >= phonicsTts429CooldownUntil) {
      const ttsModel = kind === 'phoneme' ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
      try {
        const response = await Promise.race([
          ttsAi.models.generateContent({
            model: ttsModel,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: promptText,
                    speechMetadata: {
                      style: styleInstruction,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('TTS request timeout')), 22000)
          ),
        ]);
        const parts = response.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p: any) => p?.inlineData?.data);
        if (audioPart?.inlineData?.data) {
          base64Audio = ensureValidWavBase64(
            audioPart.inlineData.data,
            audioPart.inlineData.mimeType
          );
        }
      } catch (ttsErr: any) {
        const errMsg = String(ttsErr?.message || ttsErr || '');
        if (ttsErr?.status === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(errMsg)) {
          phonicsTts429CooldownUntil = Date.now() + 90 * 1000;
        }
        console.warn('Primary TTS unavailable, trying Live human voice synthesis:', ttsErr?.status || errMsg);
      }
    }

    if (!base64Audio) {
      const liveAudio = await generatePhonicsAudioViaLiveFallback(
        ttsAi,
        voiceName,
        promptText,
        styleInstruction
      );
      if (liveAudio) {
        base64Audio = ensureValidWavBase64(liveAudio, 'audio/wav');
      }
    }

    if (!base64Audio) {
      return res.status(502).json({
        success: false,
        message: 'Voice audio stream returned empty data.',
      });
    }

    setPhonicsTtsCache(cacheKey, base64Audio);

    return res.json({
      success: true,
      mimeType: 'audio/wav',
      audioBase64: base64Audio,
      voiceName,
      cached: false,
    });
  } catch (err: any) {
    console.error('Phonics TTS generation error:', err?.message || err);
    return res.status(502).json({
      success: false,
      message: 'Failed to generate human phonics audio.',
    });
  }
});

// Admin-only Multimodal Audio QA Endpoint (uses gemini-3.1-flash-lite to listen to & verify WAV recordings)
app.post('/api/node-phonics/verify-audio', async (req, res) => {
  try {
    await ensureSqlHydrated();
    const authedUser = getAuthenticatedNodeUser(req);
    if (!authedUser) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const isAdminUser = ['superadmin', 'admin'].includes(String(authedUser.role || '').toLowerCase());
    if (!isAdminUser) {
      return res.status(403).json({ success: false, message: 'Admin access required.' });
    }
    if (!getGeminiApiKey()) {
      return res.status(503).json({ success: false, message: 'Gemini API key is not configured.' });
    }

    const folder = String(req.body?.folder || '').trim();
    const filename = String(req.body?.filename || '').trim();
    const expectedType = String(req.body?.expectedType || 'phoneme').trim();
    const expectedTarget = String(req.body?.expectedTarget || '').trim();
    const expectedSoundDesc = String(req.body?.expectedSoundDesc || '').trim();

    if (!['kore', 'zephyr', 'words', 'sentences'].includes(folder) || !/^[a-z0-9_-]+\.wav$/i.test(filename)) {
      return res.status(400).json({ success: false, message: 'Invalid phonics audio path.' });
    }
    const safePath = resolveSafePhonicsPath(folder, filename);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ success: false, message: 'Audio file not found.' });
    }

    const wavBase64 = fs.readFileSync(safePath).toString('base64');
    const prompt = `Listen carefully to this ${expectedType} recording for a British English primary school phonics lesson.
Expected target: "${expectedTarget}" (${expectedSoundDesc}).

Evaluate STRICTLY as a British English phonics specialist:
1. What exact sound, phoneme, word, or sentence is actually spoken in the audio?
2. For isolated consonants/phonemes: did the speaker say a letter NAME (like "bee", "see", "dee", "em", "ef", "ess", "tee", "kay", "ex", "double-you", "zed") instead of the pure phonetic sound?
3. For stops (/b/, /p/, /d/, /t/, /k/, /g/): is there an obvious heavy trailing vowel like "buh" or "tuh", or is it clean?
4. Does the voice sound like a natural, warm, clear human teacher speaking Standard British English (not robotic/metallic/distorted)?

Respond ONLY with valid JSON:
{
  "accurate": boolean,
  "heardSummary": "short description of what was actually heard",
  "isNaturalHuman": boolean,
  "isBritishEnglish": boolean,
  "hasLetterNameError": boolean,
  "hasTrailingSchwaError": boolean,
  "notes": "brief reason"
}`;

    const result = await generateSyllabusContentWithRetry({
      model: 'gemini-3.1-flash-lite',
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType: 'audio/wav', data: wavBase64 } },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawText = (result.text || '').trim();
    let parsed: any = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { accurate: false, heardSummary: rawText, notes: 'Non-JSON model response' };
    }
    return res.json({ success: true, path: `${folder}/${filename}`, audit: parsed });
  } catch (err: any) {
    console.error('Phonics audio verify error:', err?.message || err);
    return res.status(502).json({
      success: false,
      message: 'Audio verification failed.',
      detail: String(err?.message || err || ''),
    });
  }
});

// AI Topical Notes Generator Endpoint for Zambian Syllabus (ECZ / CDC)
app.post('/api/syllabus/ai-generate-notes', async (req, res) => {
  try {
    await ensureSqlHydrated();
    if (!assertServerAiAuthorized(req, res)) return;
    const {
      subject = 'MATHEMATICS',
      grade_level = 'Grade 10',
      unit_name = '',
      topic_title = '',
      syllabus_code = '',
      additional_instructions = '',
    } = req.body;

    if (!topic_title && !unit_name) {
      return res.status(400).json({
        error: 'Please provide at least a topic title or syllabus unit name.',
      });
    }

    if (!getGeminiApiKey()) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please ensure GEMINI_API_KEY is configured in Secrets.',
        fallback_available: true,
      });
    }

    const systemPrompt = `You are a Senior Curriculum Specialist for the Examinations Council of Zambia (ECZ) and the Curriculum Development Centre (CDC), Ministry of Education, Zambia.
Your role is to author comprehensive, authentic, high-quality, and syllabus-aligned topical study notes for Zambian Secondary and Junior Secondary learners.

CURRICULUM SPECIFICATIONS:
- Curriculum: Official Zambian National Curriculum (ECZ / CDC standards).
- Relevant Syllabuses: ECZ Mathematics (4024), Biology (5090), Physics (5054), Chemistry (5070), Science (5124), English Language (1121), Civic Education (2030), Computer Studies (7010), Agricultural Science (5038), Geography (2218), History (2167), Commerce (7100), Principles of Accounts (7110).
- Structure: Clear learning objectives, key competencies, thorough introductory overview with Zambian context where appropriate (e.g. Copperbelt mining, Kariba Dam hydropower, Kafue and Zambezi river basins, agriculture in Southern/Eastern provinces, local commerce in Kwacha, Zambian institutional governance), multiple detailed sequential theory sections, worked examples with step-by-step solutions, key formulas/rules, terminology definitions, summary takeaways, and teacher study tips highlighting common mistakes in ECZ Paper 1 and Paper 2.

You MUST respond strictly in valid JSON format matching this exact schema:
{
  "catalog_id": "ecz-cat-string",
  "subject": "EXACT SUBJECT NAME IN UPPERCASE",
  "division": "SECONDARY",
  "grade_levels": ["${grade_level}"],
  "syllabus_code": "Official or realistic ECZ code, e.g. ECZ-MTH-4024-G10",
  "unit_name": "Unit name / topic domain",
  "topic_title": "Precise, descriptive topic title",
  "learning_objectives": [
    "Clear objective 1 starting with active verb (e.g., Define, Calculate, Analyze, Differentiate)",
    "Clear objective 2",
    "Clear objective 3",
    "Clear objective 4"
  ],
  "key_competencies": [
    "Competency 1 (e.g. Mathematical modelling and algebraic manipulation)",
    "Competency 2",
    "Competency 3"
  ],
  "sample_notes": {
    "overview": "Comprehensive 2-3 paragraph overview explaining the topic, its importance in the Zambian ECZ curriculum, and practical everyday applications in Zambia.",
    "sections": [
      {
        "section_id": "sec-1",
        "title": "1. Section Heading",
        "content": "Deep, clear, thorough explanation of the theory, concepts, laws, or mechanisms. Do not truncate.",
        "key_points": ["Core takeaway point 1", "Core takeaway point 2", "Important distinction 3"],
        "examples": [
          {
            "problem": "Clear problem statement or question (with Zambian or realistic academic context)",
            "solution": "Step-by-step worked solution showing formula, substitution, working, and final answer with correct units."
          }
        ]
      },
      {
        "section_id": "sec-2",
        "title": "2. Advanced Principles & Practical Applications",
        "content": "Detailed explanatory content continuing the topic...",
        "key_points": ["Key point 1", "Key point 2"],
        "examples": [
          {
            "problem": "Worked Example 2",
            "solution": "Step 1: ...\\nStep 2: ...\\nFinal Answer: ..."
          }
        ]
      }
    ],
    "key_formulas": [
      "Formula or governing equation 1",
      "Formula or governing equation 2"
    ],
    "important_definitions": [
      { "term": "Term 1", "definition": "Accurate formal definition required for full marks in ECZ examinations." },
      { "term": "Term 2", "definition": "Accurate formal definition." }
    ],
    "summary_takeaways": [
      "Key summary takeaway 1",
      "Key summary takeaway 2",
      "Key summary takeaway 3"
    ],
    "study_tips": "Expert teacher guidance for writing the ECZ examination, addressing common candidate misconceptions, command word meanings, and marks allocation tips.",
    "last_updated": "${new Date().toISOString().split('T')[0]}"
  }
}

Ensure the JSON is strictly valid, without markdown code fences or backticks.`;

    const userPrompt = `Generate complete Zambian ECZ Curriculum Study Notes for:
- Subject: ${subject}
- Grade Level: ${grade_level}
- Topic: ${topic_title}
- Unit Name: ${unit_name || 'Curriculum Unit'}
- Syllabus Code Reference: ${syllabus_code || `ECZ-${subject.slice(0, 3).toUpperCase()}-${grade_level.replace(/[^0-9]/g, '') || '10'}`}
- Additional Instructions from Teacher: ${additional_instructions || 'Focus on thorough explanations, real-life Zambian examples, step-by-step worked solutions, and ECZ examination readiness.'}

Output ONLY the JSON object.`;

    const response = await generateSyllabusContentWithRetry({
      model: 'gemini-4-hydrogen',
      contents: [
        { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }
      ],
      config: {
        responseMimeType: 'application/json',
      },
    });

    const responseText = response.text || '';
    let parsedData: any;
    try {
      // Strip potential backticks if returned despite prompt
      const cleaned = responseText.replace(/^```json\s*/i, '').replace(/\s*```$/, '').trim();
      parsedData = JSON.parse(cleaned);
    } catch (parseError) {
      console.error('Failed to parse Gemini JSON response:', parseError, responseText);
      return res.status(500).json({
        error: 'Failed to parse AI generated syllabus notes. Please try again.',
        raw: responseText,
      });
    }

    parsedData.sample_questions = [];

    return res.json({
      success: true,
      source: 'gemini-4-hydrogen',
      data: parsedData,
    });
  } catch (error: any) {
    const safeStatus = extractGeminiHttpStatus(error);
    const friendly = formatGeminiErrorMessage(
      error,
      'An error occurred while generating topical notes with Gemini AI.'
    );
    if (safeStatus === 429 || safeStatus === 403 || safeStatus === 400) {
      console.warn(`Gemini syllabus notes upstream status ${safeStatus}: ${friendly}`);
    } else {
      console.error('Gemini syllabus note generation error:', error);
    }
    return res.status(safeStatus).json({ error: friendly });
  }
});

function extractGeminiHttpStatus(err: any): number {
  const direct = Number(err?.status || err?.code);
  if (direct >= 400 && direct < 600) return direct;
  const raw = String(err?.message || '').replace(/^ApiError:\s*/i, '').trim();
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      const nested = Number(parsed?.error?.code || parsed?.code);
      if (nested >= 400 && nested < 600) return nested;
    } catch {
      // ignore parse failure
    }
  }
  return 500;
}

function formatGeminiErrorMessage(err: any, fallback: string): string {
  const status = extractGeminiHttpStatus(err);
  const raw = String(err?.message || '').replace(/^ApiError:\s*/i, '').trim();
  let extractedMsg = raw;

  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.error?.message) extractedMsg = String(parsed.error.message);
      else if (parsed?.message) extractedMsg = String(parsed.message);
    } catch {
      // Keep raw string if not JSON
    }
  }

  if (status === 429 || /RESOURCE_EXHAUSTED|exceeded your current quota|rate limit/i.test(extractedMsg)) {
    return 'Gemini API quota or rate limit exceeded (429). Wait a moment and retry, or check your API key plan in the Settings > Secrets panel.';
  }
  if (status === 403 || status === 400 && /API_KEY_INVALID|PERMISSION_DENIED/i.test(extractedMsg)) {
    return 'Gemini API key permission denied or invalid. Please check or select a valid API key in the Settings > Secrets panel.';
  }

  return extractedMsg || fallback;
}

async function generateSyllabusContentWithRetry(params: Parameters<GoogleGenAI['models']['generateContent']>[0]) {
  const ai = getGeminiClient();
  try {
    return await ai.models.generateContent(params);
  } catch (err: any) {
    const status = extractGeminiHttpStatus(err);
    if (status === 503) {
      await new Promise((r) => setTimeout(r, 1500));
      return await ai.models.generateContent(params);
    }
    if (status === 429) {
      // Wait briefly and fall back to gemini-3.1-flash-lite (separate free-tier quota bucket) if using gemini-4-hydrogen
      await new Promise((r) => setTimeout(r, 1200));
      const fallbackModel =
        params.model === 'gemini-4-hydrogen' ? 'gemini-3.1-flash-lite' : params.model;
      try {
        return await ai.models.generateContent({
          ...params,
          model: fallbackModel,
        });
      } catch (fallbackErr: any) {
        if (fallbackModel !== params.model && extractGeminiHttpStatus(fallbackErr) === 429) {
          throw err;
        }
        throw fallbackErr;
      }
    }
    throw err;
  }
}

// Vite middleware in dev or static files in production
const isProduction = process.env.NODE_ENV === 'production';

export function attachLiveClassroomSignaling(httpServer: http.Server, targetApp = app) {
  // -------------------------------------------------------------------------
  // Real-Time Classroom & WebRTC Signaling (/ws/live-lessons + HTTPS Relay)
  // -------------------------------------------------------------------------
  interface LiveSignalTransport {
    isOpen: () => boolean;
    send: (serialized: string) => void;
  }
  interface LiveParticipant {
    peerId: string;
    userId: number;
    name: string;
    role: string;
    isHost: boolean;
    micEnabled: boolean;
    camEnabled: boolean;
    screenSharing: boolean;
    handRaised: boolean;
    joinedAt: string;
    connKey: string;
    transport: LiveSignalTransport;
  }
  interface LiveChatMessage {
    id: string;
    peerId: string;
    userId: number;
    senderName: string;
    role: string;
    text: string;
    timestamp: string;
  }
  interface LiveWhiteboardState {
    isOpen: boolean;
    allowPupilDraw: boolean;
    background: 'blank' | 'grid' | 'lined' | 'chalkboard';
    items: any[];
  }
  interface WaitingJoinPeer {
    userId: number;
    studentId?: number;
    name: string;
    role: string;
    admissionNo?: string;
    classId?: number;
    micEnabled: boolean;
    camEnabled: boolean;
    connKey: string;
    transport: LiveSignalTransport;
    onAdmitted?: (participant: LiveParticipant) => void;
    requestedAt: string;
  }
  interface LiveRoomState {
    lessonId: string;
    participants: Map<string, LiveParticipant>;
    waitingPeers: Map<number, WaitingJoinPeer>;
    approvedUserIds: Set<number>;
    rejectedUserIds: Set<number>;
    chat: LiveChatMessage[];
    whiteboard: LiveWhiteboardState;
    ended: boolean;
  }
  interface LiveConnContext {
    connKey: string;
    authUser: any;
    transport: LiveSignalTransport;
    joinedRoom: LiveRoomState | null;
    selfParticipant: LiveParticipant | null;
  }
  interface HttpLiveRelaySession extends LiveConnContext {
    queue: any[];
    lastSeen: number;
  }

  const liveRooms = new Map<string, LiveRoomState>();
  const httpLiveConns = new Map<string, HttpLiveRelaySession>();

  const toPublicParticipant = (p: LiveParticipant) => ({
    peerId: p.peerId,
    userId: p.userId,
    name: p.name,
    role: p.role,
    isHost: p.isHost,
    micEnabled: p.micEnabled,
    camEnabled: p.camEnabled,
    screenSharing: p.screenSharing,
    handRaised: p.handRaised,
    joinedAt: p.joinedAt,
  });

  const toPublicWaitingPeer = (w: WaitingJoinPeer) => ({
    userId: w.userId,
    studentId: w.studentId,
    name: w.name,
    role: w.role,
    admissionNo: w.admissionNo,
    requestedAt: w.requestedAt,
  });

  const syncRoomFromPersistedState = (room: LiveRoomState) => {
    const existingLesson = (cachedEnvelope.state?.live_lessons || []).find(
      (l: any) => String(l.lesson_id) === room.lessonId
    );
    if (existingLesson) {
      room.ended = existingLesson.status === 'ended';
    }
    const nextApproved = new Set<number>();
    const nextRejected = new Set<number>();
    (cachedEnvelope.state?.live_lesson_join_requests || []).forEach((jr: any) => {
      if (String(jr.lesson_id) === room.lessonId) {
        const uid = Number(jr.user_id);
        if (jr.status === 'approved') nextApproved.add(uid);
        else if (jr.status === 'rejected') nextRejected.add(uid);
      }
    });
    room.approvedUserIds = nextApproved;
    room.rejectedUserIds = nextRejected;
  };

  const getOrCreateRoom = (lessonId: string): LiveRoomState => {
    let room = liveRooms.get(lessonId);
    if (!room) {
      const existingLesson = (cachedEnvelope.state?.live_lessons || []).find(
        (l: any) => String(l.lesson_id) === lessonId
      );
      room = {
        lessonId,
        participants: new Map(),
        waitingPeers: new Map(),
        approvedUserIds: new Set<number>(),
        rejectedUserIds: new Set<number>(),
        chat: [],
        whiteboard: {
          isOpen: Boolean(existingLesson?.allow_whiteboard_view),
          allowPupilDraw: Boolean(existingLesson?.allow_student_whiteboard),
          background: 'blank',
          items: [],
        },
        ended: existingLesson?.status === 'ended',
      };
      liveRooms.set(lessonId, room);
    }
    syncRoomFromPersistedState(room);
    return room;
  };

  const getWhiteboardPayloadForParticipant = (wb: LiveWhiteboardState, hostFlag: boolean) => ({
    isOpen: wb.isOpen,
    allowPupilDraw: wb.allowPupilDraw,
    background: wb.background,
    items: hostFlag || wb.isOpen ? wb.items : [],
  });

  onLiveStateSynced = () => {
    liveRooms.forEach((room) => {
      syncRoomFromPersistedState(room);
      const existingLesson = (cachedEnvelope.state?.live_lessons || []).find(
        (l: any) => String(l.lesson_id) === room.lessonId
      );
      const approvalOpen = existingLesson && existingLesson.require_join_approval === false;
      Array.from(room.waitingPeers.entries()).forEach(([uid, waiting]) => {
        if (room.rejectedUserIds.has(uid)) {
          room.waitingPeers.delete(uid);
          if (waiting.transport.isOpen()) {
            waiting.transport.send(
              JSON.stringify({
                type: 'join_request:decision',
                decision: 'rejected',
                message: 'Your request to join this live lesson was declined by the teacher.',
              })
            );
          }
          return;
        }
        if ((approvalOpen || room.approvedUserIds.has(uid)) && waiting.transport.isOpen()) {
          room.waitingPeers.delete(uid);
          const peerId = `${waiting.userId}:${crypto.randomUUID().slice(0, 8)}`;
          const admitted: LiveParticipant = {
            peerId,
            userId: waiting.userId,
            name: waiting.name,
            role: waiting.role,
            isHost: false,
            micEnabled: waiting.micEnabled,
            camEnabled: waiting.camEnabled,
            screenSharing: false,
            handRaised: false,
            joinedAt: new Date().toISOString(),
            connKey: waiting.connKey,
            transport: waiting.transport,
          };
          room.participants.set(peerId, admitted);
          waiting.onAdmitted?.(admitted);
          recordStudentLiveAttendance(room.lessonId, waiting.userId);
          waiting.transport.send(JSON.stringify({ type: 'join_request:decision', decision: 'approved' }));
          waiting.transport.send(
            JSON.stringify({
              type: 'room:init',
              selfPeerId: peerId,
              participants: Array.from(room.participants.values()).map(toPublicParticipant),
              waitingRequests: [],
              chat: room.chat,
              whiteboard: getWhiteboardPayloadForParticipant(room.whiteboard, false),
              ended: room.ended,
            })
          );
          broadcastToRoom(room, { type: 'participant:joined', participant: toPublicParticipant(admitted) }, peerId);
        }
      });
      // Always broadcast current waiting requests (including any submitted outside the room via HTTP sync) to active hosts
      broadcastWaitingListToHosts(room);
    });
  };

  const upsertJoinRequestState = (
    lessonId: string,
    userId: number,
    payload: {
      student_id?: number;
      requester_name: string;
      requester_role: string;
      admission_no?: string;
      class_id?: number;
      status: 'pending' | 'approved' | 'rejected';
      reviewed_by?: string;
    }
  ) => {
    if (!cachedEnvelope.initialized) return;
    const nowIso = new Date().toISOString();
    const list: any[] = Array.isArray(cachedEnvelope.state.live_lesson_join_requests)
      ? [...cachedEnvelope.state.live_lesson_join_requests]
      : [];
    const key = `${lessonId}::${userId}`;
    const idx = list.findIndex((r) => String(r.request_key || r.request_id) === key);
    const nextRec = {
      request_key: key,
      request_id: key,
      lesson_id: lessonId,
      user_id: userId,
      student_id: payload.student_id ?? list[idx]?.student_id,
      requester_name: payload.requester_name,
      student_name: payload.requester_name,
      requester_role: payload.requester_role,
      admission_no: payload.admission_no ?? list[idx]?.admission_no,
      class_id: payload.class_id ?? list[idx]?.class_id,
      status: payload.status,
      requested_at: list[idx]?.requested_at || nowIso,
      ...(payload.status !== 'pending' ? { reviewed_at: nowIso, reviewed_by: payload.reviewed_by || 'Host' } : {}),
    };
    if (idx !== -1) {
      list[idx] = nextRec;
    } else {
      list.unshift(nextRec);
    }
    writePersistedEnvelope({
      initialized: true,
      updated_at: nowIso,
      state: {
        ...cachedEnvelope.state,
        live_lesson_join_requests: list,
      },
    });
  };

  const broadcastToRoom = (room: LiveRoomState, payload: any, excludePeerId?: string) => {
    const serialized = JSON.stringify(payload);
    room.participants.forEach((participant) => {
      if (excludePeerId && participant.peerId === excludePeerId) return;
      if (participant.transport.isOpen()) {
        participant.transport.send(serialized);
      }
    });
  };

  const getCombinedWaitingListForRoom = (room: LiveRoomState) => {
    const map = new Map<number, ReturnType<typeof toPublicWaitingPeer>>();
    (cachedEnvelope.state?.live_lesson_join_requests || []).forEach((jr: any) => {
      if (String(jr.lesson_id) === room.lessonId && jr.status === 'pending') {
        const uid = Number(jr.user_id);
        if (uid > 0) {
          map.set(uid, {
            userId: uid,
            studentId: jr.student_id ? Number(jr.student_id) : undefined,
            name: String(jr.requester_name || jr.student_name || `Learner #${uid}`),
            role: String(jr.requester_role || 'student'),
            admissionNo: jr.admission_no ? String(jr.admission_no) : undefined,
            requestedAt: String(jr.requested_at || new Date().toISOString()),
          });
        }
      }
    });
    room.waitingPeers.forEach((w, uid) => {
      map.set(uid, toPublicWaitingPeer(w));
    });
    return Array.from(map.values());
  };

  const broadcastWaitingListToHosts = (room: LiveRoomState) => {
    const waitingList = getCombinedWaitingListForRoom(room);
    const payload = JSON.stringify({
      type: 'join_request:updated',
      waitingRequests: waitingList,
    });
    room.participants.forEach((p) => {
      if (p.isHost && p.transport.isOpen()) {
        p.transport.send(payload);
      }
    });
  };

  const recordStudentLiveAttendance = (lessonId: string, userId: number) => {
    if (!cachedEnvelope.initialized) return;
    const students: any[] = cachedEnvelope.state.students || [];
    const stu = students.find((s) => Number(s.user_id) === Number(userId));
    if (!stu) return;
    const attendanceKey = `${lessonId}::${stu.student_id}`;
    const existingList: any[] = Array.isArray(cachedEnvelope.state.live_lesson_attendance)
      ? [...cachedEnvelope.state.live_lesson_attendance]
      : [];
    const nowIso = new Date().toISOString();
    const idx = existingList.findIndex((a) => String(a.attendance_key) === attendanceKey);
    if (idx !== -1) {
      existingList[idx] = { ...existingList[idx], last_seen_at: nowIso };
    } else {
      existingList.push({
        attendance_key: attendanceKey,
        lesson_id: lessonId,
        student_id: Number(stu.student_id),
        student_name: `${stu.first_name || ''} ${stu.last_name || ''}`.trim() || `Student #${stu.student_id}`,
        admission_no: String(stu.admission_no || ''),
        class_id: Number(stu.class_id || 0),
        joined_at: nowIso,
        last_seen_at: nowIso,
      });
    }
    writePersistedEnvelope({
      initialized: true,
      updated_at: nowIso,
      state: {
        ...cachedEnvelope.state,
        live_lesson_attendance: existingList,
      },
    });
  };

  const leaveRoomForConn = (ctx: LiveConnContext) => {
    if (ctx.joinedRoom) {
      if (ctx.selfParticipant) {
        ctx.joinedRoom.participants.delete(ctx.selfParticipant.peerId);
        broadcastToRoom(ctx.joinedRoom, {
          type: 'participant:left',
          peerId: ctx.selfParticipant.peerId,
        });
      }
      const uid = Number(ctx.authUser?.id || 0);
      if (uid && ctx.joinedRoom.waitingPeers.has(uid)) {
        const w = ctx.joinedRoom.waitingPeers.get(uid);
        if (w && w.connKey === ctx.connKey) {
          ctx.joinedRoom.waitingPeers.delete(uid);
          broadcastWaitingListToHosts(ctx.joinedRoom);
        }
      }
      if (ctx.joinedRoom.participants.size === 0 && ctx.joinedRoom.waitingPeers.size === 0 && ctx.joinedRoom.ended) {
        liveRooms.delete(ctx.joinedRoom.lessonId);
      }
    }
    ctx.joinedRoom = null;
    ctx.selfParticipant = null;
  };

  const handleLiveSignalMessage = (ctx: LiveConnContext, msg: any) => {
    if (!msg || typeof msg.type !== 'string') return;
    const authUser = ctx.authUser;
    const userRole = String(authUser?.role || 'student');

    if (msg.type === 'room:join') {
      const lessonId = String(msg.lessonId || '').trim();
      if (!lessonId) {
        ctx.transport.send(JSON.stringify({ type: 'error', message: 'Missing lessonId.' }));
        return;
      }

      const lesson = cachedEnvelope.initialized
        ? (cachedEnvelope.state.live_lessons || []).find((l: any) => String(l.lesson_id) === lessonId)
        : undefined;
      const mType = String(lesson?.meeting_type || 'class_lesson');

      // Enforce tenant isolation + meeting audience and class scoping
      if (lesson && cachedEnvelope.initialized) {
        const primaryId = getPrimaryCampusId(cachedEnvelope.state);
        if (!assertTenantAccess(authUser, lesson.campus_id || primaryId)) {
          ctx.transport.send(JSON.stringify({ type: 'error', message: 'Forbidden: this live session belongs to another school tenant.' }));
          return;
        }
        if (mType === 'staff_meeting' && !STAFF_ROLES.includes(userRole)) {
          ctx.transport.send(JSON.stringify({ type: 'error', message: 'This meeting is restricted to members of staff.' }));
          return;
        }
        if (mType === 'parent_meeting' && !STAFF_ROLES.includes(userRole) && userRole !== 'parent') {
          ctx.transport.send(JSON.stringify({ type: 'error', message: 'This meeting is for parents, guardians, and staff.' }));
          return;
        }
        if (mType === 'class_lesson' && userRole === 'parent') {
          ctx.transport.send(JSON.stringify({ type: 'error', message: 'This session is a class lesson for pupils and teachers.' }));
          return;
        }
        if (userRole === 'student' && mType === 'class_lesson' && lesson.class_id && Number(lesson.class_id) > 0) {
          const students: any[] = cachedEnvelope.state.students || [];
          const stu = students.find(
            (s) =>
              (authUser.student_id != null && Number(s.student_id) === Number(authUser.student_id)) ||
              (s.user_id != null && Number(s.user_id) === Number(authUser.id))
          );
          if (stu?.class_id && Number(lesson.class_id) !== Number(stu.class_id)) {
            ctx.transport.send(
              JSON.stringify({
                type: 'error',
                message: `This live lesson is only open to pupils enrolled in ${lesson.class_name || 'that class'}.`,
              })
            );
            return;
          }
        }
        if (userRole === 'parent' && mType === 'parent_meeting' && lesson.class_id && Number(lesson.class_id) > 0) {
          const students: any[] = cachedEnvelope.state.students || [];
          const myKids = students.filter((s) => Number(s.parent_id) === Number(authUser.id));
          if (myKids.length > 0 && !myKids.some((k) => Number(k.class_id) === Number(lesson.class_id))) {
            ctx.transport.send(JSON.stringify({ type: 'error', message: 'This parent meeting is scheduled for another class.' }));
            return;
          }
        }
      }

      const isHost =
        mType === 'staff_meeting'
          ? ['superadmin', 'admin', 'headteacher', 'deputy_headteacher'].includes(userRole) ||
            (lesson?.host_user_id
              ? Number(lesson.host_user_id) === Number(authUser.id)
              : STAFF_ROLES.includes(userRole))
          : STAFF_ROLES.includes(userRole);

      if (ctx.joinedRoom && ctx.selfParticipant) {
        if (ctx.joinedRoom.lessonId === lessonId) {
          ctx.transport.send(
            JSON.stringify({
              type: 'room:init',
              selfPeerId: ctx.selfParticipant.peerId,
              participants: Array.from(ctx.joinedRoom.participants.values()).map(toPublicParticipant),
              waitingRequests: ctx.selfParticipant.isHost
                ? getCombinedWaitingListForRoom(ctx.joinedRoom)
                : [],
              chat: ctx.joinedRoom.chat,
              whiteboard: getWhiteboardPayloadForParticipant(ctx.joinedRoom.whiteboard, ctx.selfParticipant.isHost),
              ended: ctx.joinedRoom.ended,
            })
          );
          return;
        }
        leaveRoomForConn(ctx);
      }

      const room = getOrCreateRoom(lessonId);
      if (room.ended && isHost && msg.reactivate) {
        room.ended = false;
      }

      const cleanName = String(msg.displayName || authUser.privileges?.full_name || authUser.username || 'Participant')
        .trim()
        .slice(0, 80);

      const admitParticipantIntoRoom = (
        targetRoom: LiveRoomState,
        targetConn: LiveConnContext,
        opts: { userId: number; name: string; role: string; isHost: boolean; micEnabled: boolean; camEnabled: boolean }
      ) => {
        // Remove any stale peer connection belonging to this same user so reconnects never leave ghost tiles
        Array.from(targetRoom.participants.entries()).forEach(([oldPeerId, existingPeer]) => {
          if (Number(existingPeer.userId) === Number(opts.userId) && existingPeer.connKey !== targetConn.connKey) {
            targetRoom.participants.delete(oldPeerId);
            broadcastToRoom(targetRoom, { type: 'participant:left', peerId: oldPeerId });
          }
        });

        const peerId = `${opts.userId}:${crypto.randomUUID().slice(0, 8)}`;
        const participant: LiveParticipant = {
          peerId,
          userId: opts.userId,
          name: opts.name,
          role: opts.role,
          isHost: opts.isHost,
          micEnabled: opts.micEnabled,
          camEnabled: opts.camEnabled,
          screenSharing: false,
          handRaised: false,
          joinedAt: new Date().toISOString(),
          connKey: targetConn.connKey,
          transport: targetConn.transport,
        };
        targetRoom.participants.set(peerId, participant);
        if (opts.role === 'student') {
          recordStudentLiveAttendance(targetRoom.lessonId, opts.userId);
        }
        if (targetConn.transport.isOpen()) {
          targetConn.transport.send(
            JSON.stringify({
              type: 'room:init',
              selfPeerId: peerId,
              participants: Array.from(targetRoom.participants.values()).map(toPublicParticipant),
              waitingRequests: opts.isHost ? getCombinedWaitingListForRoom(targetRoom) : [],
              chat: targetRoom.chat,
              whiteboard: getWhiteboardPayloadForParticipant(targetRoom.whiteboard, opts.isHost),
              ended: targetRoom.ended,
            })
          );
        }
        broadcastToRoom(
          targetRoom,
          {
            type: 'participant:joined',
            participant: toPublicParticipant(participant),
          },
          peerId
        );
        return participant;
      };

      const requiresApproval = !isHost && userRole === 'student' && mType === 'class_lesson' && lesson?.require_join_approval !== false;
      if (requiresApproval && !room.approvedUserIds.has(Number(authUser.id))) {
        const persistedReq = (cachedEnvelope.state?.live_lesson_join_requests || []).find(
          (jr: any) => String(jr.lesson_id) === lessonId && Number(jr.user_id) === Number(authUser.id)
        );
        if (msg.reRequest === true) {
          room.rejectedUserIds.delete(Number(authUser.id));
        }
        if (persistedReq?.status === 'approved') {
          room.approvedUserIds.add(Number(authUser.id));
        } else if (msg.reRequest !== true && (room.rejectedUserIds.has(Number(authUser.id)) || persistedReq?.status === 'rejected')) {
          ctx.transport.send(
            JSON.stringify({
              type: 'join_request:decision',
              decision: 'rejected',
              message: 'Your request to join this live lesson was declined by the teacher.',
            })
          );
          return;
        } else {
          const students: any[] = cachedEnvelope.state.students || [];
          const stu = students.find(
            (s) =>
              (authUser.student_id != null && Number(s.student_id) === Number(authUser.student_id)) ||
              (s.user_id != null && Number(s.user_id) === Number(authUser.id))
          );
          const waitingEntry: WaitingJoinPeer = {
            userId: Number(authUser.id),
            studentId: stu ? Number(stu.student_id) : undefined,
            name: cleanName,
            role: userRole,
            admissionNo: stu ? String(stu.admission_no || '') : undefined,
            classId: stu ? Number(stu.class_id || 0) : undefined,
            micEnabled: Boolean(msg.micEnabled),
            camEnabled: Boolean(msg.camEnabled),
            connKey: ctx.connKey,
            transport: ctx.transport,
            onAdmitted: (admitted) => {
              ctx.selfParticipant = admitted;
            },
            requestedAt: new Date().toISOString(),
          };
          room.waitingPeers.set(Number(authUser.id), waitingEntry);
          ctx.joinedRoom = room;
          upsertJoinRequestState(lessonId, Number(authUser.id), {
            student_id: waitingEntry.studentId,
            requester_name: cleanName,
            requester_role: userRole,
            admission_no: waitingEntry.admissionNo,
            class_id: waitingEntry.classId,
            status: 'pending',
          });
          ctx.transport.send(
            JSON.stringify({
              type: 'room:waiting_approval',
              lessonId,
              status: 'pending',
              message: 'Join request sent to your teacher. You will enter automatically once approved.',
            })
          );
          broadcastWaitingListToHosts(room);
          return;
        }
      }

      const participant = admitParticipantIntoRoom(room, ctx, {
        userId: Number(authUser.id),
        name: cleanName,
        role: userRole,
        isHost,
        micEnabled: Boolean(msg.micEnabled),
        camEnabled: Boolean(msg.camEnabled),
      });
      ctx.joinedRoom = room;
      ctx.selfParticipant = participant;
      return;
    }

    if (ctx.joinedRoom && ctx.selfParticipant?.isHost && (msg.type === 'join_request:review' || msg.type === 'join_request:approve_all')) {
      const room = ctx.joinedRoom;
      const reviewerName = ctx.selfParticipant.name;
      const reviewSingleUser = (targetUserId: number, decision: 'approved' | 'rejected') => {
        const waiting = room.waitingPeers.get(targetUserId);
        if (decision === 'approved') {
          room.rejectedUserIds.delete(targetUserId);
          room.approvedUserIds.add(targetUserId);
          if (waiting && waiting.transport.isOpen()) {
            room.waitingPeers.delete(targetUserId);
            const peerId = `${waiting.userId}:${crypto.randomUUID().slice(0, 8)}`;
            const admitted: LiveParticipant = {
              peerId,
              userId: waiting.userId,
              name: waiting.name,
              role: waiting.role,
              isHost: false,
              micEnabled: waiting.micEnabled,
              camEnabled: waiting.camEnabled,
              screenSharing: false,
              handRaised: false,
              joinedAt: new Date().toISOString(),
              connKey: waiting.connKey,
              transport: waiting.transport,
            };
            room.participants.set(peerId, admitted);
            waiting.onAdmitted?.(admitted);
            recordStudentLiveAttendance(room.lessonId, waiting.userId);
            waiting.transport.send(JSON.stringify({ type: 'join_request:decision', decision: 'approved' }));
            waiting.transport.send(
              JSON.stringify({
                type: 'room:init',
                selfPeerId: peerId,
                participants: Array.from(room.participants.values()).map(toPublicParticipant),
                waitingRequests: [],
                chat: room.chat,
                whiteboard: getWhiteboardPayloadForParticipant(room.whiteboard, false),
                ended: room.ended,
              })
            );
            broadcastToRoom(room, { type: 'participant:joined', participant: toPublicParticipant(admitted) }, peerId);
          }
          upsertJoinRequestState(room.lessonId, targetUserId, {
            student_id: waiting?.studentId,
            requester_name: waiting?.name || `User #${targetUserId}`,
            requester_role: waiting?.role || 'student',
            admission_no: waiting?.admissionNo,
            class_id: waiting?.classId,
            status: 'approved',
            reviewed_by: reviewerName,
          });
        } else {
          room.approvedUserIds.delete(targetUserId);
          room.rejectedUserIds.add(targetUserId);
          if (waiting) {
            room.waitingPeers.delete(targetUserId);
            if (waiting.transport.isOpen()) {
              waiting.transport.send(
                JSON.stringify({
                  type: 'join_request:decision',
                  decision: 'rejected',
                  message: `${reviewerName} declined your request to join this session.`,
                })
              );
            }
          }
          upsertJoinRequestState(room.lessonId, targetUserId, {
            student_id: waiting?.studentId,
            requester_name: waiting?.name || `User #${targetUserId}`,
            requester_role: waiting?.role || 'student',
            admission_no: waiting?.admissionNo,
            class_id: waiting?.classId,
            status: 'rejected',
            reviewed_by: reviewerName,
          });
        }
      };

      if (msg.type === 'join_request:approve_all') {
        Array.from(room.waitingPeers.keys()).forEach((uid) => reviewSingleUser(uid, 'approved'));
      } else {
        const targetUid = Number(msg.targetUserId);
        const decision = msg.decision === 'rejected' ? 'rejected' : 'approved';
        if (targetUid > 0) reviewSingleUser(targetUid, decision);
      }
      broadcastWaitingListToHosts(room);
      return;
    }

    if (!ctx.joinedRoom || !ctx.selfParticipant) return;
    const joinedRoom = ctx.joinedRoom;
    const selfParticipant = ctx.selfParticipant;

    if (msg.type === 'room:leave') {
      leaveRoomForConn(ctx);
      return;
    }

    if (msg.type === 'media:state') {
      if (typeof msg.micEnabled === 'boolean') selfParticipant.micEnabled = msg.micEnabled;
      if (typeof msg.camEnabled === 'boolean') selfParticipant.camEnabled = msg.camEnabled;
      if (typeof msg.screenSharing === 'boolean') {
        if (msg.screenSharing && !selfParticipant.isHost) {
          const linkedLesson = (cachedEnvelope.state?.live_lessons || []).find(
            (l: any) => String(l.lesson_id) === joinedRoom.lessonId
          );
          if (linkedLesson && linkedLesson.allow_student_screen_share === false) {
            selfParticipant.screenSharing = false;
            ctx.transport.send(
              JSON.stringify({
                type: 'error',
                message: 'Screen sharing is disabled for pupils in this lesson.',
              })
            );
          } else {
            selfParticipant.screenSharing = true;
          }
        } else {
          selfParticipant.screenSharing = msg.screenSharing;
        }
      }
      broadcastToRoom(joinedRoom, {
        type: 'participant:updated',
        participant: toPublicParticipant(selfParticipant),
      });
      return;
    }

    if (msg.type === 'whiteboard:state') {
      if (!selfParticipant.isHost) return;
      if (typeof msg.isOpen === 'boolean') joinedRoom.whiteboard.isOpen = msg.isOpen;
      if (typeof msg.allowPupilDraw === 'boolean') {
        joinedRoom.whiteboard.allowPupilDraw = msg.allowPupilDraw;
      }
      if (
        msg.background === 'blank' ||
        msg.background === 'grid' ||
        msg.background === 'lined' ||
        msg.background === 'chalkboard'
      ) {
        joinedRoom.whiteboard.background = msg.background;
      }
      joinedRoom.participants.forEach((participant) => {
        if (participant.transport.isOpen()) {
          participant.transport.send(
            JSON.stringify({
              type: 'whiteboard:state_updated',
              by: selfParticipant.name,
              whiteboard: getWhiteboardPayloadForParticipant(joinedRoom.whiteboard, participant.isHost),
            })
          );
        }
      });
      return;
    }

    if (msg.type === 'whiteboard:item_add') {
      if (!selfParticipant.isHost && !(joinedRoom.whiteboard.isOpen && joinedRoom.whiteboard.allowPupilDraw)) return;
      const item = msg.item;
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.id !== 'string' ||
        !item.id.trim() ||
        typeof item.kind !== 'string'
      ) {
        return;
      }
      if (joinedRoom.whiteboard.items.some((existing: any) => existing.id === item.id)) {
        return;
      }
      const safeItem = {
        ...item,
        id: item.id.slice(0, 80),
        authorId: selfParticipant.userId,
        authorName: selfParticipant.name,
        createdAt: item.createdAt || new Date().toISOString(),
      };
      joinedRoom.whiteboard.items.push(safeItem);
      if (joinedRoom.whiteboard.items.length > 2000) {
        joinedRoom.whiteboard.items = joinedRoom.whiteboard.items.slice(-2000);
      }
      joinedRoom.participants.forEach((participant) => {
        if (participant.peerId === selfParticipant.peerId) return;
        if (!participant.isHost && !joinedRoom.whiteboard.isOpen) return;
        if (participant.transport.isOpen()) {
          participant.transport.send(
            JSON.stringify({
              type: 'whiteboard:item_added',
              item: safeItem,
            })
          );
        }
      });
      return;
    }

    if (msg.type === 'whiteboard:item_remove') {
      if (!selfParticipant.isHost && !(joinedRoom.whiteboard.isOpen && joinedRoom.whiteboard.allowPupilDraw)) return;
      const itemId = String(msg.itemId || '').trim();
      if (!itemId) return;
      const targetItem = joinedRoom.whiteboard.items.find((i: any) => i.id === itemId);
      if (!targetItem) return;
      if (!selfParticipant.isHost && Number(targetItem.authorId) !== selfParticipant.userId) {
        return;
      }
      joinedRoom.whiteboard.items = joinedRoom.whiteboard.items.filter((i: any) => i.id !== itemId);
      broadcastToRoom(joinedRoom, {
        type: 'whiteboard:item_removed',
        itemId,
      });
      return;
    }

    if (msg.type === 'whiteboard:undo') {
      if (!selfParticipant.isHost && !(joinedRoom.whiteboard.isOpen && joinedRoom.whiteboard.allowPupilDraw)) return;
      let removedId: string | null = null;
      if (selfParticipant.isHost) {
        const popped = joinedRoom.whiteboard.items.pop();
        if (popped) removedId = popped.id;
      } else {
        for (let idx = joinedRoom.whiteboard.items.length - 1; idx >= 0; idx--) {
          if (Number(joinedRoom.whiteboard.items[idx].authorId) === selfParticipant.userId) {
            removedId = joinedRoom.whiteboard.items[idx].id;
            joinedRoom.whiteboard.items.splice(idx, 1);
            break;
          }
        }
      }
      if (removedId) {
        broadcastToRoom(joinedRoom, {
          type: 'whiteboard:item_removed',
          itemId: removedId,
        });
      }
      return;
    }

    if (msg.type === 'whiteboard:clear') {
      if (!selfParticipant.isHost) return;
      joinedRoom.whiteboard.items = [];
      broadcastToRoom(joinedRoom, {
        type: 'whiteboard:cleared',
        by: selfParticipant.name,
      });
      return;
    }

    if (msg.type === 'hand:toggle') {
      selfParticipant.handRaised = typeof msg.handRaised === 'boolean'
        ? msg.handRaised
        : !selfParticipant.handRaised;
      broadcastToRoom(joinedRoom, {
        type: 'participant:updated',
        participant: toPublicParticipant(selfParticipant),
      });
      return;
    }

    if (msg.type === 'chat:message') {
      const text = String(msg.text || '').trim().slice(0, 1000);
      if (!text) return;
      const chatMsg: LiveChatMessage = {
        id: crypto.randomUUID(),
        peerId: selfParticipant.peerId,
        userId: selfParticipant.userId,
        senderName: selfParticipant.name,
        role: selfParticipant.role,
        text,
        timestamp: new Date().toISOString(),
      };
      joinedRoom.chat.push(chatMsg);
      if (joinedRoom.chat.length > 150) {
        joinedRoom.chat = joinedRoom.chat.slice(-150);
      }
      broadcastToRoom(joinedRoom, {
        type: 'chat:message',
        message: chatMsg,
      });
      return;
    }

    if (msg.type === 'webrtc:offer' || msg.type === 'webrtc:answer' || msg.type === 'webrtc:ice') {
      const targetPeerId = String(msg.targetPeerId || '');
      const target = joinedRoom.participants.get(targetPeerId);
      if (!target || !target.transport.isOpen()) return;
      target.transport.send(
        JSON.stringify({
          type: msg.type,
          fromPeerId: selfParticipant.peerId,
          sdp: msg.sdp,
          candidate: msg.candidate,
        })
      );
      return;
    }

    if (msg.type === 'room:host_mute_all') {
      if (!selfParticipant.isHost) return;
      joinedRoom.participants.forEach((p) => {
        if (!p.isHost) {
          p.micEnabled = false;
          if (p.transport.isOpen()) {
            p.transport.send(JSON.stringify({ type: 'room:mute_command', by: selfParticipant.name }));
          }
        }
      });
      broadcastToRoom(joinedRoom, {
        type: 'room:participants',
        participants: Array.from(joinedRoom.participants.values()).map(toPublicParticipant),
      });
      return;
    }

    if (msg.type === 'room:host_mute_peer') {
      if (!selfParticipant.isHost) return;
      const targetPeerId = String(msg.targetPeerId || '');
      const target = joinedRoom.participants.get(targetPeerId);
      if (target && !target.isHost) {
        target.micEnabled = false;
        if (target.transport.isOpen()) {
          target.transport.send(JSON.stringify({ type: 'room:mute_command', by: selfParticipant.name }));
        }
        broadcastToRoom(joinedRoom, {
          type: 'participant:updated',
          participant: toPublicParticipant(target),
        });
      }
      return;
    }

    if (msg.type === 'room:host_lower_all_hands') {
      if (!selfParticipant.isHost) return;
      joinedRoom.participants.forEach((p) => {
        p.handRaised = false;
      });
      broadcastToRoom(joinedRoom, {
        type: 'room:participants',
        participants: Array.from(joinedRoom.participants.values()).map(toPublicParticipant),
      });
      return;
    }

    if (msg.type === 'room:end') {
      if (!selfParticipant.isHost) return;
      joinedRoom.ended = true;
      if (cachedEnvelope.initialized && Array.isArray(cachedEnvelope.state.live_lessons)) {
        const nowIso = new Date().toISOString();
        const nextLessons = cachedEnvelope.state.live_lessons.map((l: any) =>
          String(l.lesson_id) === joinedRoom.lessonId
            ? { ...l, status: 'ended', ended_at: nowIso }
            : l
        );
        writePersistedEnvelope({
          initialized: true,
          updated_at: nowIso,
          state: {
            ...cachedEnvelope.state,
            live_lessons: nextLessons,
          },
        });
      }
      broadcastToRoom(joinedRoom, {
        type: 'room:ended',
        endedBy: selfParticipant.name,
      });
      return;
    }
  };

  // HTTPS Classroom Relay Endpoints (automatic fallback when WebSocket upgrade is unavailable/blocked)
  const getOrCreateHttpConn = (connId: string, authUser: any): HttpLiveRelaySession => {
    const key = `http:${connId}`;
    let sess = httpLiveConns.get(key);
    if (!sess || Number(sess.authUser?.id) !== Number(authUser.id)) {
      if (sess) leaveRoomForConn(sess);
      const created: HttpLiveRelaySession = {
        connKey: key,
        authUser,
        queue: [],
        lastSeen: Date.now(),
        joinedRoom: null,
        selfParticipant: null,
        transport: {
          isOpen: () => Date.now() - created.lastSeen < 60000,
          send: (serialized: string) => {
            try {
              created.queue.push(JSON.parse(serialized));
              if (created.queue.length > 500) {
                created.queue = created.queue.slice(-500);
              }
            } catch {
              // Ignore malformed payload
            }
          },
        },
      };
      httpLiveConns.set(key, created);
      sess = created;
    }
    sess.lastSeen = Date.now();
    return sess;
  };

  targetApp.post('/api/node-live/signal', async (req, res) => {
    await ensureSqlHydrated();
    const user = getAuthenticatedNodeUser(req);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    }
    const connId = String(req.body?.connId || '').trim().slice(0, 80);
    if (!connId) {
      return res.status(400).json({ success: false, message: 'Missing connId.' });
    }
    const sess = getOrCreateHttpConn(connId, user);
    handleLiveSignalMessage(sess, req.body);
    const events = sess.queue.splice(0, sess.queue.length);
    if (req.body?.type === 'room:leave') {
      httpLiveConns.delete(sess.connKey);
    }
    return res.json({ success: true, events });
  });

  targetApp.get('/api/node-live/events', async (req, res) => {
    await ensureSqlHydrated();
    const user = getAuthenticatedNodeUser(req);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    }
    const connId = String(req.query.connId || '').trim().slice(0, 80);
    if (!connId) {
      return res.status(400).json({ success: false, message: 'Missing connId.' });
    }
    const sess = httpLiveConns.get(`http:${connId}`);
    if (!sess || Number(sess.authUser?.id) !== Number(user.id)) {
      return res.json({ success: true, events: [], expired: true });
    }
    sess.lastSeen = Date.now();
    const events = sess.queue.splice(0, sess.queue.length);
    return res.json({ success: true, events });
  });

  const relaySweepTimer = setInterval(() => {
    const now = Date.now();
    httpLiveConns.forEach((sess, key) => {
      if (now - sess.lastSeen > 55000) {
        leaveRoomForConn(sess);
        httpLiveConns.delete(key);
      }
    });
  }, 15000);
  if (typeof relaySweepTimer.unref === 'function') {
    relaySweepTimer.unref();
  }

  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '';
    let searchParams: URLSearchParams | null = null;
    try {
      const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
      searchParams = parsedUrl.searchParams;
    } catch {
      return;
    }

    if (pathname !== '/ws/live-lessons') {
      return;
    }

    const cookies = parseCookies(req as any);
    const token =
      searchParams?.get('token') ||
      cookies['ryn_node_sid'] ||
      cookies['educore_node_sid'] ||
      undefined;
    const verified = verifySessionToken(token);
    const users: any[] =
      cachedEnvelope.state.users && cachedEnvelope.state.users.length > 0
        ? cachedEnvelope.state.users
        : DEFAULT_SEED_USERS;
    const authUser = verified ? users.find((u) => Number(u.id) === Number(verified.uid)) : null;

    wss.handleUpgrade(req, socket, head, (ws) => {
      if (!verified || !authUser) {
        ws.send(
          JSON.stringify({
            type: 'error',
            code: 'AUTH_REQUIRED',
            message: 'Live classroom session expired or not signed in on server. Please sign out and sign in again.',
          })
        );
        ws.close(4401, 'Session authentication required');
        return;
      }
      (ws as any).__authUser = authUser;
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket) => {
    const authUser = (ws as any).__authUser;
    const connCtx: LiveConnContext = {
      connKey: `ws:${crypto.randomUUID()}`,
      authUser,
      joinedRoom: null,
      selfParticipant: null,
      transport: {
        isOpen: () => ws.readyState === WebSocket.OPEN,
        send: (serialized: string) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(serialized);
          }
        },
      },
    };
    let isAlive = true;

    ws.on('pong', () => {
      isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      handleLiveSignalMessage(connCtx, msg);
    });

    ws.on('close', () => {
      leaveRoomForConn(connCtx);
    });

    const pingTimer = setInterval(() => {
      if (!isAlive) {
        clearInterval(pingTimer);
        ws.terminate();
        return;
      }
      isAlive = false;
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, 25000);

    ws.on('close', () => clearInterval(pingTimer));
  });

  httpServer.on('close', () => {
    clearInterval(relaySweepTimer);
    onLiveStateSynced = null;
    try {
      wss.close();
    } catch {
      // Ignore
    }
  });
}

async function startServer() {
  await Promise.race([
    ensureSqlHydrated(),
    new Promise<void>((resolve) => setTimeout(resolve, 2000)),
  ]);
  const httpServer = http.createServer(app);
  attachLiveClassroomSignaling(httpServer, app);

  // Serve root schema.sql DDL template reliably on both API and static path
  const schemaSqlPath = path.resolve(__dirname, 'schema.sql');
  app.get(['/api/setup/schema.sql', '/schema.sql'], (_req, res) => {
    if (!fs.existsSync(schemaSqlPath)) {
      return res.status(404).type('text/plain').send('schema.sql not found');
    }
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="schema.sql"');
    return res.sendFile(schemaSqlPath);
  });

  // Never fall through to SPA HTML for PHP backend probes or missing phonics WAV files
  app.all(['/backend-php', '/backend-php/*', '/cpanel_ready/backend-php', '/cpanel_ready/backend-php/*'], (_req, res) => {
    return res.status(404).json({
      success: false,
      message: 'PHP backend endpoints are not available on the Node runtime.',
    });
  });

  app.get('/phonics-audio/:folder/:file', (req, res) => {
    const folder = String(req.params.folder || '').trim();
    const file = String(req.params.file || '').trim();
    if (!['kore', 'zephyr', 'words', 'sentences'].includes(folder) || !/^[a-z0-9_-]+\.wav$/i.test(file)) {
      return res.status(404).type('text/plain').send('Phonics audio asset not found.');
    }
    const safePath = resolveSafePhonicsPath(folder, file);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).type('text/plain').send('Phonics audio asset not found.');
    }
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    return res.sendFile(safePath);
  });

  app.all('/phonics-audio/*', (_req, res) => {
    return res.status(404).type('text/plain').send('Phonics audio asset not found.');
  });

  // Return JSON 404 for unknown /api/* routes in both development and production
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      const reqPath = req.path || '/';
      if (reqPath === '/' || reqPath === '/index.html' || reqPath === '/@vite/client') {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
      }
      next();
    });
    if (hmrDisabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) return next();
          const patched = result.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled (DISABLE_HMR=true) */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            )
            .replace(
              'else throw new SendBeforeConnectError("invoke was called before connect");',
              'else return;'
            );
          res.status(200).set('Content-Type', 'application/javascript; charset=utf-8').send(patched);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const distIndexPath = path.resolve(distPath, 'index.html');
    if (!fs.existsSync(distIndexPath)) {
      console.warn(`Warning: Production build missing at ${distIndexPath}. Run "npm run build" before starting.`);
    }
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('registerSW.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          res.setHeader('Pragma', 'no-cache');
        } else if (/\.(wav|mp3|ogg)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }));
    app.all('/assets/*', (_req, res) => {
      return res.status(404).type('text/plain').send('Static asset not found.');
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(503).send('Application build is preparing. Please refresh shortly.');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`RYN SMS Server with Gemini AI & Live WebRTC Signaling running on http://0.0.0.0:${port}`);
  });
}

if (process.env.NODE_ENV !== 'test' && process.env.RYN_NO_LISTEN !== '1') {
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled async rejection caught by server guard:', reason);
  });
  startServer().catch((err) => {
    console.error('Server startup error:', err);
    process.exit(1);
  });
}

export function resetServerStateForTest(nextState: Record<string, any>, initialized = true) {
  writePersistedEnvelope({
    initialized,
    updated_at: new Date().toISOString(),
    state: nextState,
  });
}

export { app, SESSION_SECRET };
