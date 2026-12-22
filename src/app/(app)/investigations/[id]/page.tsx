import { redirect } from "next/navigation";
import { Suspense } from "react";

export default function InvestigationIndex({ params }: PageProps<"/investigations/[id]">) {
  return <Suspense><Redirect params={params} /></Suspense>;
}

async function Redirect({ params }: { params: PageProps<"/investigations/[id]">["params"] }) {
  redirect(`/investigations/${(await params).id}/timeline`);
  return null;
}
