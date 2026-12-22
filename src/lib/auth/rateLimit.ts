import "server-only";
import { db } from "@/lib/db";

// DB-backed so it survives restarts and works across dev reloads.
// shortcut: SQLite table per attempt; move to Redis or similar if login volume grows.
export const LIMITS = {
  windowMs: 15 * 60 * 1000,
  perAccount: 5, // failed logins per registration number
  perIp: 20, // failed logins per IP
  resetPerIp: 5, // password-reset requests per IP
};

const since = () => new Date(Date.now() - LIMITS.windowMs);

export async function isLoginLimited(regNo: string, ip: string) {
  const [acct, byIp] = await Promise.all([
    db.loginAttempt.count({ where: { key: `regno:${regNo}`, success: false, createdAt: { gte: since() } } }),
    db.loginAttempt.count({ where: { key: `ip:${ip}`, success: false, createdAt: { gte: since() } } }),
  ]);
  return acct >= LIMITS.perAccount || byIp >= LIMITS.perIp;
}

export async function recordLogin(regNo: string, ip: string, success: boolean) {
  if (success) {
    // A successful login clears the account's failure count.
    await db.loginAttempt.deleteMany({ where: { key: `regno:${regNo}`, success: false } });
    return;
  }
  await db.loginAttempt.createMany({
    data: [
      { key: `regno:${regNo}`, success },
      { key: `ip:${ip}`, success },
    ],
  });
}

export async function isResetLimited(ip: string) {
  const n = await db.loginAttempt.count({ where: { key: `reset:${ip}`, createdAt: { gte: since() } } });
  if (n >= LIMITS.resetPerIp) return true;
  await db.loginAttempt.create({ data: { key: `reset:${ip}`, success: true } });
  return false;
}

/** Password re-entry (e.g. report finalisation): own counter, so it never locks the account out of login. */
export async function isReauthLimited(userId: string) {
  const n = await db.loginAttempt.count({ where: { key: `reauth:${userId}`, success: false, createdAt: { gte: since() } } });
  return n >= LIMITS.perAccount;
}

export async function recordReauth(userId: string, success: boolean) {
  if (success) await db.loginAttempt.deleteMany({ where: { key: `reauth:${userId}` } });
  else await db.loginAttempt.create({ data: { key: `reauth:${userId}`, success } });
}

/** Delete expired sessions and attempt rows older than the rate-limit window. Runs on each sign-in. */
export async function purgeStale() {
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.loginAttempt.deleteMany({ where: { createdAt: { lt: since() } } });
}
