// The text a lead's wallet signs to prove it owns the address. Shared by the
// browser (which builds it) and the server (which checks every field).

const HEADER = "Lithos wants you to sign in with your Solana account:";
const STATEMENT = "Sign in to manage your takeover kits. This is free and does not move any funds.";
export const SIGN_IN_MAX_AGE_MS = 10 * 60 * 1000;

export type SignInFields = { address: string; uri: string; nonce: string; issuedAt: string };

// What the wallet will show, without the per-attempt nonce and time.
export const SIGN_IN_PREVIEW = `${HEADER}\n…\n\n${STATEMENT}`;

export function buildSignInMessage({ address, uri, nonce, issuedAt }: SignInFields): string {
  return [HEADER, address, "", STATEMENT, "", `URI: ${uri}`, `Nonce: ${nonce}`, `Issued At: ${issuedAt}`].join("\n");
}

export function parseSignInMessage(message: string): SignInFields | null {
  const lines = message.split("\n");
  if (lines.length !== 8 || lines[0] !== HEADER || lines[2] !== "" || lines[3] !== STATEMENT || lines[4] !== "") return null;
  const field = (line: string, name: string) => (line.startsWith(`${name}: `) ? line.slice(name.length + 2) : null);
  const uri = field(lines[5], "URI");
  const nonce = field(lines[6], "Nonce");
  const issuedAt = field(lines[7], "Issued At");
  if (!uri || !nonce || !issuedAt) return null;
  return { address: lines[1], uri, nonce, issuedAt };
}

// Checks a parsed message against what the server expects. Returns an error string, or null when valid.
export function checkSignInFields(
  fields: SignInFields,
  expected: { address: string; origin: string; nonce: string; now: number },
): string | null {
  if (fields.address !== expected.address) return "The message is for a different wallet.";
  if (fields.uri !== expected.origin) return "The message was made for a different site.";
  if (fields.nonce !== expected.nonce) return "The sign-in request expired. Try again.";
  const issued = Date.parse(fields.issuedAt);
  if (!Number.isFinite(issued) || expected.now - issued > SIGN_IN_MAX_AGE_MS || issued - expected.now > 60_000) {
    return "The sign-in request expired. Try again.";
  }
  return null;
}
