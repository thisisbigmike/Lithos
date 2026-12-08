import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { EMPTY_SETTINGS, newAccountId, readSettings, type Account, type AccountSettings, type BuyRecord, type Follow, type Identity, type WatchItem } from "./model";
import type { AccountStore } from "./store";

type Data = {
  accounts: Account[];
  watch: (WatchItem & { accountId: string })[];
  follows: (Follow & { accountId: string })[];
  buys: (BuyRecord & { accountId: string })[];
};

const EMPTY: Data = { accounts: [], watch: [], follows: [], buys: [] };

// Development-only store: one JSON file under .data/ (git-ignored). Writes are
// serialized so concurrent requests can't lose an update.
export class FileAccountStore implements AccountStore {
  constructor(private file = path.join(process.cwd(), ".data", "accounts.json")) {}
  private queue: Promise<unknown> = Promise.resolve();

  private async read(): Promise<Data> {
    try {
      return { ...EMPTY, ...(JSON.parse(await readFile(this.file, "utf8")) as Partial<Data>) };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return structuredClone(EMPTY);
      throw e;
    }
  }

  private async write(data: Data): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 2));
    await rename(tmp, this.file);
  }

  private change<T>(work: (data: Data) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const data = await this.read();
      const result = work(data);
      await this.write(data);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  forIdentity(identity: Identity) {
    return this.change((d) => {
      const found = d.accounts.find((a) => a.identities.some((i) => i.kind === identity.kind && i.value === identity.value));
      if (found) return { ...found, settings: readSettings(found.settings) };
      const account: Account = { id: newAccountId(), identities: [identity], settings: { ...EMPTY_SETTINGS }, createdAt: new Date().toISOString() };
      d.accounts.push(account);
      return account;
    });
  }

  updateSettings(accountId: string, settings: AccountSettings) {
    return this.change((d) => {
      const a = d.accounts.find((x) => x.id === accountId);
      if (!a) throw new Error("Account not found");
      a.settings = settings;
      return a;
    });
  }

  async listWatch(accountId: string) {
    return (await this.read()).watch.filter((w) => w.accountId === accountId).sort((a, b) => b.addedAt.localeCompare(a.addedAt)).map(strip);
  }

  addWatch(accountId: string, item: WatchItem) {
    return this.change((d) => {
      if (!d.watch.some((w) => w.accountId === accountId && w.mint === item.mint)) d.watch.push({ ...item, accountId });
    });
  }

  removeWatch(accountId: string, mint: string) {
    return this.change((d) => {
      d.watch = d.watch.filter((w) => !(w.accountId === accountId && w.mint === mint));
    });
  }

  async listFollows(accountId: string) {
    return (await this.read()).follows.filter((f) => f.accountId === accountId).sort((a, b) => b.addedAt.localeCompare(a.addedAt)).map(strip);
  }

  addFollow(accountId: string, follow: Follow) {
    return this.change((d) => {
      const existing = d.follows.find((f) => f.accountId === accountId && f.wallet === follow.wallet);
      if (existing) existing.label = follow.label;
      else d.follows.push({ ...follow, accountId });
    });
  }

  removeFollow(accountId: string, wallet: string) {
    return this.change((d) => {
      d.follows = d.follows.filter((f) => !(f.accountId === accountId && f.wallet === wallet));
    });
  }

  async listBuys(accountId: string) {
    return (await this.read()).buys.filter((b) => b.accountId === accountId).sort((a, b) => b.at.localeCompare(a.at)).map(strip);
  }

  addBuy(accountId: string, buy: BuyRecord) {
    return this.change((d) => {
      if (!d.buys.some((b) => b.signature === buy.signature)) d.buys.push({ ...buy, accountId });
    });
  }
}

function strip<T extends { accountId: string }>(row: T): Omit<T, "accountId"> {
  const copy: Partial<T> = { ...row };
  delete copy.accountId;
  return copy as Omit<T, "accountId">;
}
