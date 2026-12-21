// Live label-mention lookup from openFDA (api.fda.gov/drug/label) for medicines that are NOT in the knowledge base.
// It only reports that the current US label text mentions the reaction, quoting the sentence verbatim.
// It never supplies interactions, latencies or scores, and its results are not used by the clinical engine.

const SECTIONS = ["boxed_warning", "warnings_and_cautions", "warnings", "adverse_reactions"] as const;
type Section = (typeof SECTIONS)[number];

export type LabelMention = {
  source: { title: string; url: string; setId: string; effectiveTime: string };
  quotes: { section: Section; quote: string }[];
};
export type LabelLookup = { status: "found"; mention: LabelMention } | { status: "no-mention" | "no-label" | "unavailable" };

const MAX_QUOTES = 3;
const MAX_QUOTE_CHARS = 320;
// Short synonyms (e.g. "ten", "aki", "sjs") give false matches in free label text; require at least 5 characters.
const MIN_TERM_CHARS = 5;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Pure: sentences from the given label sections that mention any of the terms (case-insensitive, whole words). */
export function extractMentions(label: Partial<Record<Section, string[]>>, terms: string[]): LabelMention["quotes"] {
  const usable = [...new Set(terms.map((t) => t.trim().toLowerCase()))].filter((t) => t.length >= MIN_TERM_CHARS);
  if (!usable.length) return [];
  const re = new RegExp(`\\b(${usable.map(escape).join("|")})\\b`, "i");
  const out: LabelMention["quotes"] = [];
  const seen = new Set<string>();
  for (const section of SECTIONS) {
    for (const block of label[section] ?? []) {
      for (const raw of block.replace(/\s+/g, " ").split(/(?<=[.;])\s+(?=[A-Z0-9(])/)) {
        const sentence = raw.trim();
        if (!re.test(sentence) || seen.has(sentence)) continue;
        seen.add(sentence);
        out.push({ section, quote: sentence.length > MAX_QUOTE_CHARS ? `${sentence.slice(0, MAX_QUOTE_CHARS)}…` : sentence });
        if (out.length >= MAX_QUOTES) return out;
      }
    }
  }
  return out;
}

type OpenFdaLabel = Partial<Record<Section, string[]>> & {
  set_id?: string;
  effective_time?: string;
  openfda?: { brand_name?: string[]; manufacturer_name?: string[] };
};

// shortcut: per-process cache; use a shared cache (or Next "use cache") if this runs on several instances.
const cache = new Map<string, { at: number; label: OpenFdaLabel | null }>();
const TTL_MS = 24 * 60 * 60 * 1000;

async function fetchLabel(genericName: string): Promise<OpenFdaLabel | null | "unavailable"> {
  const key = genericName.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.label;
  const url = new URL("https://api.fda.gov/drug/label.json");
  url.searchParams.set("search", `openfda.generic_name:"${key.replace(/"/g, "")}"`);
  url.searchParams.set("sort", "effective_time:desc");
  url.searchParams.set("limit", "1");
  if (process.env.OPENFDA_API_KEY) url.searchParams.set("api_key", process.env.OPENFDA_API_KEY);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8_000), cache: "no-store" });
    if (res.status === 404) {
      cache.set(key, { at: Date.now(), label: null });
      return null;
    }
    if (!res.ok) return "unavailable";
    const label = ((await res.json()) as { results?: OpenFdaLabel[] }).results?.[0] ?? null;
    cache.set(key, { at: Date.now(), label });
    return label;
  } catch {
    return "unavailable";
  }
}

/** Look up the current FDA label for a generic name and quote sentences that mention the reaction. */
export async function lookupLabelMentions(genericName: string, terms: string[]): Promise<LabelLookup> {
  const label = await fetchLabel(genericName);
  if (label === "unavailable") return { status: "unavailable" };
  if (!label?.set_id) return { status: "no-label" };
  const quotes = extractMentions(label, terms);
  if (!quotes.length) return { status: "no-mention" };
  const brand = label.openfda?.brand_name?.[0] ?? genericName;
  const maker = label.openfda?.manufacturer_name?.[0];
  return {
    status: "found",
    mention: {
      source: {
        title: maker ? `${brand} (${maker})` : brand,
        url: `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${label.set_id}`,
        setId: label.set_id,
        effectiveTime: label.effective_time ?? "unknown",
      },
      quotes,
    },
  };
}
