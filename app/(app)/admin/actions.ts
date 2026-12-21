"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/db";

const schema = z.object({ userId: z.string().min(1), status: z.enum(["VERIFIED", "SUSPENDED"]) });

export async function setVerificationStatus(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = schema.safeParse({ userId: formData.get("userId"), status: formData.get("status") });
  if (!parsed.success) throw new Error("Invalid request");
  const { userId, status } = parsed.data;
  if (userId === admin.id) throw new Error("You cannot change your own verification status");

  const before = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { verificationStatus: true } });
  await db.user.update({ where: { id: userId }, data: { verificationStatus: status } });
  if (status === "SUSPENDED") await db.session.deleteMany({ where: { userId } }); // revoke at once

  await audit({
    userId: admin.id,
    action: status === "SUSPENDED" ? "SUSPEND" : before.verificationStatus === "SUSPENDED" ? "REINSTATE" : "VERIFY",
    entityType: "User",
    entityId: userId,
    metadata: { from: before.verificationStatus, to: status },
  });
  revalidatePath("/admin/pharmacists");
}
