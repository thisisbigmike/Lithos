import { describe, expect, it } from "vitest";
import { parseAddresses, readBatch } from "./scan";

const PNUT = "2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump";
const WIF = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm";

describe("parseAddresses", () => {
  it("splits on new lines, commas and spaces, keeping order", () => {
    expect(parseAddresses(`${PNUT}\n${WIF}`).valid).toEqual([PNUT, WIF]);
    expect(parseAddresses(`${WIF}, ${PNUT}`).valid).toEqual([WIF, PNUT]);
  });

  it("drops repeats and separates what isn't an address", () => {
    const { valid, invalid } = parseAddresses(`${PNUT} ${PNUT} hello 0xabc`);
    expect(valid).toEqual([PNUT]);
    expect(invalid).toEqual(["hello", "0xabc"]);
  });

  it("returns nothing for empty text", () => {
    expect(parseAddresses("  \n ")).toEqual({ valid: [], invalid: [] });
  });
});

describe("readBatch", () => {
  it("reads a comma list and ignores junk", () => {
    expect(readBatch(`${PNUT},nope,${WIF}`)).toEqual([PNUT, WIF]);
    expect(readBatch(undefined)).toEqual([]);
  });
});
