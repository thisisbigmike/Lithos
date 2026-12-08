import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FileAccountStore } from "./file-store";
import { cleanLabel, EMPTY_SETTINGS, newAccountId } from "./model";

const WALLET = "6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd";
const OTHER = "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin";
const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

let dir: string;
let store: FileAccountStore;

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "lithos-accounts-"));
  store = new FileAccountStore(path.join(dir, "accounts.json"));
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe("account store", () => {
  it("creates one account per wallet and returns it on the next sign-in", async () => {
    const first = await store.forIdentity({ kind: "wallet", value: WALLET });
    const again = await store.forIdentity({ kind: "wallet", value: WALLET });
    const other = await store.forIdentity({ kind: "wallet", value: OTHER });
    expect(first.id).toMatch(/^acc_[2-9A-Z]{12}$/);
    expect(again.id).toBe(first.id);
    expect(other.id).not.toBe(first.id);
    expect(first.identities).toEqual([{ kind: "wallet", value: WALLET }]);
    expect(first.settings).toEqual(EMPTY_SETTINGS);
  });

  it("saves settings", async () => {
    const a = await store.forIdentity({ kind: "wallet", value: WALLET });
    expect((await store.updateSettings(a.id, { ...EMPTY_SETTINGS, defaultBuySol: 0.5 })).settings.defaultBuySol).toBe(0.5);
    expect((await store.forIdentity({ kind: "wallet", value: WALLET })).settings.defaultBuySol).toBe(0.5);
  });

  it("keeps each watched token once, newest first, per account", async () => {
    const a = await store.forIdentity({ kind: "wallet", value: WALLET });
    const b = await store.forIdentity({ kind: "wallet", value: OTHER });
    await store.addWatch(a.id, { mint: MINT, symbol: "Bonk", name: "Bonk", addedAt: "2026-12-07T10:00:00Z" });
    await store.addWatch(a.id, { mint: MINT, symbol: "Changed", name: null, addedAt: "2026-12-07T11:00:00Z" });
    await store.addWatch(a.id, { mint: OTHER, symbol: null, name: null, addedAt: "2026-12-07T12:00:00Z" });
    const list = await store.listWatch(a.id);
    expect(list.map((w) => w.mint)).toEqual([OTHER, MINT]);
    expect(list[1].symbol).toBe("Bonk");
    expect(list[0]).not.toHaveProperty("accountId");
    expect(await store.listWatch(b.id)).toEqual([]);
    await store.removeWatch(a.id, OTHER);
    expect((await store.listWatch(a.id)).map((w) => w.mint)).toEqual([MINT]);
  });

  it("updates a follow's label instead of duplicating it", async () => {
    const a = await store.forIdentity({ kind: "wallet", value: WALLET });
    await store.addFollow(a.id, { wallet: OTHER, label: "Whale", addedAt: "2026-12-07T10:00:00Z" });
    await store.addFollow(a.id, { wallet: OTHER, label: "Big whale", addedAt: "2026-12-07T11:00:00Z" });
    expect(await store.listFollows(a.id)).toEqual([{ wallet: OTHER, label: "Big whale", addedAt: "2026-12-07T10:00:00Z" }]);
    await store.removeFollow(a.id, OTHER);
    expect(await store.listFollows(a.id)).toEqual([]);
  });

  it("records each buy transaction once", async () => {
    const a = await store.forIdentity({ kind: "wallet", value: WALLET });
    const buy = { signature: "sig1", mint: MINT, symbol: "Bonk", sol: 0.1, outAmount: 3_250_000, at: "2026-12-07T10:00:00Z" };
    await store.addBuy(a.id, buy);
    await store.addBuy(a.id, buy);
    await store.addBuy(a.id, { ...buy, signature: "sig2", at: "2026-12-07T12:00:00Z" });
    expect((await store.listBuys(a.id)).map((b) => b.signature)).toEqual(["sig2", "sig1"]);
  });
});

describe("account helpers", () => {
  it("makes distinct ids and clean labels", () => {
    expect(newAccountId()).not.toBe(newAccountId());
    expect(cleanLabel("  Big   whale \n wallet ")).toBe("Big whale wallet");
    expect(cleanLabel("x".repeat(60))).toHaveLength(40);
    expect(cleanLabel("   ")).toBeNull();
    expect(cleanLabel(42)).toBeNull();
  });
});
