import "server-only";
import { sessionAddress } from "../session";
import type { Kit } from "./model";
import { kitStore } from "./store";

export function jsonError(status: number, error: string, extra?: object): Response {
  return Response.json({ error, ...extra }, { status });
}

// A thrown store or config error as a JSON reply instead of an empty 500. Setup
// problems (no database, no tables, no session secret) get a message that says so.
export function serverError(e: unknown, fallback: string): Response {
  console.error(e);
  const message = e instanceof Error ? e.message : String(e);
  if (/DATABASE_URL|SESSION_SECRET/.test(message)) return jsonError(503, "Accounts aren’t set up on this server yet.");
  if (/relation .* does not exist/i.test(message)) return jsonError(503, "The account database isn’t ready yet. Its tables haven’t been created.");
  return jsonError(500, fallback);
}

// Loads a kit that the signed-in wallet leads. Returns a ready error response otherwise.
export async function loadOwnedKit(id: string): Promise<{ kit: Kit; lead: string } | { response: Response }> {
  const lead = await sessionAddress();
  if (!lead) return { response: jsonError(401, "Connect the lead wallet first.") };
  const kit = await kitStore().get(id);
  if (!kit || kit.lead !== lead) return { response: jsonError(404, "We couldn’t find this kit.") };
  return { kit, lead };
}
