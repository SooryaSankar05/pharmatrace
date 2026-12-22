import { Clock, ShieldX } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { logoutAction } from "../actions";

export const metadata: Metadata = { title: "Verification pending – PharmaTrace" };

export default function VerificationPendingPage() {
  return (
    <Suspense fallback={<Skeleton className="h-56 w-full" />}>
      <Status />
    </Suspense>
  );
}

async function Status() {
  const user = await requireUser();
  if (user.verificationStatus === "VERIFIED") redirect("/dashboard");
  const suspended = user.verificationStatus === "SUSPENDED";
  const Icon = suspended ? ShieldX : Clock;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Icon className="size-5 text-risk-moderate" aria-hidden />
          {suspended ? "Account suspended" : "Verification pending"}
        </CardTitle>
        <CardDescription>
          Signed in as {user.name} ({user.regNo})
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p>
          {suspended
            ? "Your account has been suspended. Contact your PharmaTrace administrator."
            : "An administrator needs to verify your pharmacist registration before you can open patient records. You'll be able to use PharmaTrace as soon as that's done."}
        </p>
        <form action={logoutAction}>
          <Button type="submit" variant="outline">Sign out</Button>
        </form>
      </CardContent>
    </Card>
  );
}
