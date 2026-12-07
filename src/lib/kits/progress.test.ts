import { describe, expect, it } from "vitest";
import { SAMPLE_REPORT } from "../sample-report";
import { EMPTY_LINKS, EMPTY_PACK, type Kit, type PackState } from "./model";
import { PLATFORMS, type PlatformId, type PlatformStatus } from "./platforms";
import { kitStage, kitSummary, packProgress, resumeStep } from "./progress";

const draft: Kit = {
  id: "ck_TEST",
  mint: SAMPLE_REPORT.mint,
  lead: "6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd",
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
  createdAt: "2026-12-04T00:00:00.000Z",
  updatedAt: "2026-12-04T00:00:00.000Z",
};
const withLinks: Kit = { ...draft, links: { ...EMPTY_LINKS, x: "lumafrog_cto" }, description: "Luma Frog is now run by its holders." };
const recorded: Kit = { ...withLinks, status: "recorded", anchorSignature: "5Yk2Ht7pQz3TbW6mXc1RfL9sJa4dGe8uNo2iKyVq5h8Q", recordedAt: "2026-12-04T01:00:00.000Z" };

function tracked(statuses: Partial<Record<PlatformId, PlatformStatus>>): Kit {
  const platforms: PackState["platforms"] = {};
  for (const [id, status] of Object.entries(statuses)) platforms[id as PlatformId] = { status, checks: [], note: "", updatedAt: null };
  return { ...recorded, pack: { announcementUrl: null, platforms } };
}

describe("resumeStep", () => {
  it("sends the lead to the first step that still needs work", () => {
    expect(resumeStep(draft)).toBe(2);
    expect(resumeStep({ ...draft, links: withLinks.links })).toBe(2);
    expect(resumeStep(withLinks)).toBe(3);
    expect(resumeStep(recorded)).toBe(6);
  });
});

describe("packProgress", () => {
  it("lists every listing site, not sent until the lead marks it", () => {
    const p = packProgress(recorded);
    expect(p.sites.map((s) => s.id)).toEqual(PLATFORMS.map((x) => x.id));
    expect(p.sites.every((s) => s.status === "not-submitted")).toBe(true);
    expect([p.submitted, p.approved, p.rejected]).toEqual([0, 0, 0]);
  });

  it("counts each status", () => {
    const p = packProgress(tracked({ coingecko: "submitted", jupiter: "approved", solscan: "rejected", dexscreener: "submitted" }));
    expect([p.submitted, p.approved, p.rejected]).toEqual([2, 1, 1]);
    expect(p.sites.find((s) => s.id === "jupiter")).toEqual({ id: "jupiter", name: "Jupiter", status: "approved" });
  });

  it("handles kits saved before the pack existed", () => {
    expect(packProgress({ ...recorded, pack: undefined as unknown as PackState }).sites).toHaveLength(PLATFORMS.length);
  });
});

describe("kitStage", () => {
  const stage = (kit: Kit) => kitStage(kit, packProgress(kit));

  it("follows the kit from draft to approval", () => {
    expect(stage(withLinks)).toBe("draft");
    expect(stage(recorded)).toBe("recorded");
    expect(stage(tracked({ coingecko: "submitted" }))).toBe("submitted");
    expect(stage(tracked({ solscan: "rejected" }))).toBe("submitted");
    expect(stage(tracked({ coingecko: "submitted", jupiter: "approved" }))).toBe("approved");
  });

  it("keeps drafts as drafts whatever the pack says", () => {
    expect(stage({ ...tracked({ jupiter: "approved" }), status: "draft" })).toBe("draft");
  });
});

describe("kitSummary", () => {
  const support = { signers: 3, amountRaw: "1200", pct: 12.5 };

  it("carries what the dashboard shows, without the evidence report", () => {
    const s = kitSummary(recorded, support);
    expect(s).toMatchObject({
      id: "ck_TEST",
      mint: SAMPLE_REPORT.mint,
      name: SAMPLE_REPORT.token?.name,
      symbol: SAMPLE_REPORT.token?.symbol,
      status: "recorded",
      stage: "recorded",
      verdict: SAMPLE_REPORT.verdict,
      resumeStep: 6,
      support,
      recordedAt: "2026-12-04T01:00:00.000Z",
    });
    expect(s).not.toHaveProperty("report");
  });

  it("shows no support for drafts", () => {
    expect(kitSummary(withLinks, support).support).toBeNull();
  });
});
