export type ExplorerKind = "account" | "tx" | "token";

export function solscanUrl(kind: ExplorerKind, id: string): string {
  return `https://solscan.io/${kind}/${id}`;
}
