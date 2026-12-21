import "server-only";
import { hash, verify } from "@node-rs/argon2";

// argon2id with library defaults (memory-hard). Kept in one place so parameters change together.
export const hashPassword = (plain: string) => hash(plain);

export async function verifyPassword(hashed: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}

// Verified against when the account does not exist, so response time doesn't reveal valid IDs.
let dummy: Promise<string> | undefined;
export const dummyVerify = async (plain: string) => verifyPassword(await (dummy ??= hash("not-a-real-password")), plain);
