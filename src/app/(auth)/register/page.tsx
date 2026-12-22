"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/form/text-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { registerSchema, type RegisterInput } from "@/lib/validation/auth";
import { registerAction, type ActionResult } from "../actions";

export default function RegisterPage() {
  const [result, setResult] = useState<ActionResult>();
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { regNo: "", name: "", email: "", password: "", confirmPassword: "" },
  });
  const onSubmit = handleSubmit((v) => startTransition(async () => setResult(await registerAction(v))));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Register as a pharmacist</CardTitle>
        <CardDescription>New accounts stay pending until an administrator verifies your registration.</CardDescription>
      </CardHeader>
      <CardContent>
        {result?.ok ? (
          <div className="space-y-4" role="status">
            <p className="flex gap-2 text-sm">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-risk-low" aria-hidden />
              {result.message}
            </p>
            <Button asChild variant="outline" className="w-full"><Link href="/login">Back to sign in</Link></Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {result && !result.ok && (
              <Alert variant="destructive" role="alert"><AlertDescription>{result.error}</AlertDescription></Alert>
            )}
            <TextField id="regNo" label="Pharmacist registration number" autoComplete="username" error={errors.regNo?.message} {...register("regNo")} />
            <TextField id="name" label="Full name" autoComplete="name" error={errors.name?.message} {...register("name")} />
            <TextField id="email" label="Work email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
            <TextField id="password" label="Password" type="password" autoComplete="new-password" description="8+ characters with upper and lower case, a number and a symbol." error={errors.password?.message} {...register("password")} />
            <TextField id="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
            <Button type="submit" className="w-full" disabled={pending}>
              {pending && <Loader2 className="animate-spin" aria-hidden />}
              Register
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already registered? <Link href="/login" className="font-medium text-brand-teal-strong underline-offset-4 hover:underline">Sign in</Link>
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
