import "server-only";
import { FileAccountStore } from "./file-store";
import type { Account, AccountSettings, BuyRecord, Follow, Identity, WatchItem } from "./model";
import { PgAccountStore } from "./pg-store";

export interface AccountStore {
  // The account an identity signs in to, created on first sign-in.
  forIdentity(identity: Identity): Promise<Account>;
  updateSettings(accountId: string, settings: AccountSettings): Promise<Account>;

  listWatch(accountId: string): Promise<WatchItem[]>;
  // Adding a token already on the list keeps the original.
  addWatch(accountId: string, item: WatchItem): Promise<void>;
  removeWatch(accountId: string, mint: string): Promise<void>;

  listFollows(accountId: string): Promise<Follow[]>;
  // Following again updates the label.
  addFollow(accountId: string, follow: Follow): Promise<void>;
  removeFollow(accountId: string, wallet: string): Promise<void>;

  listBuys(accountId: string): Promise<BuyRecord[]>;
  // One record per transaction: recording the same signature again does nothing.
  addBuy(accountId: string, buy: BuyRecord): Promise<void>;
}

let store: AccountStore | null = null;

// Postgres when DATABASE_URL is set; otherwise a JSON file for local development.
export function accountStore(): AccountStore {
  if (store) return store;
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    store = new PgAccountStore(url);
  } else {
    if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not set");
    store = new FileAccountStore();
  }
  return store;
}
