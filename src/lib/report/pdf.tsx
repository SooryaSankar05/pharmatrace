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
const TEAL_DARK = "#0B7A72";
const TEAL_BG = "#E6F6F4";
const GREY = "#5B6B7F";
const LINE = "#E2E8F0";
const PANEL = "#F5F7FB";
type Tone = "high" | "moderate" | "low" | "unknown";
const TONES: Record<Tone, { fg: string; bg: string }> = {
  high: { fg: "#B91C1C", bg: "#FEE2E2" },
  moderate: { fg: "#92400E", bg: "#FEF3C7" },
  low: { fg: "#166534", bg: "#DCFCE7" },
  unknown: { fg: "#374151", bg: "#F3F4F6" },
};
const adrTone = (sev: string): Tone => (/severe|life/i.test(sev) ? "high" : /moderate/i.test(sev) ? "moderate" : "low");
const ixTone = (sev: string): Tone => (/high/i.test(sev) ? "high" : /moderate/i.test(sev) ? "moderate" : "low");

const s = StyleSheet.create({
  page: { paddingTop: 62, paddingBottom: 56, paddingHorizontal: 40, fontSize: 9, fontFamily: "Helvetica", color: "#1F2933", lineHeight: 1.4 },
  header: { position: "absolute", top: 0, left: 0, right: 0, height: 36, backgroundColor: NAVY, paddingHorizontal: 40, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stripe: { position: "absolute", top: 36, left: 0, right: 0, height: 3, backgroundColor: TEAL },
  logo: { width: 14, height: 14, borderRadius: 3, backgroundColor: TEAL, marginRight: 6 },
  brand: { fontSize: 11, fontFamily: "Helvetica-Bold", color: "#FFFFFF" },
  brandSub: { fontSize: 9, color: "#C9D6E6", marginLeft: 6 },
  headerRight: { fontSize: 8, color: "#E6EDF5" },
  // react-pdf misplaces fixed elements positioned with `bottom`; anchor from the top of the A4 page instead.
  footer: { position: "absolute", top: 806, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderTopColor: LINE, paddingTop: 5, fontSize: 7, color: GREY },
  watermark: { position: "absolute", top: 330, left: 60, fontSize: 110, color: "#EEF1F5", transform: "rotate(-35deg)", fontFamily: "Helvetica-Bold" },
  demo: { borderWidth: 1, borderColor: "#F2C94C", color: "#92400E", backgroundColor: "#FEF3C7", padding: 6, borderRadius: 4, fontSize: 8, fontFamily: "Helvetica-Bold", marginBottom: 10 },
  cover: { backgroundColor: PANEL, borderRadius: 6, borderLeftWidth: 4, padding: 14, marginBottom: 10 },
  eyebrow: { fontSize: 7.5, fontFamily: "Helvetica-Bold", color: TEAL_DARK, letterSpacing: 1 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", color: NAVY, marginTop: 2, marginBottom: 6 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  tiles: { flexDirection: "row", marginTop: 10 },
  tile: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 4, borderWidth: 0.5, borderColor: LINE, padding: 7, marginRight: 6 },
  tileLabel: { fontSize: 7, color: GREY, marginBottom: 2 },
  tileValue: { fontSize: 10, fontFamily: "Helvetica-Bold", color: NAVY },
  h2row: { flexDirection: "row", alignItems: "center", marginTop: 14, marginBottom: 6, paddingBottom: 4, borderBottomWidth: 0.5, borderBottomColor: LINE },
  num: { width: 16, height: 16, borderRadius: 4, backgroundColor: TEAL, alignItems: "center", justifyContent: "center", marginRight: 7 },
  numText: { color: "#FFFFFF", fontSize: 8, fontFamily: "Helvetica-Bold", lineHeight: 1 },
  h2: { fontSize: 11.5, fontFamily: "Helvetica-Bold", color: NAVY },
  h3: { fontFamily: "Helvetica-Bold", color: NAVY, marginTop: 6, marginBottom: 3 },
  kv: { flexDirection: "row", paddingVertical: 2.5, borderBottomWidth: 0.5, borderBottomColor: LINE },
  k: { width: 130, color: GREY, fontSize: 8.5 },
  v: { flex: 1 },
  thead: { flexDirection: "row", backgroundColor: NAVY, borderTopLeftRadius: 3, borderTopRightRadius: 3, paddingVertical: 3.5, paddingHorizontal: 4 },
  th: { fontFamily: "Helvetica-Bold", color: "#FFFFFF", fontSize: 8 },
  tr: { flexDirection: "row", paddingVertical: 3, paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: LINE },
  card: { backgroundColor: PANEL, borderRadius: 4, borderLeftWidth: 3, padding: 7, marginBottom: 6 },
  cardHead: { backgroundColor: TEAL_BG, borderRadius: 3, paddingVertical: 4, paddingHorizontal: 6, marginBottom: 4 },
  muted: { color: GREY },
  bold: { fontFamily: "Helvetica-Bold" },
  quote: { color: GREY, fontSize: 8, marginTop: 2, paddingLeft: 6, borderLeftWidth: 1.5, borderLeftColor: TEAL },
  box: { borderWidth: 1, borderRadius: 4, padding: 8, marginTop: 4 },
  link: { color: TEAL_DARK },
});

const T = ({ children, ...props }: { children: ReactNode; style?: ComponentProps<typeof View>["style"]; fixed?: boolean }) => (
  <Text {...props}>{typeof children === "string" ? pdfSafe(children) : children}</Text>
);

const Pill = ({ tone, children, dark }: { tone?: Tone; children: string; dark?: boolean }) => (
  <View style={{ backgroundColor: dark ? NAVY : TONES[tone ?? "unknown"].bg, borderRadius: 8, paddingVertical: 1.5, paddingHorizontal: 6, marginRight: 4, marginBottom: 3 }}>
    <T style={{ fontSize: 7.5, fontFamily: "Helvetica-Bold", color: dark ? "#FFFFFF" : TONES[tone ?? "unknown"].fg }}>{children}</T>
  </View>
);

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <View>
      {/* Keep the heading with ~50pt of content: the reserved space moves the heading to the next page when it
          would sit alone at the bottom, and the negative margin pulls the content back up under it.
          (react-pdf's minPresenceAhead did not prevent orphaned headings here.) */}
      <View wrap={false}>
        <View style={s.h2row}><View style={s.num}><T style={s.numText}>{String(n)}</T></View><T style={s.h2}>{title}</T></View>
        <View style={{ height: 50 }} />
      </View>
      <View style={{ marginTop: -50 }}>{children}</View>
    </View>
  );
}

const KV = ({ k, v }: { k: string; v: string }) => (
  <View style={s.kv} wrap={false}><T style={s.k}>{k}</T><T style={s.v}>{v}</T></View>
);

function Table({ cols, rows }: { cols: { label: string; w: number }[]; rows: string[][] }) {
  return (
    <View style={{ marginBottom: 4 }}>
      <View style={s.thead} wrap={false}>{cols.map((c) => <T key={c.label} style={{ ...s.th, flex: c.w, paddingRight: 4 }}>{c.label}</T>)}</View>
      {rows.map((r, i) => (
        <View key={i} style={{ ...s.tr, backgroundColor: i % 2 ? PANEL : "#FFFFFF" }} wrap={false}>
          {r.map((cell, j) => <T key={j} style={{ flex: cols[j].w, paddingRight: 4 }}>{cell}</T>)}
        </View>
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
          <View style={s.row}><View style={s.logo} /><T style={s.brand}>PharmaTrace</T><T style={s.brandSub}>ADR investigation report</T></View>
          <T style={s.headerRight}>{`${r.meta.reportNo} · v${r.meta.version} · ${draft ? "DRAFT – not for clinical use" : "FINALISED"}`}</T>
        </View>
        <View style={s.stripe} fixed />
        <View style={s.footer} fixed>
          <T>Decision support only – pharmacist review required{r.meta.isDemo ? " · DEMONSTRATION DATA" : ""}</T>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} / ${totalPages}`} />
        </View>

        <View style={{ ...s.cover, borderLeftColor: TONES[adrTone(r.adr.severity)].fg }} wrap={false}>
          <T style={s.eyebrow}>ADVERSE DRUG REACTION INVESTIGATION</T>
          <T style={s.title}>{r.adr.reaction}</T>
          <View style={s.row}>
            <Pill dark>{r.patient.pseudoId}</Pill>
            <Pill>{`${r.patient.age} · ${r.patient.sex}`}</Pill>
            <Pill>{`Onset ${r.adr.onset}`}</Pill>
            <Pill tone={adrTone(r.adr.severity)}>{r.adr.severity}</Pill>
            <Pill tone={draft ? "moderate" : "low"}>{draft ? "Draft – pharmacist review pending" : "Finalised by pharmacist"}</Pill>
          </View>
          <View style={s.tiles}>
            <View style={s.tile}>
              <T style={s.tileLabel}>Highest-ranked suspect (decision support)</T>
              <T style={s.tileValue}>{r.ranking.ranked && r.ranking.suspects[0] ? r.ranking.suspects[0].medicine : "Not ranked"}</T>
              {r.ranking.ranked && r.ranking.suspects[0] && <T style={s.muted}>{r.ranking.suspects[0].label}</T>}
            </View>
            <View style={s.tile}>
              <T style={s.tileLabel}>Interactions in the knowledge base</T>
              <T style={s.tileValue}>{String(r.interactions.length)}</T>
              <T style={s.muted}>{`${r.interactions.filter((i) => i.relevant).length} relevant to this reaction`}</T>
            </View>
            <View style={{ ...s.tile, marginRight: 0 }}>
              <T style={s.tileLabel}>Prepared by</T>
              <T style={s.tileValue}>{r.meta.preparedBy}</T>
              <T style={s.muted}>{r.meta.generatedAt}</T>
            </View>
          </View>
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
            <View key={i.pair} style={{ ...s.card, borderLeftColor: TONES[ixTone(i.severity)].fg }} wrap={false}>
              <View style={s.row}>
                <T style={{ ...s.bold, color: NAVY, fontSize: 10, marginRight: 6, marginBottom: 3 }}>{i.pair}</T>
                <Pill tone={ixTone(i.severity)}>{`${i.severity} severity`}</Pill>
                <Pill>{i.activeAtOnset ? "Active at onset" : "Not active at onset"}</Pill>
                {i.relevant && <Pill tone="high">Relevant to this reaction</Pill>}
              </View>
              <T><T style={s.bold}>Mechanism: </T>{pdfSafe(i.mechanism)}</T>
              <T><T style={s.bold}>Consequence: </T>{pdfSafe(i.consequence)}</T>
              {i.evidence.map((e) => <T key={e} style={s.quote}>{e}</T>)}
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
            <View key={c.medicine} style={{ marginBottom: 8 }}>
              <T style={{ ...s.cardHead, ...s.bold, color: NAVY }}>{`${c.medicine} – Naranjo ${c.naranjo.total} (${c.naranjo.category}) · WHO-UMC ${c.whoConfirmed ? `${c.whoConfirmed} (confirmed by pharmacist)` : `${c.whoSuggested} (suggested, not confirmed)`}`}</T>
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
            <View style={{ ...s.box, borderColor: TONES.low.fg, backgroundColor: TONES.low.bg }} wrap={false}>
              <T style={{ ...s.bold, color: TONES.low.fg, marginBottom: 3 }}>Pharmacist final assessment</T>
              <T>{r.final.assessment}</T>
              <T style={{ ...s.muted, marginTop: 4 }}>{`Attested by ${r.final.by} on ${r.final.attestedAt}: I have reviewed this investigation and the final assessment is my own professional judgement.`}</T>
            </View>
          ) : (
            <View style={{ ...s.box, borderColor: "#F2C94C", backgroundColor: TONES.moderate.bg }} wrap={false}>
              <T style={{ ...s.bold, color: TONES.moderate.fg }}>Not yet finalised – no pharmacist final assessment has been recorded. This draft must not be used for clinical decisions.</T>
            </View>
          )}
          <T style={s.h3}>Sources</T>
          {r.sources.length === 0 ? <T style={s.muted}>No knowledge-base sources were used.</T> : r.sources.map((src) => (
            <Text key={src.url} style={{ marginBottom: 1.5 }}><Link src={src.url} style={s.link}>{pdfSafe(src.title)}</Link>{pdfSafe(` – effective ${src.effective}`)}</Text>
          ))}
          <T style={s.h3}>Disclaimer</T>
          <T>{r.meta.disclaimer}</T>
        </Section>
      </Page>
    </Document>
  );
}
