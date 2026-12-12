import { describe, expect, it } from "vitest";
import { listingAlerts, lookalikeAlerts } from "./check";
import { compareListing, normalizeLink, officialOf } from "./model";

const MINT = "2j5SaS7xy776qCBpyPQbZjyQSAtKiFgrwjfErthnW2ZM";
const official = officialOf({ website: "https://claudia.gallery/", x: "claudia_popstar", telegram: null, discord: null, logo: null });

describe("watchdog", () => {
  it("compares listed links with the official ones, ignoring format", () => {
    expect(compareListing("jupiter", official, { website: "https://www.claudia.gallery", x: "https://x.com/Claudia_Popstar" }).status).toBe("match");
    const r = compareListing("dexscreener", official, { website: "https://claudia.gallery/", x: "https://x.com/SolClaudia_" });
    expect(r).toMatchObject({ status: "differs", wrong: ["x"] });
    expect(compareListing("coingecko", official, { website: "claudia.gallery" })).toMatchObject({ status: "missing", absent: ["x"] });
    expect(compareListing("pumpfun", official, null).status).toBe("not-listed");
    expect(normalizeLink("x", "https://x.com/i/communities/123?s=20")).toBe("i/communities/123");
    expect(normalizeLink("x", "https://twitter.com/Claudia_Popstar/status/1")).toBe("claudia_popstar");
  });

  it("alerts on a wrong link at the first check, and on later changes only", () => {
    const wrong = compareListing("dexscreener", official, { website: "claudia.gallery", x: "SolClaudia_" });
    const first = listingAlerts(MINT, official, [], [wrong]);
    expect(first).toEqual([expect.objectContaining({ kind: "wrong-link", title: "DEX Screener shows the wrong X account" })]);
    expect(first[0].detail).toContain("@solclaudia_");
    expect(listingAlerts(MINT, official, [wrong], [wrong])).toEqual([]);

    const fixed = compareListing("dexscreener", official, { website: "claudia.gallery", x: "claudia_popstar" });
    expect(listingAlerts(MINT, official, [wrong], [fixed])).toEqual([
      expect.objectContaining({ kind: "listing-changed", detail: "It now shows all your official links." }),
    ]);
  });

  it("never treats a site it couldn't reach as a change", () => {
    const ok = compareListing("jupiter", official, { website: "claudia.gallery", x: "claudia_popstar" });
    const down = compareListing("jupiter", official, "unavailable");
    expect(listingAlerts(MINT, official, [ok], [down])).toEqual([]);
    expect(listingAlerts(MINT, official, [down], [ok])).toEqual([]);
  });

  it("reports each lookalike once, and calls out copied links", () => {
    const fake = { mint: "Fake1111111111111111111111111111111111111111", symbol: "CLAUDIA", name: "Claudia", url: "https://dexscreener.com/x", links: { x: "https://x.com/claudia_popstar" }, createdAt: null };
    const other = { ...fake, mint: "Fake2222222222222222222222222222222222222222", links: {} };
    const { alerts, seen } = lookalikeAlerts(official, { symbol: "CLAUDIA", name: "Claudia" }, [fake, other], []);
    expect(alerts.map((a) => a.kind)).toEqual(["copied-links", "lookalike-token"]);
    expect(lookalikeAlerts(official, { symbol: "CLAUDIA", name: "Claudia" }, [fake, other], seen).alerts).toEqual([]);
  });
});

describe("telegram link codes", () => {
  it("round-trips a kit id and rejects tampering", async () => {
    process.env.SESSION_SECRET = "test-secret";
    const { kitFromStartCode, telegramStartCode } = await import("./notify");
    const code = telegramStartCode("ck_ABCDEFGH23");
    expect(code).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(kitFromStartCode(code)).toBe("ck_ABCDEFGH23");
    expect(kitFromStartCode(code.replace("ck_ABCDEFGH23", "ck_ZZZZZZZZZZ"))).toBeNull();
  });
});
