import { describe, expect, it } from "vitest";
import { extractMentions } from "./openfda";

describe("openFDA label mentions", () => {
  const label = {
    boxed_warning: ["WARNING: SUICIDAL THOUGHTS. Antidepressants increased the risk of suicidal thoughts."],
    adverse_reactions: ["Common adverse reactions include nausea and diarrhea. Rhabdomyolysis has been reported rarely. Ten patients discontinued."],
  };

  it("quotes whole sentences that mention a reaction term", () => {
    expect(extractMentions(label, ["myopathy", "rhabdomyolysis"])).toEqual([
      { section: "adverse_reactions", quote: "Rhabdomyolysis has been reported rarely." },
    ]);
  });

  it("ignores short synonyms that give false matches", () => {
    expect(extractMentions(label, ["ten", "sjs"])).toEqual([]);
  });

  it("matches whole words only", () => {
    expect(extractMentions({ adverse_reactions: ["Myopathy-like weakness. Cardiomyopathy was seen."] }, ["myopathy"])).toEqual([
      { section: "adverse_reactions", quote: "Myopathy-like weakness." },
    ]);
  });

  it("returns nothing when no term appears", () => {
    expect(extractMentions(label, ["hepatotoxicity"])).toEqual([]);
  });
});
