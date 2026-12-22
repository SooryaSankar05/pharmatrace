import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { LabelSection } from "../types";

export type LabelSnapshot = {
  key: string;
  setId: string;
  effectiveTime: string;
  title: string;
  url: string;
  fetchedVia: string;
  fetchedAt: string;
  sections: Partial<Record<LabelSection, string>>;
};

// Server-only: label snapshots are read from disk (written by scripts/fetch-labels.mts).
const dir = path.join(process.cwd(), "src/lib/knowledge/demo/labels");
export const LABELS: Record<string, LabelSnapshot> = Object.fromEntries(
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      const l = JSON.parse(readFileSync(path.join(dir, f), "utf8")) as LabelSnapshot;
      return [l.key, l];
    }),
);
