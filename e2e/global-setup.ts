import { execSync } from "node:child_process";

// Reset demo accounts and data, and remove accounts left by earlier test runs.
export default function globalSetup() {
  execSync("npx prisma db seed -- --e2e", { stdio: "inherit" });
}
