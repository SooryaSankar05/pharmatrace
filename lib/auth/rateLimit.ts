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
