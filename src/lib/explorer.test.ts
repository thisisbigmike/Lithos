import { describe, expect, it } from "vitest";
import { readSettings } from "./account/model";
import { explorerUrl, rewriteExplorerUrl, solscanUrl } from "./explorer";
import { checkSlippage } from "./swap";

const ADDR = "So11111111111111111111111111111111111111112";

describe("explorer links", () => {
  it("builds each explorer's address and transaction links", () => {
    expect(explorerUrl("solscan", "token", ADDR)).toBe(`https://solscan.io/token/${ADDR}`);
    expect(explorerUrl("solana", "token", ADDR)).toBe(`https://explorer.solana.com/address/${ADDR}`);
    expect(explorerUrl("solanafm", "tx", ADDR, true)).toBe(`https://solana.fm/tx/${ADDR}?cluster=devnet-solana`);
  });

  it("rewrites stored Solscan links and leaves others alone", () => {
    expect(rewriteExplorerUrl(solscanUrl("account", ADDR), "solana")).toBe(`https://explorer.solana.com/address/${ADDR}`);
    expect(rewriteExplorerUrl(`https://solscan.io/tx/${ADDR}?cluster=devnet`, "solana")).toBe(`https://explorer.solana.com/tx/${ADDR}?cluster=devnet`);
    expect(rewriteExplorerUrl("https://dexscreener.com/solana/x", "solanafm")).toBe("https://dexscreener.com/solana/x");
  });
});

describe("account settings", () => {
  it("fills defaults for settings saved before they existed", () => {
    expect(readSettings({ defaultBuySol: 0.5 })).toEqual({ defaultBuySol: 0.5, slippageBps: null, priority: "fast", explorer: "solscan" });
  });

  it("drops invalid stored values", () => {
    expect(readSettings({ slippageBps: 9999, priority: "warp", explorer: "etherscan" })).toMatchObject({ slippageBps: null, priority: "fast", explorer: "solscan" });
  });

  it("limits slippage to 0.1%–50% in whole basis points", () => {
    expect(checkSlippage(50)).toBeNull();
    expect(checkSlippage(5)).not.toBeNull();
    expect(checkSlippage(12.5)).not.toBeNull();
  });
});
