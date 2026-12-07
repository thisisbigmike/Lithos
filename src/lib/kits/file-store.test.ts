import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SAMPLE_REPORT } from "../sample-report";
import type { FileKitStore } from "./file-store";
import { EMPTY_LINKS, EMPTY_PACK, type Kit } from "./model";

const LEAD = "6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd";
const OTHER = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";

function kit(id: string, lead: string, mint: string, updatedAt: string): Kit {
  return {
    id,
    mint,
    lead,
    status: "draft",
    links: EMPTY_LINKS,
    description: "",
    context: "",
    report: SAMPLE_REPORT,
    pack: EMPTY_PACK,
    packSha256: null,
    memo: null,
    anchorSignature: null,
    anchorChain: null,
    recordedAt: null,
    createdAt: updatedAt,
    updatedAt,
  };
}

// The store writes under <cwd>/.data, so point cwd at a throwaway folder before loading it.
let dir: string;
let store: FileKitStore;

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "ck-file-store-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  store = new (await import("./file-store")).FileKitStore();
});

afterAll(async () => {
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe("FileKitStore", () => {
  it("lists only the lead's kits, most recently updated first", async () => {
    await store.create(kit("ck_OLD", LEAD, "So11111111111111111111111111111111111111112", "2026-12-01T00:00:00.000Z"));
    await store.create(kit("ck_NEW", LEAD, SAMPLE_REPORT.mint, "2026-12-03T00:00:00.000Z"));
    await store.create(kit("ck_THEIRS", OTHER, SAMPLE_REPORT.mint, "2026-12-04T00:00:00.000Z"));
    expect((await store.listByLead(LEAD)).map((k) => k.id)).toEqual(["ck_NEW", "ck_OLD"]);
    expect(await store.listByLead("nobody")).toEqual([]);
  });

  it("returns snapshot info, or null when a kit has no snapshot", async () => {
    await store.saveSnapshot({ kitId: "ck_NEW", sha256: "ab".repeat(32), takenAt: "2026-12-03T00:00:00.000Z", holderCount: 2, truncated: false, decimals: 6, supplyRaw: "1000", csv: "owner,amount_raw,amount\n" });
    expect(await store.getSnapshotInfo("ck_NEW")).toMatchObject({ kitId: "ck_NEW", supplyRaw: "1000", holderCount: 2 });
    expect(await store.getSnapshotInfo("ck_OLD")).toBeNull();
  });
});
