import "server-only";
import { FileKitStore } from "./file-store";
import type { Endorsement, HolderSnapshot, Kit } from "./model";
import { PgKitStore } from "./pg-store";

export interface KitStore {
  get(id: string): Promise<Kit | null>;
  findByLead(lead: string, mint: string): Promise<Kit | null>;
  listByLead(lead: string): Promise<Kit[]>;
  listRecordedByMint(mint: string): Promise<Kit[]>;
  create(kit: Kit): Promise<Kit>;
  update(id: string, patch: Partial<Omit<Kit, "id" | "mint" | "lead" | "createdAt">>): Promise<Kit>;

  // One holder snapshot per kit; saving again replaces it.
  saveSnapshot(snapshot: HolderSnapshot): Promise<void>;
  getSnapshot(kitId: string): Promise<HolderSnapshot | null>;
  // The snapshot without its holder list, for callers that only need the totals.
  getSnapshotInfo(kitId: string): Promise<Omit<HolderSnapshot, "csv"> | null>;

  // One endorsement per wallet per kit; adding again returns the existing one.
  addEndorsement(e: Endorsement): Promise<Endorsement>;
  getEndorsement(kitId: string, wallet: string): Promise<Endorsement | null>;
  endorsementTotals(kitId: string): Promise<{ signers: number; amountRaw: string }>;
}

let store: KitStore | null = null;

// Postgres when DATABASE_URL is set; otherwise JSON files for local development.
export function kitStore(): KitStore {
  if (store) return store;
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    store = new PgKitStore(url);
  } else {
    if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not set");
    store = new FileKitStore();
  }
  return store;
}
