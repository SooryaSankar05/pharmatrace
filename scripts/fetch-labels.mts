// Snapshots FDA label sections (via the public openFDA API) for the demo knowledge base.
// Every curated fact in src/lib/knowledge/demo/drugs.ts must quote text found in these snapshots;
// src/lib/knowledge/demo/evidence.test.ts enforces that.
// Run: npx tsx scripts/fetch-labels.ts
import { writeFileSync, mkdirSync } from "node:fs";

const DRUGS: { key: string; generic: string; brand?: string; otc?: boolean }[] = [
  { key: "amlodipine", generic: "amlodipine besylate", brand: "Norvasc" },
  { key: "simvastatin", generic: "simvastatin", brand: "Zocor" },
  { key: "clarithromycin", generic: "clarithromycin", brand: "Biaxin" },
  { key: "warfarin", generic: "warfarin sodium", brand: "Coumadin" },
  { key: "amiodarone", generic: "amiodarone hydrochloride", brand: "Pacerone" },
  { key: "lisinopril", generic: "lisinopril", brand: "Zestril" },
  { key: "spironolactone", generic: "spironolactone", brand: "Aldactone" },
  { key: "furosemide", generic: "furosemide", brand: "Lasix" },
  { key: "metformin", generic: "metformin hydrochloride", brand: "Glucophage" },
  { key: "allopurinol", generic: "allopurinol", brand: "Zyloprim" },
  { key: "ibuprofen", generic: "ibuprofen", brand: "Motrin" },
  { key: "naproxen", generic: "naproxen", brand: "Naprosyn" },
  { key: "paracetamol", generic: "acetaminophen", otc: true },
  { key: "digoxin", generic: "digoxin", brand: "Lanoxin" },
  { key: "levothyroxine", generic: "levothyroxine sodium", brand: "Synthroid" },
  { key: "omeprazole", generic: "omeprazole", brand: "Prilosec" },
];

const SECTIONS = [
  "boxed_warning",
  "contraindications",
  "warnings_and_cautions",
  "warnings",
  "precautions",
  "adverse_reactions",
  "drug_interactions",
  "use_in_specific_populations",
  "dosage_and_administration",
] as const;

type Label = Record<string, unknown> & {
  set_id: string;
  effective_time: string;
  openfda?: { brand_name?: string[]; generic_name?: string[]; manufacturer_name?: string[]; product_type?: string[] };
};

async function query(search: string): Promise<Label[]> {
  const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(search)}&limit=25`;
  const res = await fetch(url);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return ((await res.json()) as { results: Label[] }).results;
}

// Prefer the innovator brand label; otherwise the most recent single-ingredient label.
async function pick(d: (typeof DRUGS)[number]): Promise<Label | undefined> {
  const type = d.otc ? "HUMAN OTC DRUG" : "HUMAN PRESCRIPTION DRUG";
  const single = (l: Label) =>
    (l.openfda?.generic_name ?? []).some((g) => g.toLowerCase() === d.generic.toLowerCase());
  if (d.brand) {
    const branded = (await query(`openfda.brand_name:"${d.brand}" AND openfda.product_type:"${type}"`)).filter(single);
    if (branded.length) return branded.sort((a, b) => b.effective_time.localeCompare(a.effective_time))[0];
  }
  const generic = (await query(`openfda.generic_name:"${d.generic}" AND openfda.product_type:"${type}"`)).filter(single);
  // OTC acetaminophen labels vary wildly; take the one with the longest warnings section.
  const score = (l: Label) => (d.otc ? JSON.stringify(l.warnings ?? "").length : Number(l.effective_time));
  return generic.sort((a, b) => score(b) - score(a))[0];
}

mkdirSync("src/lib/knowledge/demo/labels", { recursive: true });
for (const d of DRUGS) {
  const l = await pick(d);
  if (!l) {
    console.warn(`NO LABEL: ${d.key}`);
    continue;
  }
  const sections = Object.fromEntries(
    SECTIONS.filter((s) => Array.isArray(l[s])).map((s) => [s, (l[s] as string[]).join("\n")]),
  );
  const out = {
    key: d.key,
    setId: l.set_id,
    effectiveTime: l.effective_time,
    title: `${l.openfda?.brand_name?.[0] ?? d.generic} (${l.openfda?.manufacturer_name?.[0] ?? "unknown manufacturer"})`,
    url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${l.set_id}`,
    fetchedVia: "openFDA drug label API",
    fetchedAt: new Date().toISOString().slice(0, 10),
    sections,
  };
  writeFileSync(`src/lib/knowledge/demo/labels/${d.key}.json`, JSON.stringify(out, null, 1));
  console.log(d.key.padEnd(15), l.set_id, l.effective_time, out.title, Object.keys(sections).join(","));
}
