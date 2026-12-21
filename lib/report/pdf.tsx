import { Document, Link, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ComponentProps, ReactNode } from "react";
import { DEMO_TEXT } from "@/components/clinical/demo-badge";
import type { ReportSnapshot } from "./snapshot";

// Built-in Helvetica only encodes WinAnsi; map the few symbols we use and drop anything else unsupported.
const WINANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const MAP: Record<string, string> = { "→": "->", "≥": ">=", "≤": "<=", "×": "x", "−": "-", "≈": "~" };
export const pdfSafe = (s: string) =>
  [...s].map((ch) => MAP[ch] ?? (ch.charCodeAt(0) < 256 || WINANSI_EXTRA.has(ch) ? ch : "?")).join("");

const NAVY = "#0B2545";
const TEAL = "#13A89E";
const GREY = "#5B6573";
const s = StyleSheet.create({
  page: { paddingTop: 64, paddingBottom: 56, paddingHorizontal: 40, fontSize: 9, fontFamily: "Helvetica", color: "#1F2933", lineHeight: 1.35 },
  header: { position: "absolute", top: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: NAVY, paddingBottom: 6 },
  brand: { fontSize: 11, fontFamily: "Helvetica-Bold", color: NAVY },
  // react-pdf misplaces fixed elements positioned with `bottom`; anchor from the top of the A4 page instead.
  footer: { position: "absolute", top: 806, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderTopColor: GREY, paddingTop: 4, fontSize: 7, color: GREY },
  watermark: { position: "absolute", top: 330, left: 60, fontSize: 110, color: "#E6E9EE", transform: "rotate(-35deg)", fontFamily: "Helvetica-Bold" },
  demo: { borderWidth: 1, borderColor: "#B45309", color: "#92400E", backgroundColor: "#FEF3C7", padding: 4, fontSize: 8, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", color: NAVY, marginTop: 12, marginBottom: 4, paddingBottom: 2, borderBottomWidth: 0.5, borderBottomColor: TEAL },
  h3: { fontFamily: "Helvetica-Bold", marginTop: 6, marginBottom: 2 },
  kv: { flexDirection: "row", marginBottom: 1 },
  k: { width: 130, color: GREY },
  v: { flex: 1 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#D5DAE1", paddingVertical: 2 },
  th: { fontFamily: "Helvetica-Bold", color: NAVY },
  muted: { color: GREY },
  bold: { fontFamily: "Helvetica-Bold" },
  box: { borderWidth: 1, borderColor: NAVY, padding: 6, marginTop: 4 },
});

const T = ({ children, ...props }: { children: ReactNode; style?: ComponentProps<typeof View>["style"]; fixed?: boolean }) => (
  <Text {...props}>{typeof children === "string" ? pdfSafe(children) : children}</Text>
);

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <View>
      {/* Keep the heading with ~50pt of content: the reserved space moves the heading to the next page when it
          would sit alone at the bottom, and the negative margin pulls the content back up under it.
          (react-pdf's minPresenceAhead did not prevent orphaned headings here.) */}
      <View wrap={false}><T style={s.h2}>{`${n}. ${title}`}</T><View style={{ height: 50 }} /></View>
      <View style={{ marginTop: -50 }}>{children}</View>
    </View>
  );
}

const KV = ({ k, v }: { k: string; v: string }) => (
  <View style={s.kv} wrap={false}><T style={s.k}>{k}</T><T style={s.v}>{v}</T></View>
);

function Table({ cols, rows }: { cols: { label: string; w: number }[]; rows: string[][] }) {
  return (
    <View>
      <View style={s.tr}>{cols.map((c) => <T key={c.label} style={{ ...s.th, flex: c.w, paddingRight: 4 }}>{c.label}</T>)}</View>
      {rows.map((r, i) => (
        <View key={i} style={s.tr} wrap={false}>{r.map((cell, j) => <T key={j} style={{ flex: cols[j].w, paddingRight: 4 }}>{cell}</T>)}</View>
      ))}
    </View>
  );
}

const list = (xs: string[], empty = "None recorded") => (xs.length ? xs.join("; ") : empty);

export function ReportDocument({ r }: { r: ReportSnapshot }) {
  const draft = r.meta.status === "DRAFT";
  return (
    <Document title={`ADR investigation report ${r.meta.reportNo}`} author="PharmaTrace" subject="Adverse drug reaction investigation – decision support">
      <Page size="A4" style={s.page} wrap>
        {draft && <T style={s.watermark} fixed>DRAFT</T>}
        <View style={s.header} fixed>
          <T style={s.brand}>PharmaTrace – ADR investigation report</T>
          <T>{`${r.meta.reportNo} · v${r.meta.version} · ${draft ? "DRAFT – not for clinical use" : "FINALISED"}`}</T>
        </View>
        <View style={s.footer} fixed>
          <T>Decision support only – pharmacist review required{r.meta.isDemo ? " · DEMONSTRATION DATA" : ""}</T>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} / ${totalPages}`} />
        </View>

        {r.meta.isDemo && <T style={s.demo}>{`${DEMO_TEXT}. Interactions, ADR profiles and latencies come from a small demonstration knowledge base quoted from FDA labels; it has not been clinically validated.`}</T>}

        <Section n={1} title="Report details">
          <KV k="Report number" v={r.meta.reportNo} />
          <KV k="Version / status" v={`${r.meta.version} / ${r.meta.status}`} />
          <KV k="Generated" v={r.meta.generatedAt} />
          <KV k="Prepared by" v={r.meta.preparedBy} />
          <KV k="Investigation ID" v={r.meta.investigationId} />
        </Section>

        <Section n={2} title="Patient (pseudonymised)">
          <KV k="Patient ID" v={r.patient.pseudoId} />
          <KV k="Age / sex" v={`${r.patient.age} / ${r.patient.sex}`} />
          <KV k="Weight / height" v={`${r.patient.weight} / ${r.patient.height}`} />
          <KV k="Active conditions" v={list(r.patient.conditions)} />
          <KV k="Allergies" v={list(r.patient.allergies, "None recorded")} />
        </Section>

        <Section n={3} title="Renal and hepatic function">
          <KV k="Serum creatinine" v={r.organ.creatinine} />
          <KV k="eGFR" v={r.organ.egfr} />
          <KV k="Creatinine clearance" v={r.organ.crcl} />
          <KV k="Liver tests" v={r.organ.liver} />
          {r.organ.missing.length > 0 && <KV k="Missing" v={list(r.organ.missing)} />}
        </Section>

        <Section n={4} title="Medication history">
          <Table
            cols={[{ label: "Medicine", w: 2 }, { label: "Dose / frequency", w: 3 }, { label: "Route", w: 1.2 }, { label: "Start", w: 1.6 }, { label: "Stop", w: 1.6 }, { label: "Indication", w: 2 }]}
            rows={r.medications.map((m) => [m.name, `${m.dose} · ${m.frequency}${m.doseChanges.length ? `\nDose changes: ${m.doseChanges.join("; ")}` : ""}`, m.route, m.start, m.stop, m.indication])}
          />
        </Section>

        <Section n={5} title="Adverse drug reaction">
          <KV k="Reaction" v={r.adr.reaction} />
          <KV k="Knowledge-base term" v={r.adr.term} />
          <KV k="Manifestations" v={r.adr.manifestations} />
          <KV k="Onset / duration" v={`${r.adr.onset} / ${r.adr.duration}`} />
          <KV k="Severity" v={r.adr.severity} />
          <KV k="Seriousness (ICH E2A)" v={list(r.adr.seriousness, "Not serious")} />
          <KV k="Related laboratory findings" v={r.adr.labs} />
          <KV k="Dechallenge" v={r.adr.dechallenge} />
          <KV k="Rechallenge" v={r.adr.rechallenge} />
        </Section>

        <Section n={6} title="Timeline summary">
          <Table
            cols={[{ label: "Medicine", w: 2 }, { label: "Started", w: 2.6 }, { label: "Stopped", w: 2.6 }, { label: "Temporal", w: 1.6 }, { label: "Reasoning", w: 4 }]}
            rows={r.timeline.map((t) => [t.medicine, t.started, t.stopped, t.temporal, t.reason])}
          />
        </Section>

        <Section n={7} title="Drug–drug interactions">
          {r.interactions.length === 0 ? <T style={s.muted}>No interactions found in the knowledge base for these medicines.</T> : r.interactions.map((i) => (
            <View key={i.pair} style={{ marginBottom: 4 }} wrap={false}>
              <T style={s.h3}>{`${i.pair} – ${i.severity}${i.activeAtOnset ? " · active at onset" : " · not active at onset"}${i.relevant ? " · relevant to this reaction" : ""}`}</T>
              <T>{`Mechanism: ${i.mechanism}`}</T>
              <T>{`Consequence: ${i.consequence}`}</T>
              {i.evidence.map((e) => <T key={e} style={s.muted}>{e}</T>)}
            </View>
          ))}
        </Section>

        <Section n={8} title="Organ-function flags">
          {r.organ.flags.length === 0 ? <T style={s.muted}>No renal or hepatic flags apply to the recorded medicines.</T> : (
            <Table cols={[{ label: "Medicine", w: 2 }, { label: "Status", w: 1.4 }, { label: "Reason", w: 7 }]} rows={r.organ.flags.map((f) => [f.medicine, f.status, f.reason])} />
          )}
        </Section>

        <Section n={9} title="Alternative explanations and missing information">
          {r.alternatives.length === 0 ? <T style={s.muted}>No alternative explanations identified from the recorded data.</T> : (
            <Table cols={[{ label: "Type", w: 1.2 }, { label: "Explanation", w: 3 }, { label: "Detail", w: 7 }]} rows={r.alternatives.map((a) => [a.kind, a.label, a.detail])} />
          )}
          <T style={s.h3}>Missing information</T>
          {r.missing.length === 0 ? <T style={s.muted}>None identified.</T> : r.missing.map((m) => <T key={m.text}>{`${m.important ? "[Important] " : ""}${m.text}`}</T>)}
        </Section>

        <Section n={10} title="Causality assessment (Naranjo and WHO-UMC)">
          {r.causality.map((c) => (
            <View key={c.medicine} style={{ marginBottom: 6 }}>
              <T style={s.h3}>{`${c.medicine} – Naranjo ${c.naranjo.total} (${c.naranjo.category}) · WHO-UMC ${c.whoConfirmed ? `${c.whoConfirmed} (confirmed by pharmacist)` : `${c.whoSuggested} (suggested, not confirmed)`}`}</T>
              <Table
                cols={[{ label: "Naranjo question", w: 6 }, { label: "Answer", w: 1.4 }, { label: "Basis", w: 4 }]}
                rows={c.answers.map((a) => [a.question, a.answer + (a.overridden ? " *" : ""), a.source])}
              />
              <Table cols={[{ label: "WHO-UMC criterion", w: 8 }, { label: "Assessment", w: 2 }]} rows={c.who.map((w) => [w.criterion, w.value + (w.overridden ? " *" : "")])} />
            </View>
          ))}
          <T style={s.muted}>* changed by the pharmacist from the pre-filled value (recorded in the audit log).</T>
        </Section>

        <Section n={11} title="Suspect ranking">
          {!r.ranking.ranked && <T style={s.bold}>{`Not ranked: ${r.ranking.reason}`}</T>}
          <Table
            cols={[{ label: "#", w: 0.5 }, { label: "Medicine", w: 2 }, { label: "Score", w: 0.8 }, { label: "Wording", w: 2.4 }, { label: "Uncertainty", w: 1.4 }, { label: "Score breakdown", w: 5 }]}
            rows={r.ranking.suspects.map((x) => [x.rank != null && r.ranking.ranked ? String(x.rank) : "–", x.medicine, String(x.score), x.label, x.uncertainty, x.breakdown.join("; ")])}
          />
          <T style={s.muted}>Wording describes how strongly the evidence suggests a medicine may have contributed; it does not establish causation.</T>
        </Section>

        <Section n={12} title="Pharmacist final assessment, sources and disclaimer">
          {r.final ? (
            <View style={s.box} wrap={false}>
              <T>{r.final.assessment}</T>
              <T style={{ ...s.muted, marginTop: 4 }}>{`Attested by ${r.final.by} on ${r.final.attestedAt}: I have reviewed this investigation and the final assessment is my own professional judgement.`}</T>
            </View>
          ) : (
            <T style={s.bold}>Not yet finalised – no pharmacist final assessment has been recorded. This draft must not be used for clinical decisions.</T>
          )}
          <T style={s.h3}>Sources</T>
          {r.sources.length === 0 ? <T style={s.muted}>No knowledge-base sources were used.</T> : r.sources.map((src) => (
            <Text key={src.url}><Link src={src.url}>{pdfSafe(src.title)}</Link>{pdfSafe(` – effective ${src.effective}`)}</Text>
          ))}
          <T style={s.h3}>Disclaimer</T>
          <T>{r.meta.disclaimer}</T>
        </Section>
      </Page>
    </Document>
  );
}
