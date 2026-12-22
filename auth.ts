import { purgeStale } from "@/lib/auth/rateLimit";
import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { audit, clientIp } from "@/lib/audit";
import { dummyVerify, verifyPassword } from "@/lib/auth/password";
import { isLoginLimited, recordLogin } from "@/lib/auth/rateLimit";
import { db } from "@/lib/db";
import type { Role, VerificationStatus } from "@/lib/generated/prisma/enums";
import { loginSchema } from "@/lib/validation/auth";

export const SESSION_MAX_AGE_S = 8 * 60 * 60; // one working shift

declare module "next-auth" {
  interface Session {
    sid: string;
    user: { id: string; regNo: string; role: Role; verificationStatus: VerificationStatus } & DefaultSession["user"];
  }
}

// Generic codes only: never reveal whether the account, email or password was wrong.
class InvalidLogin extends CredentialsSignin {
  code = "invalid";
}
class RateLimited extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  // Failed logins are expected and already audited (LOGIN_FAILED); keep the server log for real errors.
  logger: { error: (e) => { if (!(e instanceof CredentialsSignin)) console.error(e); } },
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_S },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { regNo: {}, email: {}, password: { type: "password" } },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) throw new InvalidLogin();
        const { regNo, email, password } = parsed.data;
        const ip = await clientIp();

        if (await isLoginLimited(regNo, ip)) {
          await audit({ action: "LOGIN_FAILED", entityType: "User", metadata: { regNo, reason: "rate_limited" }, ip });
          throw new RateLimited();
        }

        const user = await db.user.findUnique({ where: { regNo } });
        const ok = user ? user.email === email && (await verifyPassword(user.passwordHash, password)) : await dummyVerify(password);
        if (!user || !ok || user.verificationStatus === "SUSPENDED") {
          await recordLogin(regNo, ip, false);
          await audit({
            userId: user?.id,
            action: "LOGIN_FAILED",
            entityType: "User",
            entityId: user?.id,
            metadata: { regNo, reason: !user ? "unknown_account" : !ok ? "bad_credentials" : "suspended" },
            ip,
          });
          throw new InvalidLogin();
        }

        await recordLogin(regNo, ip, true);
        await audit({ userId: user.id, action: "LOGIN", entityType: "User", entityId: user.id, ip });
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        // Sign-in: housekeeping, then create the server-side session row the token points to.
        await purgeStale();
        const s = await db.session.create({
          data: { userId: user.id, expiresAt: new Date(Date.now() + SESSION_MAX_AGE_S * 1000), ip: await clientIp() },
        });
        return { ...token, sid: s.id };
      }
      // Every later request: the row must still exist (logout, suspension or password reset delete it).
      const s = typeof token.sid === "string" ? await db.session.findUnique({ where: { id: token.sid }, include: { user: true } }) : null;
      if (!s || s.expiresAt < new Date() || s.user.verificationStatus === "SUSPENDED") return null;
      return { ...token, regNo: s.user.regNo, role: s.user.role, verificationStatus: s.user.verificationStatus, name: s.user.name };
    },
    session({ session, token }) {
      session.sid = token.sid as string;
      session.user.id = token.sub!;
      session.user.regNo = token.regNo as string;
      session.user.role = token.role as Role;
      session.user.verificationStatus = token.verificationStatus as VerificationStatus;
      return session;
    },
  },
  events: {
    async signOut(message) {
      const sid = "token" in message ? (message.token?.sid as string | undefined) : undefined;
      if (!sid) return;
      const s = await db.session.findUnique({ where: { id: sid } });
      await db.session.deleteMany({ where: { id: sid } });
      if (s) await audit({ userId: s.userId, action: "LOGOUT", entityType: "User", entityId: s.userId });
    },
  },
});
