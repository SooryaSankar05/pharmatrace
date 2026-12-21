import type { ReactionTerm } from "../types";

// Terminology only (names and synonyms), not clinical claims. Lab codes follow LabResult.code.
export const REACTIONS: ReactionTerm[] = [
  { key: "MYOPATHY", name: "Myopathy / rhabdomyolysis", synonyms: ["myopathy", "myalgia", "muscle pain", "muscle ache", "muscle weakness", "rhabdomyolysis", "raised ck", "elevated ck", "creatine kinase"], objectiveLabCodes: ["CK"] },
  { key: "HEPATOTOXICITY", name: "Hepatotoxicity / liver injury", synonyms: ["hepatotoxicity", "liver injury", "hepatitis", "dili", "raised lfts", "deranged lfts", "elevated transaminases", "raised alt", "jaundice", "hepatic injury"], objectiveLabCodes: ["ALT", "AST", "ALP", "BILIRUBIN"] },
  { key: "HYPERKALAEMIA", name: "Hyperkalaemia", synonyms: ["hyperkalaemia", "hyperkalemia", "high potassium", "raised potassium"], objectiveLabCodes: ["POTASSIUM"] },
  { key: "RENAL_IMPAIRMENT", name: "Renal impairment / acute kidney injury", synonyms: ["acute kidney injury", "aki", "renal failure", "renal impairment", "raised creatinine", "nephrotoxicity", "renal toxicity"], objectiveLabCodes: ["CREATININE"] },
  { key: "BLEEDING", name: "Bleeding", synonyms: ["bleeding", "haemorrhage", "hemorrhage", "bruising", "raised inr", "high inr", "over-anticoagulation"], objectiveLabCodes: ["INR", "HAEMOGLOBIN"] },
  { key: "GI_BLEEDING", name: "Gastrointestinal bleeding / ulceration", synonyms: ["gi bleed", "gi bleeding", "gastrointestinal bleeding", "melaena", "melena", "haematemesis", "hematemesis", "peptic ulcer"], objectiveLabCodes: ["HAEMOGLOBIN"] },
  { key: "ANGIOEDEMA", name: "Angioedema", synonyms: ["angioedema", "angio-oedema", "facial swelling", "tongue swelling", "lip swelling"], objectiveLabCodes: [] },
  { key: "LACTIC_ACIDOSIS", name: "Lactic acidosis", synonyms: ["lactic acidosis", "raised lactate"], objectiveLabCodes: ["LACTATE"] },
  { key: "SEVERE_SKIN_REACTION", name: "Severe cutaneous reaction (SJS/TEN/DRESS)", synonyms: ["stevens-johnson", "sjs", "toxic epidermal necrolysis", "ten", "dress", "severe rash", "skin reaction"], objectiveLabCodes: [] },
  { key: "HYPOTENSION", name: "Hypotension", synonyms: ["hypotension", "low blood pressure", "postural hypotension", "dizziness on standing"], objectiveLabCodes: [] },
  { key: "QT_PROLONGATION", name: "QT prolongation / torsades", synonyms: ["qt prolongation", "long qt", "qtc prolongation", "torsades"], objectiveLabCodes: [] },
  { key: "OEDEMA", name: "Peripheral oedema", synonyms: ["oedema", "edema", "ankle swelling", "peripheral oedema", "peripheral edema"], objectiveLabCodes: [] },
  { key: "COUGH", name: "Cough", synonyms: ["cough", "dry cough"], objectiveLabCodes: [] },
  { key: "ELECTROLYTE_DISTURBANCE", name: "Electrolyte disturbance", synonyms: ["hypokalaemia", "hypokalemia", "hyponatraemia", "hyponatremia", "hypomagnesaemia", "hypomagnesemia", "electrolyte disturbance"], objectiveLabCodes: ["SODIUM", "POTASSIUM", "MAGNESIUM"] },
  { key: "CDAD", name: "C. difficile-associated diarrhoea", synonyms: ["c. difficile", "c diff", "clostridium difficile", "clostridioides difficile", "cdad"], objectiveLabCodes: [] },
  { key: "PULMONARY_TOXICITY", name: "Pulmonary toxicity / pneumonitis", synonyms: ["pulmonary toxicity", "pneumonitis", "interstitial lung disease"], objectiveLabCodes: [] },
  { key: "THYROID_DYSFUNCTION", name: "Thyroid dysfunction", synonyms: ["hypothyroidism", "hyperthyroidism", "thyroid dysfunction", "abnormal tsh"], objectiveLabCodes: ["TSH"] },
  { key: "GYNAECOMASTIA", name: "Gynaecomastia", synonyms: ["gynaecomastia", "gynecomastia", "breast enlargement"], objectiveLabCodes: [] },
  { key: "DIGOXIN_TOXICITY", name: "Digoxin toxicity", synonyms: ["digoxin toxicity", "digitalis toxicity"], objectiveLabCodes: ["DIGOXIN_LEVEL"] },
  { key: "ARRHYTHMIA", name: "Arrhythmia", synonyms: ["arrhythmia", "atrial fibrillation", "palpitations", "tachycardia"], objectiveLabCodes: [] },
];

// Terminology mapping from free-text conditions to keys used by risk factors and alternative causes.
export const CONDITION_SYNONYMS: Record<string, string[]> = {
  HYPOTHYROIDISM: ["hypothyroidism", "underactive thyroid"],
  DIABETES: ["diabetes", "type 2 diabetes", "type 1 diabetes", "t2dm", "t1dm"],
  CKD: ["chronic kidney disease", "ckd", "renal insufficiency"],
  LIVER_DISEASE: ["liver disease", "cirrhosis", "hepatic impairment", "chronic hepatitis"],
  HEART_FAILURE: ["heart failure", "chf", "congestive cardiac failure"],
};
