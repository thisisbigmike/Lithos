import { endSession, sessionAddress } from "@/lib/session";

export async function GET() {
  return Response.json({ address: await sessionAddress() }, { headers: { "cache-control": "no-store" } });
}

export async function DELETE() {
  await endSession();
  return Response.json({ address: null });
}
