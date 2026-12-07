import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sessionSecret } from "./config";

// Small signed cookies: "<value>.<expires>.<hmac>". The value (a wallet address
// or a nonce) never contains dots, so the format splits cleanly.

const SESSION_COOKIE = "ck_session";
const NONCE_COOKIE = "ck_nonce";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const NONCE_MS = 10 * 60 * 1000;

function hmac(data: string): string {
  return createHmac("sha256", sessionSecret()).update(data).digest("base64url");
}

export function signValue(value: string, expires: number): string {
  const body = `${value}.${expires}`;
  return `${body}.${hmac(body)}`;
}

export function readSignedValue(token: string | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [value, expires, mac] = parts;
  const expected = Buffer.from(hmac(`${value}.${expires}`));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (!(Number(expires) > now)) return null;
  return value;
}

const cookieOptions = (maxAgeMs: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: Math.floor(maxAgeMs / 1000),
});

export async function issueNonce(): Promise<string> {
  const nonce = randomBytes(16).toString("hex");
  (await cookies()).set(NONCE_COOKIE, signValue(nonce, Date.now() + NONCE_MS), cookieOptions(NONCE_MS));
  return nonce;
}

// Reads and clears the nonce, so each one can be used once.
export async function takeNonce(): Promise<string | null> {
  const store = await cookies();
  const nonce = readSignedValue(store.get(NONCE_COOKIE)?.value);
  store.delete(NONCE_COOKIE);
  return nonce;
}

export async function startSession(address: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, signValue(address, Date.now() + SESSION_MS), cookieOptions(SESSION_MS));
}

export async function sessionAddress(): Promise<string | null> {
  return readSignedValue((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
