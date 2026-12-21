import { execSync } from "node:child_process";

// Reset demo accounts to their documented state before every run.
export default function globalSetup() {
  execSync("npx prisma db seed", { stdio: "inherit" });
}
