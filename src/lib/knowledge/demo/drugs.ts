import type { DrugEntry, Evidence, LabelSection } from "../types";

// DEMONSTRATION DATA. Every fact quotes the snapshotted FDA label in ./labels/<key>.json
// (checked by evidence.test.ts). verified: false until a pharmacist checks it against a current
// validated reference. Latencies are deliberately absent: the labels do not state them.

export const ev = (sourceKey: string, section: LabelSection, quote: string): Evidence => ({ sourceKey, section, quote });

const REVIEW = "review dose – pharmacist decision";

export const DRUGS: DrugEntry[] = [
  {
    key: "amlodipine",
    genericName: "Amlodipine",
    synonyms: ["amlodipine besylate", "norvasc", "istin"],
    sourceKey: "amlodipine",
    verified: false,
    adverseEffects: [
      { reactionKey: "OEDEMA", evidence: ev("amlodipine", "adverse_reactions", "Most common adverse reaction to amlodipine is edema which occurred in a dose related manner.") },
      { reactionKey: "HYPOTENSION", evidence: ev("amlodipine", "warnings_and_cautions", "Symptomatic hypotension is possible, particularly in patients with severe aortic stenosis.") },
    ],
    organFlags: [
      { organ: "HEPATIC", summary: `Extensively hepatically metabolised; label advises slow titration in severe hepatic impairment – ${REVIEW}.`, evidence: ev("amlodipine", "warnings_and_cautions", "Because NORVASC is extensively metabolized by the liver") },
    ],
  },
  {
    key: "simvastatin",
    genericName: "Simvastatin",
    synonyms: ["zocor"],
    sourceKey: "simvastatin",
    verified: false,
    adverseEffects: [
      {
        reactionKey: "MYOPATHY",
        evidence: ev("simvastatin", "warnings_and_cautions", "ZOCOR may cause myopathy and rhabdomyolysis."),
        riskFactors: {
          factors: [{ kind: "AGE_MIN", years: 65 }, { kind: "CONDITION", conditionKey: "HYPOTHYROIDISM" }, { kind: "RENAL_IMPAIRMENT" }],
          evidence: ev("simvastatin", "warnings_and_cautions", "Risk factors for myopathy include age 65 years or greater, uncontrolled hypothyroidism, renal impairment"),
        },
      },
      { reactionKey: "HEPATOTOXICITY", evidence: ev("simvastatin", "warnings_and_cautions", "Increases in serum transaminases have been reported with use of ZOCOR") },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Lower starting dose in severe renal impairment per label – ${REVIEW}.`, threshold: { measure: "CrCl", op: "<", value: 30 }, evidence: ev("simvastatin", "dosage_and_administration", "Patients with Severe Renal Impairment: Recommended starting dosage is simvastatin 5 mg once daily.") },
    ],
  },
  {
    key: "clarithromycin",
    genericName: "Clarithromycin",
    synonyms: ["biaxin", "klaricid"],
    sourceKey: "clarithromycin",
    verified: false,
    adverseEffects: [
      { reactionKey: "HEPATOTOXICITY", evidence: ev("clarithromycin", "warnings_and_cautions", "Hepatic dysfunction, including increased liver enzymes, and hepatocellular and/or cholestatic hepatitis, with or without jaundice, has been reported with clarithromycin.") },
      { reactionKey: "QT_PROLONGATION", evidence: ev("clarithromycin", "warnings_and_cautions", "QT Prolongation : Avoid clarithromycin in patients with known QT prolongation") },
      { reactionKey: "CDAD", evidence: ev("clarithromycin", "warnings_and_cautions", "Clostridium difficile associated diarrhea (CDAD) : Evaluate if diarrhea occurs") },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Label recommends dose reduction in severe renal impairment – ${REVIEW}.`, threshold: { measure: "CrCl", op: "<", value: 30 }, evidence: ev("clarithromycin", "dosage_and_administration", "Patients with severe renal impairment (CL cr of <30 mL/min) Reduce the dosage of clarithromycin by 50%") },
      { organ: "HEPATIC", summary: `Label notes hepatic impairment as a consideration alongside severe renal impairment – ${REVIEW}.`, evidence: ev("clarithromycin", "use_in_specific_populations", "in the presence of severe renal impairment with or without coexisting hepatic impairment, decreased dosage or prolonged dosing intervals may be appropriate") },
    ],
  },
  {
    key: "warfarin",
    genericName: "Warfarin",
    synonyms: ["warfarin sodium", "coumadin", "marevan"],
    sourceKey: "warfarin",
    verified: false,
    adverseEffects: [
      { reactionKey: "BLEEDING", evidence: ev("warfarin", "boxed_warning", "Warfarin sodium can cause major or fatal bleeding") },
    ],
    organFlags: [
      { organ: "HEPATIC", summary: `Label lists moderate to severe hepatic impairment as increasing risk – ${REVIEW}.`, evidence: ev("warfarin", "warnings_and_cautions", "the risks of warfarin sodium therapy may be increased: Moderate to severe hepatic impairment") },
    ],
  },
  {
    key: "amiodarone",
    genericName: "Amiodarone",
    synonyms: ["amiodarone hydrochloride", "pacerone", "cordarone"],
    sourceKey: "amiodarone",
    verified: false,
    adverseEffects: [
      { reactionKey: "HEPATOTOXICITY", evidence: ev("amiodarone", "warnings_and_cautions", "Pacerone can cause life-threatening hepatic injury.") },
      { reactionKey: "PULMONARY_TOXICITY", evidence: ev("amiodarone", "boxed_warning", "Pacerone can cause pulmonary toxicity (hypersensitivity pneumonitis or interstitial/alveolar pneumonitis)") },
      { reactionKey: "THYROID_DYSFUNCTION", evidence: ev("amiodarone", "warnings_and_cautions", "Thyroid Abnormalities: Hyperthyroidism or hypothyroidism.") },
      { reactionKey: "MYOPATHY", evidence: ev("amiodarone", "adverse_reactions", "Musculoskeletal: myopathy, muscle weakness, rhabdomyolysis.") },
    ],
    organFlags: [],
  },
  {
    key: "lisinopril",
    genericName: "Lisinopril",
    synonyms: ["zestril", "prinivil"],
    sourceKey: "lisinopril",
    verified: false,
    adverseEffects: [
      { reactionKey: "ANGIOEDEMA", evidence: ev("lisinopril", "warnings_and_cautions", "have occurred in patients treated with angiotensin converting enzyme inhibitors, including Zestril, at any time during treatment.") },
      {
        reactionKey: "HYPERKALAEMIA",
        evidence: ev("lisinopril", "warnings_and_cautions", "Drugs that inhibit the renin angiotensin system can cause hyperkalemia."),
        riskFactors: {
          factors: [{ kind: "RENAL_IMPAIRMENT" }, { kind: "CONDITION", conditionKey: "DIABETES" }],
          evidence: ev("lisinopril", "warnings_and_cautions", "Risk factors for the development of hyperkalemia include renal insufficiency, diabetes mellitus"),
        },
      },
      { reactionKey: "COUGH", evidence: ev("lisinopril", "adverse_reactions", "Hypertension: headache, dizziness and cough") },
      { reactionKey: "HYPOTENSION", evidence: ev("lisinopril", "warnings_and_cautions", "Hypotension: Patients with other heart or renal diseases have increased risk") },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Label requires dose adjustment at low creatinine clearance – ${REVIEW}.`, threshold: { measure: "CrCl", op: "<=", value: 30 }, evidence: ev("lisinopril", "use_in_specific_populations", "Dose adjustment of Zestril is required in patients undergoing hemodialysis or whose creatinine clearance is ≤ 30 mL/min.") },
    ],
  },
  {
    key: "spironolactone",
    genericName: "Spironolactone",
    synonyms: ["aldactone"],
    sourceKey: "spironolactone",
    verified: false,
    adverseEffects: [
      {
        reactionKey: "HYPERKALAEMIA",
        evidence: ev("spironolactone", "warnings_and_cautions", "ALDACTONE can cause hyperkalemia."),
        riskFactors: { factors: [{ kind: "RENAL_IMPAIRMENT" }], evidence: ev("spironolactone", "use_in_specific_populations", "Patients with renal impairment are at increased risk of hyperkalemia.") },
      },
      { reactionKey: "GYNAECOMASTIA", evidence: ev("spironolactone", "warnings_and_cautions", "ALDACTONE can cause gynecomastia") },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Substantially renally excreted per label – ${REVIEW}.`, evidence: ev("spironolactone", "use_in_specific_populations", "ALDACTONE is substantially excreted by the kidney, and the risk of adverse reactions to this drug may be greater in patients with impaired renal function.") },
    ],
  },
  {
    key: "furosemide",
    genericName: "Furosemide",
    synonyms: ["frusemide", "lasix"],
    sourceKey: "furosemide",
    verified: false,
    adverseEffects: [
      { reactionKey: "ELECTROLYTE_DISTURBANCE", evidence: ev("furosemide", "warnings_and_cautions", "Furosemide may cause fluid, electrolyte, and metabolic abnormalities such as hypovolemia, hypokalemia, azotemia, hyponatremia") },
    ],
    organFlags: [],
  },
  {
    key: "metformin",
    genericName: "Metformin",
    synonyms: ["metformin hydrochloride", "glucophage"],
    sourceKey: "metformin",
    verified: false,
    adverseEffects: [
      {
        reactionKey: "LACTIC_ACIDOSIS",
        evidence: ev("metformin", "boxed_warning", "Postmarketing cases of metformin-associated lactic acidosis have resulted in death"),
        riskFactors: { factors: [{ kind: "RENAL_IMPAIRMENT" }, { kind: "AGE_MIN", years: 65 }], evidence: ev("metformin", "boxed_warning", "Risk factors for metformin-associated lactic acidosis include renal impairment, concomitant use of certain drugs (e.g., carbonic anhydrase inhibitors such as topiramate), age 65 years old or greater") },
      },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Contraindicated below the label's eGFR threshold – ${REVIEW}.`, threshold: { measure: "eGFR", op: "<", value: 30 }, evidence: ev("metformin", "contraindications", "contraindicated in patients with: Severe renal impairment (eGFR below 30") },
      { organ: "RENAL", summary: `Label does not recommend initiation in this eGFR range – ${REVIEW}.`, threshold: { measure: "eGFR", op: "<", value: 45 }, evidence: ev("metformin", "warnings_and_cautions", "is not recommended in patients with eGFR between 30-45") },
    ],
  },
  {
    key: "allopurinol",
    genericName: "Allopurinol",
    synonyms: ["zyloprim", "zyloric"],
    sourceKey: "allopurinol",
    verified: false,
    adverseEffects: [
      { reactionKey: "SEVERE_SKIN_REACTION", evidence: ev("allopurinol", "warnings_and_cautions", "Serious and sometimes fatal dermatologic reactions, including toxic epidermal necrolysis (TEN), Stevens-Johnson syndrome (SJS), and drug reaction with eosinophilia and systemic symptoms (DRESS) have been reported in patients taking allopurinol") },
      { reactionKey: "HEPATOTOXICITY", evidence: ev("allopurinol", "warnings_and_cautions", "Cases of reversible hepatotoxicity have occurred.") },
      { reactionKey: "RENAL_IMPAIRMENT", evidence: ev("allopurinol", "adverse_reactions", "Urogenital: Renal failure, uremia, nephritis") },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Renally eliminated; label advises lower starting dose in renal impairment – ${REVIEW}.`, evidence: ev("allopurinol", "dosage_and_administration", "Initiate treatment with a lower dose of allopurinol tablets and increase the dose gradually in 50 mg/day increments every 2 weeks to 4 weeks in patients with renal impairment") },
    ],
  },
  {
    key: "ibuprofen",
    genericName: "Ibuprofen",
    synonyms: ["motrin", "brufen", "advil", "nurofen"],
    sourceKey: "ibuprofen",
    verified: false,
    adverseEffects: [
      { reactionKey: "GI_BLEEDING", evidence: ev("ibuprofen", "boxed_warning", "NSAIDS cause an increased risk of serious gastrointestinal adverse events including bleeding, ulceration, and perforation of the stomach or intestines, which can be fatal.") },
      { reactionKey: "RENAL_IMPAIRMENT", evidence: ev("ibuprofen", "warnings", "Renal toxicity has also been seen in patients in whom renal prostaglandins have a compensatory role in the maintenance of renal perfusion.") },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Label: no controlled data in advanced renal disease – ${REVIEW}.`, threshold: { measure: "eGFR", op: "<", value: 30 }, thresholdNote: "App convention: label says \"advanced renal disease\" without a number; mapped to eGFR < 30 (KDIGO G4–G5).", evidence: ev("ibuprofen", "warnings", "No information is available from controlled clinical studies regarding the use of Ibuprofen tablets in patients with advanced renal disease.") },
    ],
  },
  {
    key: "naproxen",
    genericName: "Naproxen",
    synonyms: ["naprosyn", "aleve"],
    sourceKey: "naproxen",
    verified: false,
    adverseEffects: [
      { reactionKey: "GI_BLEEDING", evidence: ev("naproxen", "boxed_warning", "NSAIDs cause an increased risk of serious gastrointestinal (GI) adverse events including bleeding, ulceration, and perforation of the stomach or intestines, which can be fatal.") },
      { reactionKey: "RENAL_IMPAIRMENT", evidence: ev("naproxen", "warnings_and_cautions", "Renal Toxicity: Monitor renal function in patients with renal or hepatic impairment, heart failure, dehydration, or hypovolemia.") },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Label advises avoiding use in advanced renal disease – ${REVIEW}.`, threshold: { measure: "eGFR", op: "<", value: 30 }, thresholdNote: "App convention: label says \"advanced renal disease\" without a number; mapped to eGFR < 30 (KDIGO G4–G5).", evidence: ev("naproxen", "warnings_and_cautions", "Avoid use of naproxen tablets in patients with advanced renal disease unless benefits are expected to outweigh risk of worsening renal function.") },
    ],
  },
  {
    key: "paracetamol",
    genericName: "Paracetamol",
    synonyms: ["acetaminophen", "tylenol", "panadol"],
    sourceKey: "paracetamol",
    verified: false,
    adverseEffects: [
      { reactionKey: "HEPATOTOXICITY", evidence: ev("paracetamol", "warnings", "Severe liver damage may occur if adult takes more than 4,000 mg of acetaminophen in 24 hours") },
      { reactionKey: "SEVERE_SKIN_REACTION", evidence: ev("paracetamol", "warnings", "acetaminophen may cause severe skin reactions.") },
    ],
    organFlags: [
      { organ: "HEPATIC", summary: `OTC label: ask a doctor before use with liver disease – ${REVIEW}.`, evidence: ev("paracetamol", "warnings", "Ask a doctor before use if the user has liver disease") },
    ],
  },
  {
    key: "digoxin",
    genericName: "Digoxin",
    synonyms: ["lanoxin"],
    sourceKey: "digoxin",
    verified: false,
    adverseEffects: [
      {
        reactionKey: "DIGOXIN_TOXICITY",
        evidence: ev("digoxin", "warnings_and_cautions", "Digoxin toxicity: Indicated by nausea, vomiting, visual disturbances, and cardiac arrhythmias."),
        riskFactors: {
          factors: [{ kind: "LOW_BODY_WEIGHT" }, { kind: "ADVANCED_AGE" }, { kind: "RENAL_IMPAIRMENT" }, { kind: "LAB_LOW", code: "POTASSIUM" }, { kind: "LAB_LOW", code: "MAGNESIUM" }],
          evidence: ev("digoxin", "warnings_and_cautions", "Low body weight, advanced age or impaired renal function, hypokalemia, hypercalcemia, or hypomagnesemia may predispose to digoxin toxicity."),
        },
      },
    ],
    organFlags: [
      { organ: "RENAL", summary: `Renally excreted; label says consider renal function in dosing – ${REVIEW}.`, evidence: ev("digoxin", "use_in_specific_populations", "LANOXIN is excreted by the kidneys. Consider renal function during dosage selection.") },
    ],
  },
  {
    key: "levothyroxine",
    genericName: "Levothyroxine",
    synonyms: ["levothyroxine sodium", "synthroid", "eltroxin", "thyroxine"],
    sourceKey: "levothyroxine",
    verified: false,
    adverseEffects: [
      { reactionKey: "ARRHYTHMIA", evidence: ev("levothyroxine", "warnings_and_cautions", "increased risk of cardiac adverse reactions, including atrial fibrillation.") },
    ],
    organFlags: [],
  },
  {
    key: "omeprazole",
    genericName: "Omeprazole",
    synonyms: ["prilosec", "losec"],
    sourceKey: "omeprazole",
    verified: false,
    adverseEffects: [
      { reactionKey: "ELECTROLYTE_DISTURBANCE", evidence: ev("omeprazole", "warnings_and_cautions", "Hypomagnesemia and Mineral Metabolism: Reported rarely with prolonged treatment with PPIs.") },
      { reactionKey: "CDAD", evidence: ev("omeprazole", "warnings_and_cautions", "Clostridium difficile -Associated Diarrhea: PPI therapy may be associated with increased risk.") },
    ],
    organFlags: [
      { organ: "HEPATIC", summary: `Exposure substantially increased in hepatic impairment per label – ${REVIEW}.`, evidence: ev("omeprazole", "use_in_specific_populations", "In patients with hepatic impairment (Child-Pugh Class A, B, or C) exposure to omeprazole substantially increased compared to healthy subjects.") },
    ],
  },
];
