import "server-only";
import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";

// Data Access Layer: every page, server action and route handler that touches clinical data
// calls one of these. Proxy only does an optimistic cookie check.

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  regNo: string;
  role: "PHARMACIST" | "ADMIN";
  verificationStatus: "PENDING" | "VERIFIED" | "SUSPENDED";
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Session reads are per-request: keep them (and Auth.js's random token work) out of prerendering.
  await io();
  const s = await auth();
  if (!s?.user?.id) return null;
  const { id, name, email, regNo, role, verificationStatus } = s.user;
  return { id, name: name ?? "", email: email ?? "", regNo, role, verificationStatus };
});

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

/** Only VERIFIED pharmacists may open patient records. */
export async function requireVerified() {
  const u = await requireUser();
  if (u.verificationStatus !== "VERIFIED") redirect("/verification-pending");
  return u;
}

export async function requireAdmin() {
  const u = await requireVerified();
  if (u.role !== "ADMIN") notFound();
  return u;
}

/** For route handlers: a user, or a JSON error response to return as-is. */
export async function apiRequireVerified(): Promise<CurrentUser | Response> {
  const u = await getCurrentUser();
  if (!u) return Response.json({ error: "Unauthorised" }, { status: 401 });
  if (u.verificationStatus !== "VERIFIED") return Response.json({ error: "Forbidden" }, { status: 403 });
  return u;
}
