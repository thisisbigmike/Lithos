import "server-only";
import { jupiterConfig } from "./config";
import { getMintAccount } from "./helius";
import { AUTO_QUOTE_SLIPPAGE_BPS, fromUnits, ISSUER_CONTROLLED, PRIORITY, SOL_MINT, solToLamports, type BuyOptions, type SwapQuote } from "./swap";

// Jupiter quote and swap-building calls for Checked Buy. The server only builds
// the transaction; the buyer's wallet signs and sends it, so no funds pass here.

type JupiterQuote = {
  outAmount: string;
  otherAmountThreshold: string;
  priceImpactPct: string;
  platformFee?: { feeBps: number } | null;
  routePlan: { swapInfo: { label?: string } }[];
  swapUsdValue?: string;
};

async function jup(path: string, init?: RequestInit): Promise<unknown> {
  const { base, apiKey } = jupiterConfig();
  const call = () =>
    fetch(base + path, {
      ...init,
      headers: { accept: "application/json", "content-type": "application/json", ...(apiKey ? { "x-api-key": apiKey } : {}), ...init?.headers },
    });
  let res = await call();
  // The free lite API rate-limits bursts: one short retry covers most of them.
  if (res.status === 429 || res.status >= 500) {
    await new Promise((r) => setTimeout(r, 1000));
    res = await call();
  }
  const body = (await res.json().catch(() => null)) as { error?: string; errorCode?: string } | null;
  if (!res.ok) {
    if (/no route|could not find any route|TOKEN_NOT_TRADABLE/i.test(`${body?.error} ${body?.errorCode}`)) throw new SwapError("Jupiter can’t find a market to buy this token right now.", 422);
    throw new SwapError(`Jupiter returned ${res.status}`, 502);
  }
  return body;
}

export class SwapError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// Mint decimals rarely change; keep them for the life of the server.
const decimalsCache = new Map<string, number>();
async function decimalsOf(mint: string): Promise<number> {
  const hit = decimalsCache.get(mint);
  if (hit !== undefined) return hit;
  const { decimals } = await getMintAccount(mint);
  decimalsCache.set(mint, decimals);
  return decimals;
}

async function rawQuote(mint: string, sol: number, slippageBps: number | null): Promise<JupiterQuote> {
  const { feeBps } = jupiterConfig();
  const slippage = String(slippageBps ?? AUTO_QUOTE_SLIPPAGE_BPS);
  const q = new URLSearchParams({ inputMint: SOL_MINT, outputMint: mint, amount: solToLamports(sol).toString(), slippageBps: slippage, swapMode: "ExactIn" });
  if (feeBps > 0) q.set("platformFeeBps", String(feeBps));
  return (await jup(`/quote?${q}`)) as JupiterQuote;
}

function summarize(quote: JupiterQuote, sol: number, decimals: number): SwapQuote {
  return {
    inSol: sol,
    outAmount: fromUnits(quote.outAmount, decimals),
    minOut: fromUnits(quote.otherAmountThreshold, decimals),
    priceImpactPct: Number(quote.priceImpactPct) * 100,
    feeBps: quote.platformFee?.feeBps ?? 0,
    route: [...new Set(quote.routePlan.map((r) => r.swapInfo.label).filter((l): l is string => !!l))],
    usdValue: quote.swapUsdValue ? Number(quote.swapUsdValue) : null,
  };
}

export async function quoteBuy(mint: string, sol: number, slippageBps: number | null): Promise<SwapQuote> {
  const [quote, decimals] = await Promise.all([rawQuote(mint, sol, slippageBps), decimalsOf(mint)]);
  return summarize(quote, sol, decimals);
}

// A fresh quote turned into an unsigned transaction for `user` to sign.
export async function buildBuy(mint: string, sol: number, user: string, options: BuyOptions): Promise<{ transaction: string; quote: SwapQuote; simulationError: string | null }> {
  const { feeAccount, feeBps } = jupiterConfig();
  // The same hard stop the buy panel shows, enforced here too: a token whose
  // holders can be frozen may never be sellable.
  const account = await getMintAccount(mint);
  if (account.freezeAuthority && !ISSUER_CONTROLLED.has(mint)) throw new SwapError("Buying is blocked: this token’s freeze authority is on, so holders could be stopped from selling.", 409);
  decimalsCache.set(mint, account.decimals);
  const quote = await rawQuote(mint, sol, options.slippageBps);
  const priority = PRIORITY[options.priority];
  const decimals = account.decimals;
  const built = (await jup("/swap", {
    method: "POST",
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey: user,
      dynamicComputeUnitLimit: true,
      // Auto slippage lets Jupiter pick it from the token's volatility; a set
      // slippage uses the quote's slippageBps as is.
      dynamicSlippage: options.slippageBps === null,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: priority.maxLamports, priorityLevel: priority.jupiterLevel } },
      ...(feeBps > 0 ? { feeAccount } : {}),
    }),
  })) as { swapTransaction: string; simulationError?: { error?: string } | null };
  return { transaction: built.swapTransaction, quote: summarize(quote, sol, decimals), simulationError: built.simulationError?.error ?? null };
}
