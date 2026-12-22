import { UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Stepper } from "@/components/clinical/stepper";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireVerified } from "@/lib/auth/session";
import { PatientForm } from "../patient-form";

export const metadata: Metadata = { title: "Register patient – PharmaTrace" };

export default function NewPatientPage({ searchParams }: PageProps<"/patients/new">) {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
      <NewPatient searchParams={searchParams} />
    </Suspense>
  );
}

async function NewPatient({ searchParams }: { searchParams: PageProps<"/patients/new">["searchParams"] }) {
  await requireVerified();
  const flow = (await searchParams).flow === "1";
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {flow && <Stepper current="patient" hrefs={{}} />}
      <PageHeader icon={UserPlus} title="Register patient" description="Step 1 of a new ADR investigation: the patient profile and baseline results." />
      <PatientForm mode="create" flow={flow} />
    </div>
  );
}
