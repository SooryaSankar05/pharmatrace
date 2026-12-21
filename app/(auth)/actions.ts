"use server";

import { createHash, randomBytes } from "node:crypto";
import { AuthError, CredentialsSignin } from "next-auth";
import { signIn, signOut } from "@/auth";
import { audit, clientIp } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { isResetLimited } from "@/lib/auth/rateLimit";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/email";
import {
  forgotSchema, loginSchema, registerSchema, resetSchema,
  type LoginInput, type RegisterInput, type ResetInput,
} from "@/lib/validation/auth";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const RESET_TTL_MS = 30 * 60 * 1000;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Only same-site relative paths, to avoid open redirects. */
const safeNext = (next?: string) => (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/dashboard");

export async function loginAction(values: LoginInput, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Invalid registration number, email or password." };
  try {
    await signIn("credentials", { ...parsed.data, redirectTo: safeNext(next) });
    return { ok: true };
  } catch (e) {
    if (e instanceof CredentialsSignin && e.code === "rate_limited")
      return { ok: false, error: "Too many failed attempts. Please wait 15 minutes and try again." };
    if (e instanceof AuthError) return { ok: false, error: "Invalid registration number, email or password." };
    throw e; // includes the success redirect
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function registerAction(values: RegisterInput): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form" };
  const { regNo, name, email, password } = parsed.data;
  const exists = await db.user.findFirst({ where: { OR: [{ regNo }, { email }] }, select: { id: true } });
  if (exists) return { ok: false, error: "An account with this registration number or email already exists." };
  const user = await db.user.create({ data: { regNo, name, email, passwordHash: await hashPassword(password) } });
  await audit({ userId: user.id, action: "REGISTER", entityType: "User", entityId: user.id });
  return { ok: true, message: "Registration received. An administrator must verify your registration before you can open patient records." };
}

const GENERIC_RESET = "If an account exists for that email, a reset link has been sent.";

export async function forgotPasswordAction(values: { email: string }): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: "Enter a valid email address" };
  const ip = await clientIp();
  if (await isResetLimited(ip)) return { ok: true, message: GENERIC_RESET };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (user && user.verificationStatus !== "SUSPENDED") {
    const token = randomBytes(32).toString("base64url");
    await db.passwordResetToken.create({ data: { tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + RESET_TTL_MS) } });
    const link = `${process.env.APP_URL ?? "http://localhost:3000"}/reset-password?token=${token}`;
    const minutes = Math.round(RESET_TTL_MS / 60_000);
    const delivered = await sendMail({
      to: user.email,
      subject: "PharmaTrace password reset",
      text: `A password reset was requested for your PharmaTrace account.\n\nReset your password: ${link}\n\nThe link expires in ${minutes} minutes and can be used once. If you did not request this, ignore this email.`,
      html: `<p>A password reset was requested for your PharmaTrace account.</p><p><a href="${link}">Reset your password</a></p><p>The link expires in ${minutes} minutes and can be used once. If you did not request this, ignore this email.</p>`,
    });
    // The response stays generic either way, so it never reveals whether the account exists.
    await audit({ userId: user.id, action: "PASSWORD_RESET_REQUEST", entityType: "User", entityId: user.id, ip, metadata: { delivered } });
  }
  return { ok: true, message: GENERIC_RESET };
}

export async function resetPasswordAction(values: ResetInput): Promise<ActionResult> {
  const parsed = resetSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form" };
  const t = await db.passwordResetToken.findUnique({ where: { tokenHash: sha256(parsed.data.token) } });
  if (!t || t.usedAt || t.expiresAt < new Date()) return { ok: false, error: "This reset link is invalid or has expired. Request a new one." };

  const passwordHash = await hashPassword(parsed.data.password);
  await db.$transaction([
    db.user.update({ where: { id: t.userId }, data: { passwordHash } }),
    db.passwordResetToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    db.passwordResetToken.deleteMany({ where: { userId: t.userId, usedAt: null } }),
    // Sign out everywhere: existing sessions are revoked.
    db.session.deleteMany({ where: { userId: t.userId } }),
  ]);
  await audit({ userId: t.userId, action: "PASSWORD_RESET", entityType: "User", entityId: t.userId });
  return { ok: true, message: "Password updated. Please sign in with your new password." };
}
