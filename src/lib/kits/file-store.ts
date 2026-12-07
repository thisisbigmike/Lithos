import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Endorsement, HolderSnapshot, Kit } from "./model";
import type { KitStore } from "./store";

const DIR = path.join(process.cwd(), ".data");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2));
  await rename(tmp, file);
}

// Development-only store: JSON files under .data/ (git-ignored). Kits and
// endorsements each live in one file; snapshots get a file per kit.
// Writes are serialized so concurrent requests can't lose an update.
export class FileKitStore implements KitStore {
  private kitsFile = path.join(DIR, "kits.json");
  private endorsementsFile = path.join(DIR, "endorsements.json");
  private queue: Promise<unknown> = Promise.resolve();

  private readAll(): Promise<Kit[]> {
    return readJson<Kit[]>(this.kitsFile, []);
  }

  private exclusive<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => undefined);
    return run;
  }

  async get(id: string) {
    return (await this.readAll()).find((k) => k.id === id) ?? null;
  }

  async findByLead(lead: string, mint: string) {
    return (await this.readAll()).find((k) => k.lead === lead && k.mint === mint) ?? null;
  }

  async listByLead(lead: string) {
    return (await this.readAll()).filter((k) => k.lead === lead).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async listRecordedByMint(mint: string) {
    return (await this.readAll()).filter((k) => k.mint === mint && k.status === "recorded");
  }

  create(kit: Kit) {
    return this.exclusive(async () => {
      const kits = await this.readAll();
      const existing = kits.find((k) => k.lead === kit.lead && k.mint === kit.mint);
      if (existing) return existing;
      kits.push(kit);
      await writeJson(this.kitsFile, kits);
      return kit;
    });
  }

  update(id: string, patch: Partial<Kit>) {
    return this.exclusive(async () => {
      const kits = await this.readAll();
      const i = kits.findIndex((k) => k.id === id);
      if (i < 0) throw new Error(`Kit ${id} not found`);
      kits[i] = { ...kits[i], ...patch, updatedAt: new Date().toISOString() };
      await writeJson(this.kitsFile, kits);
      return kits[i];
    });
  }

  private snapshotFile(kitId: string) {
    return path.join(DIR, "snapshots", `${kitId.replace(/[^A-Za-z0-9_]/g, "")}.json`);
  }

  saveSnapshot(snapshot: HolderSnapshot) {
    return this.exclusive(() => writeJson(this.snapshotFile(snapshot.kitId), snapshot));
  }

  getSnapshot(kitId: string) {
    return readJson<HolderSnapshot | null>(this.snapshotFile(kitId), null);
  }

  // Each snapshot is one file, so this reads it whole; callers ignore the CSV.
  getSnapshotInfo(kitId: string) {
    return this.getSnapshot(kitId);
  }

  addEndorsement(e: Endorsement) {
    return this.exclusive(async () => {
      const all = await readJson<Endorsement[]>(this.endorsementsFile, []);
      const existing = all.find((x) => x.kitId === e.kitId && x.wallet === e.wallet);
      if (existing) return existing;
      all.push(e);
      await writeJson(this.endorsementsFile, all);
      return e;
    });
  }

  async getEndorsement(kitId: string, wallet: string) {
    const all = await readJson<Endorsement[]>(this.endorsementsFile, []);
    return all.find((x) => x.kitId === kitId && x.wallet === wallet) ?? null;
  }

  async endorsementTotals(kitId: string) {
    const mine = (await readJson<Endorsement[]>(this.endorsementsFile, [])).filter((x) => x.kitId === kitId);
    return { signers: mine.length, amountRaw: mine.reduce((s, x) => s + BigInt(x.amountRaw), 0n).toString() };
  }
}
