import { StatusBadge, type Tone } from "@/components/clinical/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LiverAssessment } from "@/lib/clinical/liver";
import { KDIGO_LABELS, type RenalAssessment } from "@/lib/clinical/renal";
import type { Lab } from "@/lib/clinical/types";
import { fmtDate, fmtNum, humanise } from "@/lib/format";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b py-1.5 last:border-0">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="text-right font-medium">{children}</dd>
  </div>
);

const stageTone = (s?: string): Tone => (!s ? "unknown" : s === "G1" || s === "G2" ? "low" : s === "G3a" || s === "G3b" ? "moderate" : "high");

export function RenalCard({ renal }: { renal: RenalAssessment }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          Renal function
          {renal.stage ? <StatusBadge tone={stageTone(renal.stage)}>KDIGO {renal.stage}</StatusBadge> : <StatusBadge tone="unknown">Not assessable</StatusBadge>}
        </CardTitle>
        <CardDescription>Latest creatinine; eGFR by CKD-EPI 2021 unless overridden.</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="text-sm">
          <Row label="Creatinine">{renal.creatinine ? `${renal.creatinine.value} ${renal.creatinine.unit} (${fmtNum(renal.creatinine.mgDl, 2)} mg/dL) · ${fmtDate(renal.creatinine.takenAt)}` : "—"}</Row>
          {renal.stage && <Row label="KDIGO GFR category">{renal.stage}: {KDIGO_LABELS[renal.stage]}</Row>}
          <Row label="eGFR used">{renal.egfr != null ? `${Math.round(renal.egfr)} mL/min/1.73 m² (${renal.egfrSource})` : "—"}</Row>
          {renal.egfrSource === "Manual override" && <Row label="Calculated eGFR">{renal.egfrCalculated != null ? `${Math.round(renal.egfrCalculated)} mL/min/1.73 m²` : "—"}</Row>}
          <Row label="CrCl (Cockcroft-Gault)">{renal.crcl ? `${Math.round(renal.crcl.value)} mL/min (${renal.crcl.weightUsed})` : "—"}</Row>
        </dl>
        {renal.missing.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{renal.missing.map((m) => <li key={m}>{m}</li>)}</ul>}
      </CardContent>
    </Card>
  );
}

const labText = (l?: Lab) => (l ? `${l.value} ${l.unit}${l.refHigh != null ? ` (ULN ${l.refHigh})` : ""} · ${fmtDate(l.takenAt)}` : "—");

export function LiverCard({ liver, liverDisease }: { liver: LiverAssessment; liverDisease?: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center justify-between gap-2">
          Liver function
          {liver.hysLaw ? <StatusBadge tone="high">Hy&apos;s law pattern</StatusBadge> : liver.abnormal ? <StatusBadge tone="moderate">Abnormal</StatusBadge> : liver.missing.includes("No liver function tests on record") ? <StatusBadge tone="unknown">No LFTs</StatusBadge> : <StatusBadge tone="low">Within range</StatusBadge>}
        </CardTitle>
        <CardDescription>R = (ALT/ULN) ÷ (ALP/ULN): ≥5 hepatocellular, ≤2 cholestatic, otherwise mixed.</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="text-sm">
          <Row label="ALT">{labText(liver.alt)}</Row>
          <Row label="ALP">{labText(liver.alp)}</Row>
          <Row label="Bilirubin">{labText(liver.bilirubin)}</Row>
          <Row label="R ratio">{liver.r != null ? `${fmtNum(liver.r, 1)} – ${humanise(liver.pattern!)}` : "Not calculated (no enzyme elevation or limits missing)"}</Row>
          <Row label="Hy's law pattern (ALT >3×ULN and bilirubin >2×ULN)">{liver.hysLaw == null ? "Not assessable" : liver.hysLaw ? "Present" : "Absent"}</Row>
          {liverDisease && <Row label="Liver disease">Recorded</Row>}
        </dl>
        {liver.missing.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{liver.missing.map((m) => <li key={m}>{m}</li>)}</ul>}
      </CardContent>
    </Card>
  );
}
