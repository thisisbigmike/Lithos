import { describe, expect, it } from "vitest";
import { SAMPLE_REPORT } from "../sample-report";
import { EMPTY_LINKS, EMPTY_PACK, type Kit } from "./model";
import { PLATFORM_IDS, PLATFORMS, evidenceSummary, packUrls, rejectionTips } from "./platforms";

const kit: Kit = {
  id: "ck_TEST",
  mint: SAMPLE_REPORT.mint,
  lead: "6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd",
  status: "recorded",
  links: { ...EMPTY_LINKS, x: "lumafrog_cto", telegram: "lumafrogcto", website: "https://lumafrog.community/", logo: "https://lumafrog.community/logo.png" },
  description: "Luma Frog is now run by its holders.",
  context: "",
  report: SAMPLE_REPORT,
  pack: EMPTY_PACK,
  packSha256: "ab".repeat(32),
  memo: null,
  anchorSignature: "5Yk2Ht7pQz3TbW6mXc1RfL9sJa4dGe8uNo2iKyVq5h8Qe7xR3bN",
  anchorChain: "solana:mainnet",
  recordedAt: "2026-12-04T01:00:00.000Z",
  createdAt: "2026-12-04T00:00:00.000Z",
  updatedAt: "2026-12-04T01:00:00.000Z",
};
const urls = packUrls(kit, "https://ctokit.app");
const POST = "https://x.com/lumafrog_cto/status/1";

describe("listing sites", () => {
  it("covers every site once, with an https guide and distinct checklist items", () => {
    expect(PLATFORMS.map((p) => p.id)).toEqual([...PLATFORM_IDS]);
    for (const p of PLATFORMS) {
      expect(p.guide.url).toMatch(/^https:\/\//);
      expect(new Set(p.checks.map((c) => c.id)).size).toBe(p.checks.length);
    }
  });

  it("fills every field from the kit, with no empty values", () => {
    for (const p of PLATFORMS) {
      const fields = p.fields(kit, urls, POST);
      expect(fields.length).toBeGreaterThan(0);
      for (const f of fields) expect(f.value.trim(), `${p.name}: ${f.label}`).not.toBe("");
      expect(fields.some((f) => f.value.includes(kit.mint))).toBe(true);
    }
  });

  it("adds the verification post only when there is one", () => {
    const coingecko = PLATFORMS.find((p) => p.id === "coingecko")!;
    const announcement = (post: string | null) => coingecko.fields(kit, urls, post).find((f) => f.label === "CTO announcement links")!.value;
    expect(announcement(POST)).toContain(POST);
    expect(announcement(null)).not.toContain("Announcement");
    expect(announcement(null)).toContain(urls.links);
  });
});

describe("pack links", () => {
  it("points at the report, official-links page, PDF and fingerprint transaction", () => {
    expect(urls.report).toBe(`https://ctokit.app/report/${kit.mint}`);
    expect(urls.links).toBe(`https://ctokit.app/t/${kit.mint}`);
    expect(urls.pdf).toBe("https://ctokit.app/api/kits/ck_TEST/pdf");
    expect(urls.tx).toContain(kit.anchorSignature);
    expect(packUrls({ ...kit, anchorSignature: null }, "https://ctokit.app").tx).toBeNull();
  });

  it("summarizes the evidence with its sources and leaves out unchecked items", () => {
    const summary = evidenceSummary(kit.report, urls);
    expect(summary).toContain(`Developer wallet: ${SAMPLE_REPORT.developer!.address}.`);
    for (const link of [urls.report, urls.pdf, urls.tx!]) expect(summary).toContain(link);
    for (const s of SAMPLE_REPORT.signals) {
      if (s.level === "check") expect(summary).not.toContain(s.title);
      else expect(summary).toContain(`(Source: ${s.source}`);
    }
  });
});

describe("rejection tips", () => {
  const inactiveFor = (days: number): Kit => ({ ...kit, report: { ...kit.report, developer: { ...kit.report.developer!, daysInactive: days } } });

  it("flags recent developer activity, in plain words", () => {
    expect(rejectionTips(inactiveFor(1), 25)[0]).toContain("was active 1 day before the report");
    expect(rejectionTips(inactiveFor(0), 25)[0]).toContain("was active on the day of the report");
    expect(rejectionTips(inactiveFor(45), 25).join(" ")).not.toContain("developer wallet was active");
  });

  it("asks for more support or a logo when they're missing", () => {
    expect(rejectionTips(kit, 25)).not.toContain("Collect more holder support and share the official-links page again.");
    expect(rejectionTips(kit, 5)).toContain("Collect more holder support and share the official-links page again.");
    expect(rejectionTips(kit, null)).toContain("Collect more holder support and share the official-links page again.");
    expect(rejectionTips({ ...kit, links: { ...kit.links, logo: null } }, 25)).toContain("Add a logo link: most sites require one.");
  });
});
