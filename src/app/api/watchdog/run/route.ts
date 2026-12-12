import type { NextRequest } from "next/server";
import { runAll } from "@/lib/watchdog/run";

// The daily Watchdog run, called by the Vercel schedule in vercel.json. It's a
// public route, so it only runs with the schedule's CRON_SECRET.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? req.nextUrl.origin;
  return Response.json(await runAll(origin));
}
