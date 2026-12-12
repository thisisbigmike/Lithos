import "server-only";
import { address, createSolanaRpc } from "@solana/kit";
import { heliusApiKey, solanaRpcUrl } from "./config";

// Helius DAS returns raw token amounts as JSON integers, which can exceed
// Number.MAX_SAFE_INTEGER. Parse those fields from source text as bigint.
const BIGINT_FIELDS = new Set(["amount", "supply", "balance"]);

export function parseJsonWithBigInts(text: string): unknown {
  return JSON.parse(text, (key, value, context?: { source?: string }) =>
    BIGINT_FIELDS.has(key) && typeof value === "number" && context?.source
      ? BigInt(context.source)
      : value,
  );
}

async function dasCall<T>(method: string, params: Record<string, unknown>): Promise<T> {
  const key = heliusApiKey();
  if (!key) throw new Error("HELIUS_API_KEY is not set");
  // Big tokens page through many calls back to back; retry dropped connections,
  // rate limits and server errors with a short backoff (0.5s, 1s, 2s).
  let res: Response | null = null;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(key)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: "lithos", method, params }),
      });
      if (res.ok || (res.status !== 429 && res.status < 500) || attempt >= 3) break;
    } catch (e) {
      if (attempt >= 3) throw new Error(`Helius ${method}: ${e instanceof Error ? e.message : String(e)}`);
    }
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
  }
  if (!res?.ok) throw new Error(`Helius ${method} returned ${res?.status}`);
  const body = parseJsonWithBigInts(await res.text()) as { result?: T; error?: { message?: string } };
  if (body.error) throw new Error(`Helius ${method}: ${body.error.message ?? "unknown error"}`);
  return body.result as T;
}

export type AssetInfo = {
  name: string | null;
  symbol: string | null;
  mutable: boolean | null;
  updateAuthorities: string[];
  supply: bigint | null;
  decimals: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
};

type DasAsset = {
  mutable?: boolean;
  authorities?: { address: string; scopes?: string[] }[];
  content?: { metadata?: { name?: string; symbol?: string } };
  token_info?: {
    supply?: bigint;
    decimals?: number;
    mint_authority?: string;
    freeze_authority?: string;
  };
};

export async function getAsset(mint: string): Promise<AssetInfo> {
  const a = await dasCall<DasAsset>("getAsset", { id: mint });
  return {
    name: a.content?.metadata?.name ?? null,
    symbol: a.content?.metadata?.symbol ?? null,
    mutable: a.mutable ?? null,
    // Authorities with "full" or "metadata" scope can rewrite the token's metadata.
    updateAuthorities: (a.authorities ?? [])
      .filter((x) => !x.scopes || x.scopes.some((s) => s === "full" || s === "metadata"))
      .map((x) => x.address),
    supply: typeof a.token_info?.supply === "bigint" ? a.token_info.supply : null,
    decimals: a.token_info?.decimals ?? null,
    mintAuthority: a.token_info?.mint_authority ?? null,
    freezeAuthority: a.token_info?.freeze_authority ?? null,
  };
}

// Where the token's off-chain metadata (name, image, social links) lives, as
// its on-chain metadata points to it.
export async function getMetadataUri(mint: string): Promise<{ jsonUri: string | null; externalUrl: string | null }> {
  const a = await dasCall<{ content?: { json_uri?: string; links?: { external_url?: string } } }>("getAsset", { id: mint });
  return { jsonUri: a.content?.json_uri || null, externalUrl: a.content?.links?.external_url || null };
}

export type MintAccount = { supply: bigint; decimals: number; mintAuthority: string | null; freezeAuthority: string | null };

// Supply and authorities straight from the mint account, over plain RPC, so the
// report can cross-check them even without a Helius key. Works for Token and Token-2022.
export async function getMintAccount(mint: string): Promise<MintAccount> {
  const rpc = createSolanaRpc(solanaRpcUrl());
  const { value } = await rpc.getAccountInfo(address(mint), { encoding: "jsonParsed" }).send();
  const data = value?.data as { parsed?: { type?: string; info?: { supply?: string; decimals?: number; mintAuthority?: string | null; freezeAuthority?: string | null } } } | undefined;
  const info = data?.parsed?.type === "mint" ? data.parsed.info : undefined;
  if (!info?.supply || info.decimals === undefined) throw new Error("Not a token mint account");
  return { supply: BigInt(info.supply), decimals: info.decimals, mintAuthority: info.mintAuthority ?? null, freezeAuthority: info.freezeAuthority ?? null };
}

export type WalletToken = {
  mint: string;
  symbol: string | null;
  name: string | null;
  rawBalance: bigint;
  decimals: number;
  mintAuthority: string | null;
  freezeAuthority: string | null;
};

type DasFungible = {
  id: string;
  interface?: string;
  content?: { metadata?: { name?: string; symbol?: string } };
  token_info?: { balance?: bigint | number; decimals?: number; mint_authority?: string; freeze_authority?: string; symbol?: string };
};

const toWalletToken = (a: DasFungible): WalletToken | null =>
  a.token_info && a.token_info.decimals !== undefined
    ? {
        mint: a.id,
        symbol: a.content?.metadata?.symbol?.trim() || a.token_info.symbol?.trim() || null,
        name: a.content?.metadata?.name?.trim() || null,
        rawBalance: BigInt(a.token_info.balance ?? 0),
        decimals: a.token_info.decimals,
        mintAuthority: a.token_info.mint_authority ?? null,
        freezeAuthority: a.token_info.freeze_authority ?? null,
      }
    : null;

// Every token a wallet holds (non-zero balances), plus its SOL, in one DAS call.
export async function getWalletHoldings(owner: string): Promise<{ lamports: bigint; tokens: WalletToken[] }> {
  const r = await dasCall<{ items?: DasFungible[]; nativeBalance?: { lamports?: number | bigint } }>("getAssetsByOwner", {
    ownerAddress: owner,
    page: 1,
    limit: 1000,
    displayOptions: { showFungible: true, showZeroBalance: false, showNativeBalance: true },
  });
  const tokens = (r.items ?? []).map(toWalletToken).filter((t): t is WalletToken => !!t && t.rawBalance > 0n);
  return { lamports: BigInt(r.nativeBalance?.lamports ?? 0), tokens };
}

// Names, tickers and authorities for up to 1,000 mints in one call.
export async function getTokenBatch(mints: string[]): Promise<Map<string, WalletToken>> {
  if (mints.length === 0) return new Map();
  const items = await dasCall<(DasFungible | null)[]>("getAssetBatch", { ids: mints.slice(0, 1000) });
  return new Map(items.filter((a): a is DasFungible => !!a).map((a) => [a.id, toWalletToken(a) ?? { mint: a.id, symbol: a.content?.metadata?.symbol ?? null, name: a.content?.metadata?.name ?? null, rawBalance: 0n, decimals: 0, mintAuthority: null, freezeAuthority: null }]));
}

export type TokenAccount = { owner: string; amount: bigint };

type TokenAccountsPage = {
  cursor?: string;
  token_accounts?: { owner: string; amount: bigint | number }[];
};

const PAGE_LIMIT = 1000;

// Pages through every token account for a mint. Stops at maxAccounts so a huge
// token cannot exhaust the free Helius credit allowance.
export async function getTokenAccounts(
  mint: string,
  maxAccounts = 20_000,
): Promise<{ accounts: TokenAccount[]; truncated: boolean }> {
  const accounts: TokenAccount[] = [];
  let cursor: string | undefined;
  while (accounts.length < maxAccounts) {
    const page = await dasCall<TokenAccountsPage>("getTokenAccounts", {
      mint,
      limit: PAGE_LIMIT,
      ...(cursor ? { cursor } : {}),
      options: { showZeroBalance: false },
    });
    const rows = page.token_accounts ?? [];
    for (const r of rows) accounts.push({ owner: r.owner, amount: BigInt(r.amount) });
    if (rows.length < PAGE_LIMIT || !page.cursor) return { accounts, truncated: false };
    cursor = page.cursor;
  }
  return { accounts, truncated: true };
}

// Most recent transaction signed by or involving the wallet, including native
// SOL activity that CoinGecko's wallet endpoints do not cover.
export async function getLastActivity(wallet: string): Promise<{ at: Date; signature: string } | null> {
  const rpc = createSolanaRpc(solanaRpcUrl());
  const [latest] = await rpc.getSignaturesForAddress(address(wallet), { limit: 1 }).send();
  if (!latest || latest.blockTime === null) return null;
  return { at: new Date(Number(latest.blockTime) * 1000), signature: latest.signature };
}
