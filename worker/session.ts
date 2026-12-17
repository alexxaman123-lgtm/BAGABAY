import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Database } from './database';
import { ApiError, json, readBody } from './http';
import type { Actor } from './store';

interface SessionEnv {
  DB: Database;
  ADMIN_PASSWORD?: string;
  ADMIN_STAFF_PASSWORD?: string;
}

const COOKIE = '__Host-bagabay-admin';
const LIFETIME = 8 * 60 * 60;
const cookie = (id: string) =>
  `${COOKIE}=${id}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${id ? LIFETIME : 0}`;

function credentials(env: SessionEnv) {
  const owner = env.ADMIN_PASSWORD?.trim() ?? '';
  const staff = env.ADMIN_STAFF_PASSWORD?.trim() ?? '';
  if (owner.length < 10 || owner.length > 128 || owner === staff) return [];
  const accounts: { actor: Actor; password: string }[] = [{ actor: { role: 'owner', name: 'Owner' }, password: owner }];
  if (staff.length >= 10 && staff.length <= 128) accounts.push({ actor: { role: 'staff', name: 'Staff' }, password: staff });
  return accounts;
}

const digest = (s: string) => createHash('sha256').update(s).digest();
const sessionKey = (id: string, role: Actor['role'], password: string) =>
  createHmac('sha256', password).update(`session:${role}:${id}`).digest('hex');

// The JS client keeps a separate proof in tab memory. Neither it nor the
// database hash is the session cookie. Changing a password invalidates both.
const proof = (id: string, role: Actor['role'], password: string) =>
  createHmac('sha256', password).update(`api:${role}:${id}`).digest('hex');

function sessionId(request: Request) {
  return request.headers.get('Cookie')?.split(';').map(c => c.trim())
    .find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
}

export async function login(request: Request, env: SessionEnv) {
  const accounts = credentials(env);
  if (!accounts.length) throw new ApiError(503, 'Admin sign-in is unavailable.');
  const { password } = await readBody<{ password?: unknown }>(request, 2048);
  const candidate = digest(typeof password === 'string' && password.length <= 128 ? password : '');
  const account = accounts.find(a => timingSafeEqual(candidate, digest(a.password)));
  if (!account) throw new ApiError(401, 'Incorrect admin password.');

  const id = randomBytes(32).toString('hex');
  const role = account.actor.role;
  const expires = Date.now() + LIFETIME * 1000;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(Date.now()),
    env.DB.prepare('INSERT INTO admin_sessions (token_hash, expires_at, role) VALUES (?, ?, ?)')
      .bind(sessionKey(id, role, account.password), expires, role),
  ]);
  return json({ token: proof(id, role, account.password), role, expiresAt: new Date(expires).toISOString() },
    200, { 'Set-Cookie': cookie(id) });
}

async function session(request: Request, env: SessionEnv, requireProof: boolean) {
  const id = sessionId(request);
  if (!id || !/^[a-f0-9]{64}$/.test(id)) return null;
  const token = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  for (const { actor, password } of credentials(env)) {
    if (requireProof && (!token || !timingSafeEqual(digest(token), digest(proof(id, actor.role, password))))) continue;
    const key = sessionKey(id, actor.role, password);
    if (await env.DB.prepare('SELECT 1 FROM admin_sessions WHERE token_hash = ? AND role = ? AND expires_at > ?')
      .bind(key, actor.role, Date.now()).first()) return { actor, key };
  }
  return null;
}

// A native import() or image navigation cannot attach a custom header.
// This cookie-only check is exclusively for static files, never for API data.
export async function canReadAdminAsset(request: Request, env: SessionEnv) {
  return Boolean(await session(request, env, false));
}

export async function sessionActor(request: Request, env: SessionEnv) {
  return (await session(request, env, true))?.actor ?? null;
}

export async function logout(request: Request, env: SessionEnv) {
  const current = await session(request, env, true);
  if (!current) throw new ApiError(401, 'Please sign in again.');
  await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(current.key).run();
  return json({ ok: true }, 200, { 'Set-Cookie': cookie('') });
}
