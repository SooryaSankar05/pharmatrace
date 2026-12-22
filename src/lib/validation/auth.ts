import { z } from "zod";

// Shared by client forms and server actions.
export const regNoSchema = z
  .string()
  .trim()
  .min(3, "Enter your registration number")
  .max(32, "Registration number is too long")
  .regex(/^[A-Za-z0-9-]+$/, "Letters, numbers and hyphens only")
  .transform((s) => s.toUpperCase());

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")).pipe(z.string().max(254));

export const passwordPolicy = z
  .string()
  .min(8, "At least 8 characters")
  .max(128, "At most 128 characters")
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number")
  .regex(/[^A-Za-z0-9]/, "Include a symbol");

export const loginSchema = z.object({
  regNo: regNoSchema,
  email: emailSchema,
  // Login never reveals the policy; just bound the length.
  password: z.string().min(1, "Enter your password").max(128),
});

export const registerSchema = z
  .object({
    regNo: regNoSchema,
    name: z.string().trim().min(2, "Enter your name").max(100),
    email: emailSchema,
    password: passwordPolicy,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{20,128}$/, "Invalid or expired link"),
    password: passwordPolicy,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match" });

export type LoginInput = z.input<typeof loginSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type ResetInput = z.input<typeof resetSchema>;
