"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { resetSchema, type ResetInput } from "@/lib/validation/auth";
import { resetPasswordAction, type ActionResult } from "../actions";

export function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [result, setResult] = useState<ActionResult>();
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<ResetInput>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });
  const onSubmit = handleSubmit((v) => startTransition(async () => setResult(await resetPasswordAction(v))));

  if (!token)
    return (
      <Alert variant="destructive" role="alert">
        <AlertDescription>
          This reset link is incomplete. <Link href="/forgot-password" className="underline">Request a new one.</Link>
        </AlertDescription>
      </Alert>
    );

  if (result?.ok)
    return (
      <div className="space-y-4" role="status">
        <p className="flex gap-2 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-risk-low" aria-hidden />{result.message}</p>
        <Button asChild className="w-full"><Link href="/login">Sign in</Link></Button>
      </div>
    );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {(result && !result.ok) || errors.token ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {result && !result.ok ? result.error : errors.token?.message} <Link href="/forgot-password" className="underline">Request a new link.</Link>
          </AlertDescription>
        </Alert>
      ) : null}
      <input type="hidden" {...register("token")} />
      <TextField id="password" label="New password" type="password" autoComplete="new-password" description="8+ characters with upper and lower case, a number and a symbol." error={errors.password?.message} {...register("password")} />
      <TextField id="confirmPassword" label="Confirm new password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        Update password
      </Button>
    </form>
  );
}
