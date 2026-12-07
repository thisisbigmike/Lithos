// Product name and one-line pitch, in one place so a rename touches one file.
// Lithos: Greek for "stone", as in the touchstone used to test whether gold is real.
export const BRAND = {
  name: "Lithos",
  tagline: "Solana token reports that check every number against a second source.",
  // The takeover tools inside the product.
  kitName: "Takeover kit",
} as const;

// The real token the "Sample report" links open: Claudia (CLAUDIA), picked from
// DEX Screener's Solana trending list on 7 Dec 2026 because it shows every part of
// the report with live data: all cross-checks filled in, a complete holder count
// and a developer with a sales history.
export const SAMPLE_MINT = "2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM";
export const SAMPLE_HREF = `/report/${SAMPLE_MINT}`;
