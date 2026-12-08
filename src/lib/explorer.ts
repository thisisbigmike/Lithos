export type ExplorerKind = "account" | "tx" | "token";

// Block explorers a user can pick in Settings. Reports and PDFs store Solscan
// links; the site rewrites them to the chosen explorer when it shows them.
export const EXPLORERS = { solscan: "Solscan", solana: "Solana Explorer", solanafm: "SolanaFM" } as const;
export type Explorer = keyof typeof EXPLORERS;
export const DEFAULT_EXPLORER: Explorer = "solscan";

export function isExplorer(x: unknown): x is Explorer {
  return typeof x === "string" && Object.hasOwn(EXPLORERS, x);
}

export function explorerUrl(explorer: Explorer, kind: ExplorerKind, id: string, devnet = false): string {
  if (explorer === "solscan") return `https://solscan.io/${kind}/${id}${devnet ? "?cluster=devnet" : ""}`;
  // Solana Explorer and SolanaFM show tokens and wallets on the same address page.
  const path = kind === "tx" ? "tx" : "address";
  if (explorer === "solana") return `https://explorer.solana.com/${path}/${id}${devnet ? "?cluster=devnet" : ""}`;
  return `https://solana.fm/${path}/${id}${devnet ? "?cluster=devnet-solana" : ""}`;
}

export function solscanUrl(kind: ExplorerKind, id: string): string {
  return explorerUrl("solscan", kind, id);
}

// A Solscan link as stored in a report, pointed at another explorer. Any other
// link comes back unchanged.
export function rewriteExplorerUrl(href: string, explorer: Explorer): string {
  if (explorer === "solscan") return href;
  const m = /^https:\/\/solscan\.io\/(account|tx|token)\/([1-9A-HJ-NP-Za-km-z]+)(\?cluster=devnet)?$/.exec(href);
  return m ? explorerUrl(explorer, m[1] as ExplorerKind, m[2], !!m[3]) : href;
}
