import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export const SCRYPT_PREFIX = 'scrypt:';

export function isScryptHash(storedHash: string): boolean {
  return String(storedHash || '').startsWith(SCRYPT_PREFIX);
}

export function isPhpBcryptHash(storedHash: string): boolean {
  const s = String(storedHash || '').trim();
  return s.startsWith('$2y$') || s.startsWith('$2a$') || s.startsWith('$2b$');
}

export function normalizePhpBcryptPrefix(hash: string): string {
  const trimmed = String(hash || '').trim();
  if (trimmed.startsWith('$2y$')) {
    return '$2a$' + trimmed.slice(4);
  }
  return trimmed;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${SCRYPT_PREFIX}${salt}:${derived}`;
}

export function verifyPasswordCrossCompatible(
  password: string,
  storedHash: string
): { valid: boolean; needsUpgradeToScrypt: boolean } {
  const candidate = String(password ?? '');
  const stored = String(storedHash ?? '').trim();
  if (!stored) return { valid: false, needsUpgradeToScrypt: false };

  if (isScryptHash(stored)) {
    const [, salt, derived] = stored.split(':');
    if (!salt || !derived) return { valid: false, needsUpgradeToScrypt: false };
    try {
      const check = crypto.scryptSync(candidate, salt, 64);
      const target = Buffer.from(derived, 'hex');
      if (check.length !== target.length) return { valid: false, needsUpgradeToScrypt: false };
      return { valid: crypto.timingSafeEqual(check, target), needsUpgradeToScrypt: false };
    } catch {
      return { valid: false, needsUpgradeToScrypt: false };
    }
  }

  if (isPhpBcryptHash(stored)) {
    try {
      const normalized = normalizePhpBcryptPrefix(stored);
      const valid = bcrypt.compareSync(candidate, normalized);
      return { valid, needsUpgradeToScrypt: valid };
    } catch {
      return { valid: false, needsUpgradeToScrypt: false };
    }
  }

  // Legacy plaintext compatibility only when no hash prefix is present
  if (!stored.startsWith('$')) {
    const valid = candidate === stored;
    return { valid, needsUpgradeToScrypt: valid };
  }

  return { valid: false, needsUpgradeToScrypt: false };
}
