import { afterEach, describe, expect, it, vi } from "vitest";
import { serverError } from "./api";

async function read(res: Response) {
  return { status: res.status, error: ((await res.json()) as { error: string }).error };
}

describe("serverError", () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  afterEach(() => quiet.mockClear());

  it("names missing tables even when Drizzle wraps the driver error", async () => {
    const driver = Object.assign(new Error('relation "identities" does not exist'), { code: "42P01" });
    const wrapped = new Error('Failed query: select "account_id" from "identities"', { cause: driver });
    expect(await read(serverError(wrapped, "fallback"))).toEqual({ status: 503, error: "The account database isn’t ready yet. Its tables haven’t been created." });
  });

  it("names missing configuration", async () => {
    expect(await read(serverError(new Error("DATABASE_URL is not set"), "fallback"))).toMatchObject({ status: 503 });
  });

  it("falls back for anything else", async () => {
    expect(await read(serverError(new Error("boom"), "We couldn’t load your account."))).toEqual({ status: 500, error: "We couldn’t load your account." });
  });
});
