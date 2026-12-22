// Synthetic demo data only – no real patients. Idempotent: safe to run repeatedly.
// Dates are relative to today so the demo always looks current.
//   --if-empty  seed only when the database has no users (first deployment); never touches existing data
//   --e2e       also delete accounts created by the end-to-end tests (@e2e.pharmatrace.test)
// SEED_ADMIN_PASSWORD sets the admin password (required outside local development; never use the default publicly).
import "dotenv/config";
import { hash, verify } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/lib/generated/prisma/client";
import { demoKnowledge } from "../src/lib/knowledge/demo";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const DEFAULT_ADMIN_PASSWORD = "Admin@1234"; // documented for local use only
const USERS = [
  { regNo: "DEMO-0001", email: "demo@pharmatrace.test", name: "Demo Pharmacist", password: "Demo@1234", role: "PHARMACIST", verificationStatus: "VERIFIED" },
  { regNo: "ADMIN-0001", email: "admin@pharmatrace.test", name: "Administrator", password: process.env.SEED_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD, role: "ADMIN", verificationStatus: "VERIFIED" },
] as const;

export const E2E_EMAIL_DOMAIN = "@e2e.pharmatrace.test";

const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
const day = (offset: number) => new Date(today.getTime() + offset * 86_400_000);
const YEAR = 365;

type Med = { key: string; name: string; dose: string; frequency: string; start: number; stop?: number; indication?: string; strength?: string; changes?: { at: number; from: string; to: string; reason?: string }[] };
type Lab = [code: string | null, name: string, value: number, unit: string, at: number, refLow?: number, refHigh?: number];
type Adr = Omit<Prisma.AdrEventCreateWithoutPatientInput, "onsetDate" | "dechallengeDrugId"> & { onset: number; dechallengeDrug?: string };
type Case = { pseudoId: string; age: number; sex: "MALE" | "FEMALE"; weightKg: number; heightCm: number; conditions: string[]; allergies?: [string, string][]; meds: Med[]; labs: Lab[]; adr?: Adr; investigate?: boolean };

// Reference limits below are synthetic "lab report" values for the demo, not clinical guidance.
const lfts = (at: number, alt = 21, ast = 24, alp = 82, bili = 9, alb = 40): Lab[] => [
  ["ALT", "ALT", alt, "U/L", at, 0, 33], ["AST", "AST", ast, "U/L", at, 0, 32], ["ALP", "ALP", alp, "U/L", at, 30, 130],
  ["BILIRUBIN", "Bilirubin (total)", bili, "µmol/L", at, 0, 21], ["ALBUMIN", "Albumin", alb, "g/L", at, 35, 50],
];

const CASES: Case[] = [
  {
    // Worked case: long-term simvastatin, clarithromycin started, myalgia with raised CK and reduced eGFR.
    pseudoId: "PT-1001", age: 74, sex: "FEMALE", weightKg: 62, heightCm: 160,
    conditions: ["Hypertension", "Hypercholesterolaemia", "Type 2 diabetes"],
    allergies: [["Penicillin", "Rash"]],
    meds: [
      { key: "simvastatin", name: "Simvastatin", strength: "40 mg", dose: "40 mg", frequency: "Once daily at night", start: -5 * YEAR, stop: -14, indication: "Hypercholesterolaemia" },
      { key: "amlodipine", name: "Amlodipine", strength: "5 mg", dose: "5 mg", frequency: "Once daily", start: -3 * YEAR, indication: "Hypertension" },
      { key: "lisinopril", name: "Lisinopril", strength: "10 mg", dose: "10 mg", frequency: "Once daily", start: -6 * YEAR, indication: "Hypertension", changes: [{ at: -2 * YEAR, from: "5 mg", to: "10 mg", reason: "BP above target" }] },
      { key: "metformin", name: "Metformin", strength: "500 mg", dose: "500 mg", frequency: "Twice daily", start: -4 * YEAR, indication: "Type 2 diabetes" },
      { key: "omeprazole", name: "Omeprazole", strength: "20 mg", dose: "20 mg", frequency: "Once daily", start: -2 * YEAR, indication: "Dyspepsia" },
      { key: "paracetamol", name: "Paracetamol", strength: "500 mg", dose: "1 g", frequency: "Up to four times daily when required", start: -400, indication: "Pain" },
      { key: "clarithromycin", name: "Clarithromycin", strength: "500 mg", dose: "500 mg", frequency: "Twice daily for 7 days", start: -21, stop: -14, indication: "Community-acquired pneumonia" },
    ],
    labs: [
      ["CREATININE", "Creatinine", 88, "µmol/L", -120], ...lfts(-120), ["CK", "Creatine kinase", 110, "U/L", -120, 25, 200],
      ["CREATININE", "Creatinine", 140, "µmol/L", -14], ...lfts(-14, 30, 31, 88, 10, 38), ["CK", "Creatine kinase", 4850, "U/L", -14, 25, 200], ["POTASSIUM", "Potassium", 4.9, "mmol/L", -14, 3.5, 5.3],
    ],
    adr: {
      reactionName: "Myalgia with raised CK", reactionKey: "MYOPATHY", onset: -15,
      manifestations: "Generalised muscle pain and weakness, worse in the thighs; dark urine for one day.",
      severity: "SEVERE", seriousness: ["HOSPITALISATION"], relatedLabFindings: "CK 4850 U/L; creatinine rose from 88 to 140 µmol/L",
      dechallengeDone: true, dechallengeOutcome: "IMPROVED", dechallengeDrug: "simvastatin", rechallengeDone: false,
    },
    investigate: false, // the end-to-end test runs this investigation
  },
  {
    pseudoId: "PT-1002", age: 81, sex: "MALE", weightKg: 70, heightCm: 172,
    conditions: ["Atrial fibrillation", "Heart failure", "Hypothyroidism"],
    meds: [
      { key: "warfarin", name: "Warfarin", strength: "1 mg", dose: "3 mg", frequency: "Once daily (INR-guided)", start: -3 * YEAR, indication: "Atrial fibrillation" },
      { key: "amiodarone", name: "Amiodarone", strength: "200 mg", dose: "200 mg", frequency: "Once daily", start: -35, indication: "Atrial fibrillation" },
      { key: "digoxin", name: "Digoxin", strength: "125 micrograms", dose: "125 micrograms", frequency: "Once daily", start: -2 * YEAR, indication: "Atrial fibrillation" },
      { key: "furosemide", name: "Furosemide", strength: "40 mg", dose: "40 mg", frequency: "Every morning", start: -2 * YEAR, indication: "Heart failure" },
      { key: "omeprazole", name: "Omeprazole", strength: "20 mg", dose: "20 mg", frequency: "Once daily", start: -YEAR, indication: "Gastro-protection" },
      { key: "levothyroxine", name: "Levothyroxine", strength: "75 micrograms", dose: "75 micrograms", frequency: "Once daily", start: -5 * YEAR, indication: "Hypothyroidism" },
    ],
    labs: [
      ["INR", "INR", 2.6, "ratio", -40, 2.0, 3.0], ["CREATININE", "Creatinine", 105, "µmol/L", -40], ...lfts(-40, 25, 27, 95, 12, 39),
      ["INR", "INR", 6.8, "ratio", -6, 2.0, 3.0], ["HAEMOGLOBIN", "Haemoglobin", 92, "g/L", -6, 130, 170], ["CREATININE", "Creatinine", 118, "µmol/L", -6],
    ],
    adr: {
      reactionName: "Melaena with raised INR", reactionKey: "GI_BLEEDING", onset: -6,
      manifestations: "Black tarry stools for two days, light-headedness; haemoglobin 92 g/L.",
      severity: "SEVERE", seriousness: ["HOSPITALISATION"], relatedLabFindings: "INR 6.8 (previously 2.6); Hb 92 g/L",
      dechallengeDone: true, dechallengeOutcome: "IMPROVED", dechallengeDrug: "warfarin", rechallengeDone: false,
    },
    investigate: true,
  },
  {
    pseudoId: "PT-1003", age: 68, sex: "FEMALE", weightKg: 78, heightCm: 163,
    conditions: ["Type 2 diabetes", "Chronic kidney disease", "Heart failure"],
    meds: [
      { key: "lisinopril", name: "Lisinopril", strength: "20 mg", dose: "20 mg", frequency: "Once daily", start: -3 * YEAR, indication: "Heart failure" },
      { key: "spironolactone", name: "Spironolactone", strength: "25 mg", dose: "25 mg", frequency: "Once daily", start: -28, stop: -3, indication: "Heart failure" },
      { key: "metformin", name: "Metformin", strength: "500 mg", dose: "1 g", frequency: "Twice daily", start: -6 * YEAR, indication: "Type 2 diabetes" },
      { key: "furosemide", name: "Furosemide", strength: "40 mg", dose: "40 mg", frequency: "Every morning", start: -2 * YEAR, indication: "Heart failure" },
      { key: "allopurinol", name: "Allopurinol", strength: "100 mg", dose: "100 mg", frequency: "Once daily", start: -4 * YEAR, indication: "Gout prophylaxis" },
    ],
    labs: [
      ["POTASSIUM", "Potassium", 5.0, "mmol/L", -60, 3.5, 5.3], ["CREATININE", "Creatinine", 130, "µmol/L", -60], ...lfts(-60),
      ["POTASSIUM", "Potassium", 6.4, "mmol/L", -3, 3.5, 5.3], ["CREATININE", "Creatinine", 152, "µmol/L", -3],
    ],
    adr: {
      reactionName: "Hyperkalaemia", reactionKey: "HYPERKALAEMIA", onset: -3,
      manifestations: "Found on routine bloods; mild muscle weakness, no ECG changes reported.",
      severity: "MODERATE", seriousness: ["MEDICALLY_IMPORTANT"], relatedLabFindings: "K+ 6.4 mmol/L",
      dechallengeDone: true, dechallengeOutcome: "UNKNOWN", dechallengeDrug: "spironolactone", rechallengeDone: false,
    },
    investigate: true,
  },
  {
    pseudoId: "PT-1004", age: 59, sex: "MALE", weightKg: 85, heightCm: 178,
    conditions: ["Osteoarthritis", "Hypertension"],
    meds: [
      { key: "ibuprofen", name: "Ibuprofen", strength: "400 mg", dose: "400 mg", frequency: "Three times daily", start: -10, indication: "Knee pain" },
      { key: "lisinopril", name: "Lisinopril", strength: "10 mg", dose: "10 mg", frequency: "Once daily", start: -2 * YEAR, indication: "Hypertension" },
      { key: "furosemide", name: "Furosemide", strength: "20 mg", dose: "20 mg", frequency: "Every morning", start: -YEAR, indication: "Ankle oedema" },
      { key: "paracetamol", name: "Paracetamol", strength: "500 mg", dose: "1 g", frequency: "Up to four times daily when required", start: -YEAR, indication: "Pain" },
    ],
    labs: [["CREATININE", "Creatinine", 80, "µmol/L", -200], ...lfts(-200), ["CREATININE", "Creatinine", 190, "µmol/L", -2], ["POTASSIUM", "Potassium", 5.1, "mmol/L", -2, 3.5, 5.3]],
    adr: {
      reactionName: "Acute kidney injury", reactionKey: "RENAL_IMPAIRMENT", onset: -2,
      manifestations: "Reduced urine output and fatigue; creatinine more than doubled from baseline.",
      severity: "MODERATE", seriousness: [], relatedLabFindings: "Creatinine 190 µmol/L (baseline 80)",
      dechallengeDone: false, rechallengeDone: false,
    },
  },
  {
    pseudoId: "PT-1005", age: 45, sex: "FEMALE", weightKg: 64, heightCm: 166,
    conditions: ["Hypothyroidism", "Depression"],
    meds: [
      { key: "levothyroxine", name: "Levothyroxine", strength: "100 micrograms", dose: "100 micrograms", frequency: "Once daily", start: -8 * YEAR, indication: "Hypothyroidism" },
      { key: "omeprazole", name: "Omeprazole", strength: "20 mg", dose: "20 mg", frequency: "Once daily", start: -YEAR, indication: "Reflux" },
      { key: "sertraline", name: "Sertraline", strength: "50 mg", dose: "50 mg", frequency: "Once daily", start: -2 * YEAR, indication: "Depression" }, // not in the demo knowledge base
    ],
    labs: [["CREATININE", "Creatinine", 70, "µmol/L", -90], ["TSH", "TSH", 2.1, "mU/L", -90, 0.4, 4.0]],
  },
];

async function seedCase(c: Case, demoUserId: string) {
  await db.patient.deleteMany({ where: { pseudoId: c.pseudoId } }); // cascades to all clinical rows
  const conditions = await Promise.all(c.conditions.map(async (name) => ({ name, conditionKey: (await demoKnowledge.matchCondition(name)) ?? null })));
  const meds = await Promise.all(c.meds.map(async (m) => ({
    drugKey: (await demoKnowledge.findDrug(m.name))?.key ?? null,
    genericName: m.name, strength: m.strength, dosageForm: "Tablet", dose: m.dose, frequency: m.frequency, route: "Oral", indication: m.indication,
    startDate: day(m.start), stopDate: m.stop != null ? day(m.stop) : null,
    doseChanges: { create: (m.changes ?? []).map((x) => ({ date: day(x.at), oldDose: x.from, newDose: x.to, reason: x.reason })) },
  })));
  const p = await db.patient.create({
    data: {
      pseudoId: c.pseudoId, createdById: demoUserId, ageYears: c.age, sex: c.sex, weightKg: c.weightKg, heightCm: c.heightCm,
      conditions: { create: conditions },
      allergies: { create: (c.allergies ?? []).map(([allergen, reactionType]) => ({ allergen, reactionType })) },
      labs: { create: c.labs.map(([code, name, value, unit, at, refLow, refHigh]) => ({ code, name, value, unit, takenAt: day(at), refLow, refHigh })) },
    },
  });
  const created = [];
  for (const m of meds) created.push(await db.medication.create({ data: { ...m, patientId: p.id } }));
  if (!c.adr) return;
  const { onset, dechallengeDrug, ...adr } = c.adr;
  const ev = await db.adrEvent.create({
    data: { ...adr, patientId: p.id, onsetDate: day(onset), dechallengeDrugId: created.find((m) => m.drugKey === dechallengeDrug)?.id ?? null },
  });
  if (c.investigate) await db.investigation.create({ data: { patientId: p.id, adrEventId: ev.id, createdById: demoUserId, status: "IN_PROGRESS" } });
}

async function main() {
  if (process.argv.includes("--if-empty")) {
    // Deployed databases must never get (or keep) the documented local admin password.
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;
    if (!adminPassword || adminPassword === DEFAULT_ADMIN_PASSWORD) throw new Error("Set SEED_ADMIN_PASSWORD to a strong, non-default value.");
    if ((await db.user.count()) > 0) {
      const admin = await db.user.findUnique({ where: { regNo: "ADMIN-0001" } });
      if (admin && (await verify(admin.passwordHash, DEFAULT_ADMIN_PASSWORD))) {
        await db.user.update({ where: { id: admin.id }, data: { passwordHash: await hash(adminPassword) } });
        console.log("Admin still had the default password – replaced with SEED_ADMIN_PASSWORD.");
      }
      return console.log("Database already has users – seed skipped.");
    }
  }
  if (process.argv.includes("--e2e")) {
    const { count } = await db.user.deleteMany({ where: { email: { endsWith: E2E_EMAIL_DOMAIN } } });
    if (count) console.log(`Removed ${count} end-to-end test account(s).`);
  }
  for (const { password, ...u } of USERS) {
    const passwordHash = await hash(password);
    // Reset demo accounts to their documented state on every seed.
    await db.user.upsert({ where: { regNo: u.regNo }, update: { ...u, passwordHash }, create: { ...u, passwordHash } });
  }
  const demo = await db.user.findUniqueOrThrow({ where: { regNo: "DEMO-0001" } });
  for (const c of CASES) await seedCase(c, demo.id);
  console.log(`Seeded ${USERS.length} demo users and ${CASES.length} synthetic patients.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
