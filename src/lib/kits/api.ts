import "server-only";
import { sessionAddress } from "../session";
import type { Kit } from "./model";
import { kitStore } from "./store";

export function jsonError(status: number, error: string, extra?: object): Response {
  return Response.json({ error, ...extra }, { status });
}

// Loads a kit that the signed-in wallet leads. Returns a ready error response otherwise.
export async function loadOwnedKit(id: string): Promise<{ kit: Kit; lead: string } | { response: Response }> {
  const lead = await sessionAddress();
  if (!lead) return { response: jsonError(401, "Connect the lead wallet first.") };
  const kit = await kitStore().get(id);
  if (!kit || kit.lead !== lead) return { response: jsonError(404, "We couldn’t find this kit.") };
  return { kit, lead };
}
