// Synthetic demo data only. Idempotent: safe to run repeatedly.
import "dotenv/config";
import { hash } from "@node-rs/argon2";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../lib/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./dev.db" }) });

const USERS = [
  { regNo: "DEMO-0001", email: "demo@pharmatrace.test", name: "Demo Pharmacist", password: "Demo@1234", role: "PHARMACIST", verificationStatus: "VERIFIED" },
  { regNo: "ADMIN-0001", email: "admin@pharmatrace.test", name: "Demo Administrator", password: "Admin@1234", role: "ADMIN", verificationStatus: "VERIFIED" },
  { regNo: "PEND-0002", email: "pending@pharmatrace.test", name: "Pending Pharmacist", password: "Pending@1234", role: "PHARMACIST", verificationStatus: "PENDING" },
] as const;

async function main() {
  for (const { password, ...u } of USERS) {
    const passwordHash = await hash(password);
    // Reset demo accounts to their documented state on every seed.
    await db.user.upsert({ where: { regNo: u.regNo }, update: { ...u, passwordHash }, create: { ...u, passwordHash } });
  }
  console.log(`Seeded ${USERS.length} demo users (synthetic).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
