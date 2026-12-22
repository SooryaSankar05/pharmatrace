"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FlaskConical, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";
import { loginAction } from "../actions";

const DEMO = { regNo: "DEMO-0001", email: "demo@pharmatrace.test", password: "Demo@1234" };

export function LoginForm() {
  const next = useSearchParams().get("next") ?? undefined;
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { regNo: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      setError(undefined);
      const r = await loginAction(values, next);
      if (!r.ok) setError(r.error);
    }),
  );

  const fillDemo = () => (Object.keys(DEMO) as (keyof typeof DEMO)[]).forEach((k) => setValue(k, DEMO[k], { shouldValidate: true }));

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <TextField id="regNo" label="Pharmacist registration number" autoComplete="username" autoCapitalize="characters" error={errors.regNo?.message} {...register("regNo")} />
        <TextField id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
        <TextField id="password" label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
        <div className="flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="font-medium text-brand-teal-strong underline-offset-4 hover:underline">
            Forgot password?
          </Link>
          <Link href="/register" className="text-muted-foreground underline-offset-4 hover:underline">
            Register
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          {pending ? "Signing in…" : "Login"}
        </Button>
      </form>

      <section aria-labelledby="demo-heading" className="rounded-lg border border-dashed border-brand-teal/60 bg-brand-teal/5 p-4 text-sm">
        <h2 id="demo-heading" className="flex items-center gap-2 font-semibold text-brand-teal-strong">
          <FlaskConical className="size-4" aria-hidden />
          Demo account – synthetic data only
        </h2>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-muted-foreground">
          <dt>Reg no</dt>
          <dd className="font-mono text-foreground">{DEMO.regNo}</dd>
          <dt>Email</dt>
          <dd className="font-mono text-foreground">{DEMO.email}</dd>
          <dt>Password</dt>
          <dd className="font-mono text-foreground">{DEMO.password}</dd>
        </dl>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={fillDemo}>
          Fill demo credentials
        </Button>
      </section>
    </div>
  );
}
