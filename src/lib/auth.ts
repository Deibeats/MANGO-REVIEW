import crypto from 'node:crypto';
import { cookies } from 'next/headers';

const STUDIO_COOKIE = 'mango_studio_session';
const SHARE_COOKIE_PREFIX = 'mango_share_unlock_';

function getSecret(): string {
  return process.env.SESSION_SECRET || 'mango-review-dev-secret-2026';
}

export function getStudioPassword(): string {
  return process.env.STUDIO_PASSWORD || 'mango2026';
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 32);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(payload: string): string {
  const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySignedToken(token: string | undefined, expectedPayload: string): boolean {
  if (!token) return false;
  const expected = signToken(expectedPayload);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isStudioAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(STUDIO_COOKIE)?.value;
  return verifySignedToken(token, 'studio_admin');
}

export async function setStudioSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(STUDIO_COOKIE, signToken('studio_admin'), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearStudioSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(STUDIO_COOKIE);
}

export async function isShareUnlocked(shareToken: string): Promise<boolean> {
  if (await isStudioAuthenticated()) return true;
  const store = await cookies();
  const val = store.get(`${SHARE_COOKIE_PREFIX}${shareToken}`)?.value;
  return verifySignedToken(val, `unlock:${shareToken}`);
}

export async function setShareUnlockedCookie(shareToken: string): Promise<void> {
  const store = await cookies();
  store.set(`${SHARE_COOKIE_PREFIX}${shareToken}`, signToken(`unlock:${shareToken}`), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export function generateId(prefix = ''): string {
  const rand = crypto.randomBytes(8).toString('hex');
  return prefix ? `${prefix}_${rand}` : rand;
}

export function generateShareToken(slugHint?: string): string {
  const clean = (slugHint || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  const suffix = crypto.randomBytes(4).toString('hex');
  return clean ? `${clean}-${suffix}` : suffix;
}
