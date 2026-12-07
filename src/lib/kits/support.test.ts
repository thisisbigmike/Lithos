import { describe, expect, it } from "vitest";
import { SAMPLE_REPORT } from "../sample-report";
import { EMPTY_LINKS, EMPTY_PACK, type Kit } from "./model";
import { checkSupportMessage, snapshotBalance, supportMessage, supportTotals } from "./support";

const kit: Kit = {
  id: "ck_TEST",
  mint: SAMPLE_REPORT.mint,
  lead: "6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd",
  status: "recorded",
  links: { ...EMPTY_LINKS, x: "lumafrog_cto", telegram: "lumafrogcto", website: "https://lumafrog.community/" },
  description: "Luma Frog is now run by its holders.",
  context: "",
  report: SAMPLE_REPORT,
  pack: EMPTY_PACK,
  packSha256: "abc",
  memo: "memo",
  anchorSignature: "sig",
  anchorChain: "solana:mainnet",
  recordedAt: "2026-12-04T00:00:00.000Z",
  createdAt: "2026-12-04T00:00:00.000Z",
  updatedAt: "2026-12-04T00:00:00.000Z",
};

describe("support message", () => {
  const at = new Date("2026-12-04T14:32:41.000Z");
  const message = supportMessage(kit, at);

  it("names the token, links and kit, and says it moves no funds", () => {
    expect(message).toBe(
      [
        "I support the community takeover of Luma Frog (LUMA).",
        `Token: ${kit.mint}`,
        "Official links: x.com/lumafrog_cto · t.me/lumafrogcto · lumafrog.community",
        "Kit: ck_TEST",
        "Signed: 2026-12-04 14:32 UTC",
        "This signature is free and does not move any funds.",
      ].join("\n"),
    );
  });

  it("accepts a recent message for this kit", () => {
    expect(checkSupportMessage(kit, message, at.getTime() + 5 * 60 * 1000)).toBeNull();
  });

  it("rejects old, edited or other-kit messages", () => {
    expect(checkSupportMessage(kit, message, at.getTime() + 60 * 60 * 1000)).toMatch(/expired/);
    expect(checkSupportMessage(kit, message.replace("lumafrog_cto", "scammer"), at.getTime())).toMatch(/doesn’t match/);
    expect(checkSupportMessage({ ...kit, id: "ck_OTHER" }, message, at.getTime())).toMatch(/doesn’t match/);
    expect(checkSupportMessage(kit, message.replace(/^Signed: .*$/m, "Signed: yesterday"), at.getTime())).toMatch(/changed/);
  });
});

describe("support weighting", () => {
  const csv = "owner,amount_raw,amount\nAAA,600,600\nBBB,400,400\n";

  it("reads a wallet's balance from the snapshot", () => {
    expect(snapshotBalance(csv, "BBB")).toBe(400n);
    expect(snapshotBalance(csv, "CCC")).toBe(0n);
    expect(snapshotBalance(csv, "AA")).toBe(0n);
  });

  it("turns endorsed amounts into a share of supply", () => {
    expect(supportTotals(2, "250", "1000")).toEqual({ signers: 2, amountRaw: "250", pct: 25 });
    expect(supportTotals(1, "1", null).pct).toBeNull();
  });
});
