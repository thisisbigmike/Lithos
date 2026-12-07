import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { endorsements, kits, snapshots } from "@/db/schema";
import { EMPTY_PACK, type Endorsement, type HolderSnapshot, type Kit } from "./model";
import type { KitStore } from "./store";

type Row = typeof kits.$inferSelect;

function toKit(r: Row): Kit {
  return {
    id: r.id,
    mint: r.mint,
    lead: r.leadWallet,
    status: r.status,
    links: r.officialLinks,
    description: r.description,
    context: r.context,
    report: r.report,
    pack: r.pack ?? EMPTY_PACK,
    packSha256: r.packSha256,
    memo: r.memo,
    anchorSignature: r.anchorSignature,
    anchorChain: r.anchorChain,
    recordedAt: r.recordedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class PgKitStore implements KitStore {
  private db;

  constructor(url: string) {
    this.db = drizzle(url);
  }

  async get(id: string) {
    const [row] = await this.db.select().from(kits).where(eq(kits.id, id)).limit(1);
    return row ? toKit(row) : null;
  }

  async findByLead(lead: string, mint: string) {
    const [row] = await this.db.select().from(kits).where(and(eq(kits.leadWallet, lead), eq(kits.mint, mint))).limit(1);
    return row ? toKit(row) : null;
  }

  async listByLead(lead: string) {
    const rows = await this.db.select().from(kits).where(eq(kits.leadWallet, lead)).orderBy(desc(kits.updatedAt));
    return rows.map(toKit);
  }

  async listRecordedByMint(mint: string) {
    const rows = await this.db.select().from(kits).where(and(eq(kits.mint, mint), eq(kits.status, "recorded")));
    return rows.map(toKit);
  }

  async create(kit: Kit) {
    // One kit per lead and token: if it already exists, return that one.
    const [row] = await this.db
      .insert(kits)
      .values({
        id: kit.id,
        mint: kit.mint,
        leadWallet: kit.lead,
        status: kit.status,
        officialLinks: kit.links,
        description: kit.description,
        context: kit.context,
        report: kit.report,
        pack: kit.pack,
      })
      .onConflictDoNothing({ target: [kits.leadWallet, kits.mint] })
      .returning();
    return row ? toKit(row) : (await this.findByLead(kit.lead, kit.mint))!;
  }

  async update(id: string, patch: Partial<Kit>) {
    const [row] = await this.db
      .update(kits)
      .set({
        ...(patch.status !== undefined && { status: patch.status }),
        ...(patch.links !== undefined && { officialLinks: patch.links }),
        ...(patch.description !== undefined && { description: patch.description }),
        ...(patch.context !== undefined && { context: patch.context }),
        ...(patch.report !== undefined && { report: patch.report }),
        ...(patch.pack !== undefined && { pack: patch.pack }),
        ...(patch.packSha256 !== undefined && { packSha256: patch.packSha256 }),
        ...(patch.memo !== undefined && { memo: patch.memo }),
        ...(patch.anchorSignature !== undefined && { anchorSignature: patch.anchorSignature }),
        ...(patch.anchorChain !== undefined && { anchorChain: patch.anchorChain }),
        ...(patch.recordedAt !== undefined && { recordedAt: patch.recordedAt ? new Date(patch.recordedAt) : null }),
        updatedAt: new Date(),
      })
      .where(eq(kits.id, id))
      .returning();
    if (!row) throw new Error(`Kit ${id} not found`);
    return toKit(row);
  }

  async saveSnapshot(s: HolderSnapshot) {
    const values = {
      kitId: s.kitId,
      sha256: s.sha256,
      holderCount: s.holderCount,
      truncated: s.truncated,
      decimals: s.decimals,
      supplyRaw: s.supplyRaw,
      takenAt: new Date(s.takenAt),
      csv: s.csv,
    };
    await this.db.insert(snapshots).values(values).onConflictDoUpdate({ target: snapshots.kitId, set: values });
  }

  async getSnapshot(kitId: string) {
    const [r] = await this.db.select().from(snapshots).where(eq(snapshots.kitId, kitId)).limit(1);
    return r ? { ...r, takenAt: r.takenAt.toISOString() } : null;
  }

  // Leaves out the CSV, which can run to megabytes for widely held tokens.
  async getSnapshotInfo(kitId: string) {
    const [r] = await this.db
      .select({
        kitId: snapshots.kitId,
        sha256: snapshots.sha256,
        holderCount: snapshots.holderCount,
        truncated: snapshots.truncated,
        decimals: snapshots.decimals,
        supplyRaw: snapshots.supplyRaw,
        takenAt: snapshots.takenAt,
      })
      .from(snapshots)
      .where(eq(snapshots.kitId, kitId))
      .limit(1);
    return r ? { ...r, takenAt: r.takenAt.toISOString() } : null;
  }

  async addEndorsement(e: Endorsement) {
    const [row] = await this.db
      .insert(endorsements)
      .values({ ...e, createdAt: new Date(e.createdAt) })
      .onConflictDoNothing({ target: [endorsements.kitId, endorsements.wallet] })
      .returning();
    if (row) return { ...row, createdAt: row.createdAt.toISOString() };
    return (await this.getEndorsement(e.kitId, e.wallet))!;
  }

  async getEndorsement(kitId: string, wallet: string) {
    const [r] = await this.db
      .select()
      .from(endorsements)
      .where(and(eq(endorsements.kitId, kitId), eq(endorsements.wallet, wallet)))
      .limit(1);
    return r ? { ...r, createdAt: r.createdAt.toISOString() } : null;
  }

  async endorsementTotals(kitId: string) {
    const [r] = await this.db
      .select({ signers: sql<number>`count(*)::int`, amountRaw: sql<string>`coalesce(sum(${endorsements.amountRaw}), 0)::text` })
      .from(endorsements)
      .where(eq(endorsements.kitId, kitId));
    return { signers: r?.signers ?? 0, amountRaw: r?.amountRaw ?? "0" };
  }
}
