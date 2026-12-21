import "server-only";
import { cache } from "react";
import { evaluateCase } from "@/lib/clinical/engine";
import { db } from "@/lib/db";
import { knowledgeBundle } from "@/lib/knowledge";
import { patientFull, toAdr, toCtx } from "./patients";

/** One investigation with its live evaluation. Cached per request (layout + page share it). */
export const getCase = cache(async (id: string) => {
  const inv = await db.investigation.findUnique({
    where: { id },
    include: {
      patient: { include: patientFull },
      adrEvent: true,
      suspects: true,
      createdBy: { select: { name: true, regNo: true } },
      reports: { orderBy: { version: "desc" }, include: { finalisedBy: { select: { name: true, regNo: true } } } },
    },
  });
  if (!inv) return null;
  const meds = inv.patient.medications;
  const adr = toAdr(inv.adrEvent);
  const kb = await knowledgeBundle(meds, adr.reactionKey);
  const evaluation = evaluateCase({ patient: toCtx(inv.patient), meds, adr, kb, stored: inv.suspects });
  return { inv, adr, kb, evaluation, locked: inv.status === "FINALISED" };
});

export type Case = NonNullable<Awaited<ReturnType<typeof getCase>>>;
