import { DEFAULT_EXPLORER, isExplorer, type Explorer } from "../explorer";
import { checkSlippage, DEFAULT_PRIORITY, isPriority, type Priority } from "../swap";

// A Lithos account. The wallet is the primary way to sign in; Google and email
// will attach to the same account as extra identities, so an account is an id
// plus a list of identities rather than a wallet address.

export type IdentityKind = "wallet" | "google" | "email";
export type Identity = { kind: IdentityKind; value: string };

export type AccountSettings = {
  // The amount the buy panel starts on, in SOL; null uses the panel's last amount.
  defaultBuySol: number | null;
  // Buy slippage in basis points; null lets Jupiter pick it per token.
  slippageBps: number | null;
  priority: Priority;
  // Where address and transaction links open.
  explorer: Explorer;
};

export type Account = {
  id: string;
  identities: Identity[];
  settings: AccountSettings;
  createdAt: string;
};

export type WatchItem = { mint: string; symbol: string | null; name: string | null; addedAt: string };
export type Follow = { wallet: string; label: string | null; addedAt: string };
export type BuyRecord = { signature: string; mint: string; symbol: string | null; sol: number; outAmount: number; at: string };

export const EMPTY_SETTINGS: AccountSettings = { defaultBuySol: null, slippageBps: null, priority: DEFAULT_PRIORITY, explorer: DEFAULT_EXPLORER };

// Stored settings with defaults for anything missing or invalid. Accounts made
// before a setting existed have only the older keys.
export function readSettings(stored: unknown): AccountSettings {
  const s = (stored ?? {}) as Partial<Record<keyof AccountSettings, unknown>>;
  return {
    defaultBuySol: typeof s.defaultBuySol === "number" ? s.defaultBuySol : null,
    slippageBps: typeof s.slippageBps === "number" && checkSlippage(s.slippageBps) === null ? s.slippageBps : null,
    priority: isPriority(s.priority) ? s.priority : DEFAULT_PRIORITY,
    explorer: isExplorer(s.explorer) ? s.explorer : DEFAULT_EXPLORER,
  };
}

// Lists stay small enough to load in one request.
export const WATCH_LIMIT = 100;
export const FOLLOW_LIMIT = 100;
export const LABEL_MAX = 40;

export function newAccountId(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `acc_${[...bytes].map((b) => alphabet[b % alphabet.length]).join("")}`;
}

// Keeps a label short and single-line; empty becomes null.
export function cleanLabel(label: unknown): string | null {
  if (typeof label !== "string") return null;
  const t = label.replace(/\s+/g, " ").trim().slice(0, LABEL_MAX);
  return t || null;
}
