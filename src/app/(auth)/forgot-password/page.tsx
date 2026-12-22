"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { forgotSchema } from "@/lib/validation/auth";
import { forgotPasswordAction, type ActionResult } from "../actions";

export default function ForgotPasswordPage() {
  const [result, setResult] = useState<ActionResult>();
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });
  const onSubmit = handleSubmit((v) => startTransition(async () => setResult(await forgotPasswordAction(v))));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Reset your password</CardTitle>
        <CardDescription>Enter your account email and we&apos;ll send a reset link valid for 30 minutes.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {result?.ok ? (
          <p role="status" className="flex gap-2 text-sm">
            <MailCheck className="mt-0.5 size-4 shrink-0 text-risk-low" aria-hidden />
            {result.message}
          </p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {result && !result.ok && <Alert variant="destructive" role="alert"><AlertDescription>{result.error}</AlertDescription></Alert>}
            <TextField id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending && <Loader2 className="animate-spin" aria-hidden />}
              Send reset link
            </Button>
          </form>
        )}
        <p className="text-center text-sm">
          <Link href="/login" className="font-medium text-brand-teal-strong underline-offset-4 hover:underline">Back to sign in</Link>
        </p>
      </CardContent>
    </Card>
  );
}
