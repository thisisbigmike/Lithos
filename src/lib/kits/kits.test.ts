import { afterEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_REPORT } from "../sample-report";
import { readSignedValue, signValue } from "../session";
import { buildSignInMessage, checkSignInFields, parseSignInMessage } from "../sign-in";
import { canonicalJson, memoFor, packFingerprint } from "./fingerprint";
import { EMPTY_LINKS, EMPTY_PACK, normalizeLinks, type Kit } from "./model";

afterEach(() => vi.unstubAllEnvs());

describe("normalizeLinks", () => {
  it("accepts handles and profile links in any common form", () => {
    const { links, errors } = normalizeLinks({
      x: "https://twitter.com/LumaFrog_CTO",
      telegram: "@lumafrogcto",
      website: "lumafrog.community",
      discord: "https://discord.gg/luma",
    });
    expect(errors).toEqual({});
    expect(links).toEqual({ x: "LumaFrog_CTO", telegram: "lumafrogcto", website: "https://lumafrog.community/", discord: "https://discord.gg/luma", logo: null });
  });

  it("explains what's wrong with bad input", () => {
    const { errors } = normalizeLinks({ x: "https://facebook.com/luma", website: "http://", discord: "https://example.com/x" });
    expect(Object.keys(errors).sort()).toEqual(["discord", "website", "x"]);
  });

  it("requires X or Telegram", () => {
    expect(normalizeLinks({ website: "https://luma.xyz" }).errors.x).toBe("Add at least your X account or Telegram group.");
  });
});

describe("sign-in message", () => {
  const fields = { address: "6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd", uri: "https://ctokit.app", nonce: "abc123", issuedAt: "2026-12-04T10:00:00.000Z" };
  const now = Date.parse("2026-12-04T10:02:00.000Z");

  it("round-trips and validates", () => {
    const parsed = parseSignInMessage(buildSignInMessage(fields));
    expect(parsed).toEqual(fields);
    expect(checkSignInFields(parsed!, { address: fields.address, origin: "https://ctokit.app", nonce: "abc123", now })).toBeNull();
  });

  it("rejects a different site, nonce or an old message", () => {
    const expected = { address: fields.address, origin: "https://ctokit.app", nonce: "abc123", now };
    expect(checkSignInFields({ ...fields, uri: "https://evil.example" }, expected)).toMatch(/different site/);
    expect(checkSignInFields(fields, { ...expected, nonce: "zzz" })).toMatch(/expired/);
    expect(checkSignInFields(fields, { ...expected, now: now + 60 * 60 * 1000 })).toMatch(/expired/);
  });

  it("rejects edited messages", () => {
    expect(parseSignInMessage(buildSignInMessage(fields).replace("free", "cheap"))).toBeNull();
  });
});

describe("signed cookie values", () => {
  it("verifies its own values and rejects tampering or expiry", () => {
    vi.stubEnv("SESSION_SECRET", "test-secret");
    const token = signValue("6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd", 2_000);
    expect(readSignedValue(token, 1_000)).toBe("6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd");
    expect(readSignedValue(token, 3_000)).toBeNull();
    expect(readSignedValue(token.replace("6RtP", "7RtP"), 1_000)).toBeNull();
    vi.stubEnv("SESSION_SECRET", "other-secret");
    expect(readSignedValue(token, 1_000)).toBeNull();
  });
});

describe("fingerprint", () => {
  const kit: Kit = {
    id: "ck_TEST",
    mint: SAMPLE_REPORT.mint,
    lead: "6RtPM2qRt9XbN4mZc8VfL3sJa6dGe1uYo5iPkWy7a9Wd",
    status: "draft",
    links: { ...EMPTY_LINKS, x: "lumafrog_cto" },
    description: "Luma Frog is now run by its holders.",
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

  it("sorts keys so equal content gives equal JSON", () => {
    expect(canonicalJson({ b: 1, a: { d: [2, { z: 1, y: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[2,{"y":2,"z":1}]},"b":1}');
  });

  it("changes when the links change but not when timestamps do", async () => {
    const base = await packFingerprint(kit);
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    expect(await packFingerprint({ ...kit, updatedAt: "2027-01-01T00:00:00.000Z" })).toBe(base);
    expect(await packFingerprint({ ...kit, links: { ...kit.links, x: "someone_else" } })).not.toBe(base);
    expect(memoFor(kit, base)).toBe(`Lithos v1 | token ${kit.mint} | kit ck_TEST | pack ${base}`);
  });
});
