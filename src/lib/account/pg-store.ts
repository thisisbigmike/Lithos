import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { accounts, buys, follows, identities, watchlist } from "@/db/schema";
import { EMPTY_SETTINGS, newAccountId, readSettings, type Account, type AccountSettings, type BuyRecord, type Follow, type Identity, type WatchItem } from "./model";
import type { AccountStore } from "./store";

export class PgAccountStore implements AccountStore {
  private db;

  constructor(url: string) {
    this.db = drizzle(url);
  }

  private async load(id: string): Promise<Account> {
    const [row] = await this.db.select().from(accounts).where(eq(accounts.id, id)).limit(1);
    if (!row) throw new Error("Account not found");
    const ids = await this.db.select().from(identities).where(eq(identities.accountId, id));
    return { id: row.id, settings: readSettings(row.settings), createdAt: row.createdAt.toISOString(), identities: ids.map((i) => ({ kind: i.kind, value: i.value })) };
  }

  async forIdentity(identity: Identity) {
    const find = async () => {
      const [hit] = await this.db
        .select({ accountId: identities.accountId })
        .from(identities)
        .where(and(eq(identities.kind, identity.kind), eq(identities.value, identity.value)))
        .limit(1);
      return hit?.accountId ?? null;
    };
    const existing = await find();
    if (existing) return this.load(existing);
    const id = newAccountId();
    await this.db.insert(accounts).values({ id, settings: EMPTY_SETTINGS });
    // Two first sign-ins at once: the identity's primary key lets only one win,
    // and the loser's empty account is removed.
    const inserted = await this.db.insert(identities).values({ accountId: id, ...identity }).onConflictDoNothing().returning();
    if (inserted.length === 0) {
      await this.db.delete(accounts).where(eq(accounts.id, id));
      return this.load((await find())!);
    }
    return this.load(id);
  }

  async updateSettings(accountId: string, settings: AccountSettings) {
    await this.db.update(accounts).set({ settings }).where(eq(accounts.id, accountId));
    return this.load(accountId);
  }

  async listWatch(accountId: string) {
    const rows = await this.db.select().from(watchlist).where(eq(watchlist.accountId, accountId)).orderBy(desc(watchlist.addedAt));
    return rows.map((r) => ({ mint: r.mint, symbol: r.symbol, name: r.name, addedAt: r.addedAt.toISOString() }));
  }

  async addWatch(accountId: string, item: WatchItem) {
    await this.db
      .insert(watchlist)
      .values({ accountId, mint: item.mint, symbol: item.symbol, name: item.name, addedAt: new Date(item.addedAt) })
      .onConflictDoNothing();
  }

  async removeWatch(accountId: string, mint: string) {
    await this.db.delete(watchlist).where(and(eq(watchlist.accountId, accountId), eq(watchlist.mint, mint)));
  }

  async listFollows(accountId: string) {
    const rows = await this.db.select().from(follows).where(eq(follows.accountId, accountId)).orderBy(desc(follows.addedAt));
    return rows.map((r) => ({ wallet: r.wallet, label: r.label, addedAt: r.addedAt.toISOString() }));
  }

  async addFollow(accountId: string, follow: Follow) {
    await this.db
      .insert(follows)
      .values({ accountId, wallet: follow.wallet, label: follow.label, addedAt: new Date(follow.addedAt) })
      .onConflictDoUpdate({ target: [follows.accountId, follows.wallet], set: { label: follow.label } });
  }

  async removeFollow(accountId: string, wallet: string) {
    await this.db.delete(follows).where(and(eq(follows.accountId, accountId), eq(follows.wallet, wallet)));
  }

  async listBuys(accountId: string) {
    const rows = await this.db.select().from(buys).where(eq(buys.accountId, accountId)).orderBy(desc(buys.at));
    return rows.map((r) => ({ signature: r.signature, mint: r.mint, symbol: r.symbol, sol: Number(r.sol), outAmount: Number(r.outAmount), at: r.at.toISOString() }));
  }

  async addBuy(accountId: string, buy: BuyRecord) {
    await this.db
      .insert(buys)
      .values({ signature: buy.signature, accountId, mint: buy.mint, symbol: buy.symbol, sol: String(buy.sol), outAmount: String(buy.outAmount), at: new Date(buy.at) })
      .onConflictDoNothing();
  }
}
