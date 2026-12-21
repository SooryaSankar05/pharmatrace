import type { ConditionCause } from "../types";
import { ev } from "./drugs";

// DEMONSTRATION DATA. Condition/lab → reaction links, each quoting a product label that names the
// condition as a risk factor for the reaction. Shown as "could contribute independently – pharmacist
// to assess", never as an established cause. Checked verbatim by evidence.test.ts.

const NOTE = "Named in a product label as a risk factor for this reaction; may contribute independently of the suspect medicine – pharmacist to assess.";

const hyperK = ev("lisinopril", "warnings_and_cautions", "Risk factors for the development of hyperkalemia include renal insufficiency, diabetes mellitus");
const digTox = ev("digoxin", "warnings_and_cautions", "Low body weight, advanced age or impaired renal function, hypokalemia, hypercalcemia, or hypomagnesemia may predispose to digoxin toxicity.");

export const CONDITION_CAUSES: ConditionCause[] = [
  { trigger: { kind: "CONDITION", conditionKey: "CKD" }, reactionKey: "HYPERKALAEMIA", note: NOTE, evidence: hyperK },
  { trigger: { kind: "CONDITION", conditionKey: "DIABETES" }, reactionKey: "HYPERKALAEMIA", note: NOTE, evidence: hyperK },
  {
    trigger: { kind: "CONDITION", conditionKey: "HYPOTHYROIDISM" }, reactionKey: "MYOPATHY",
    note: `${NOTE} The label specifies uncontrolled hypothyroidism – check thyroid status.`,
    evidence: ev("simvastatin", "warnings_and_cautions", "Risk factors for myopathy include age 65 years or greater, uncontrolled hypothyroidism"),
  },
  { trigger: { kind: "LAB", code: "POTASSIUM", direction: "LOW" }, reactionKey: "DIGOXIN_TOXICITY", note: NOTE, evidence: digTox },
  { trigger: { kind: "LAB", code: "MAGNESIUM", direction: "LOW" }, reactionKey: "DIGOXIN_TOXICITY", note: NOTE, evidence: digTox },
  {
    trigger: { kind: "CONDITION", conditionKey: "LIVER_DISEASE" }, reactionKey: "BLEEDING",
    note: "Named in the warfarin label as a factor that may increase the INR response; may contribute independently – pharmacist to assess.",
    evidence: ev("warfarin", "warnings_and_cautions", "The following factors may be responsible for increased INR response: diarrhea, hepatic disorders"),
  },
  {
    trigger: { kind: "CONDITION", conditionKey: "HEART_FAILURE" }, reactionKey: "RENAL_IMPAIRMENT", note: NOTE,
    evidence: ev("ibuprofen", "warnings", "Patients at greatest risk of this reaction are those with impaired renal function, heart failure, liver dysfunction"),
  },
];
