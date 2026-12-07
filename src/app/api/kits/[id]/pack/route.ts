import type { NextRequest } from "next/server";
import { jsonError, loadOwnedKit } from "@/lib/kits/api";
import { EMPTY_PACK, type PackState } from "@/lib/kits/model";
import { PLATFORM_IDS, PLATFORM_STATUSES, PLATFORMS, type PlatformId, type PlatformStatus } from "@/lib/kits/platforms";
import { kitStore } from "@/lib/kits/store";

const NOTE_MAX = 500;

type Body = { announcementUrl?: string | null; platform?: string; status?: string; checks?: string[]; note?: string };

// The lead tracks their submissions here. This doesn't change the kit's
// recorded content or fingerprint, so it works after recording.
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/kits/[id]/pack">) {
  const { id } = await ctx.params;
  const owned = await loadOwnedKit(id);
  if ("response" in owned) return owned.response;
  if (owned.kit.status !== "recorded") return jsonError(409, "Record your kit on Solana before you open the submission pack.");

  const body = ((await req.json().catch(() => null)) ?? {}) as Body;
  const current = owned.kit.pack ?? EMPTY_PACK;
  const pack: PackState = { announcementUrl: current.announcementUrl, platforms: { ...current.platforms } };

  if (body.announcementUrl !== undefined) {
    const value = body.announcementUrl?.trim() ?? "";
    if (value) {
      let url: URL | null = null;
      try {
        url = new URL(value);
      } catch {
        url = null;
      }
      if (!url || url.protocol !== "https:") return jsonError(422, "Paste the full link to your post, starting with https://.");
      pack.announcementUrl = url.toString();
    } else {
      pack.announcementUrl = null;
    }
  }

  if (body.platform !== undefined) {
    if (!PLATFORM_IDS.includes(body.platform as PlatformId)) return jsonError(400, "Unknown listing site.");
    const platform = PLATFORMS.find((p) => p.id === body.platform)!;
    const track = pack.platforms[platform.id] ?? { status: "not-submitted" as PlatformStatus, checks: [], note: "", updatedAt: null };
    if (body.status !== undefined) {
      if (!PLATFORM_STATUSES.includes(body.status as PlatformStatus)) return jsonError(400, "Unknown status.");
      track.status = body.status as PlatformStatus;
    }
    if (body.checks !== undefined) {
      const allowed = new Set(platform.checks.map((c) => c.id));
      track.checks = [...new Set(body.checks)].filter((c) => allowed.has(c));
    }
    if (body.note !== undefined) {
      if (body.note.length > NOTE_MAX) return jsonError(422, `Keep the note under ${NOTE_MAX} characters.`);
      track.note = body.note.trim();
    }
    pack.platforms[platform.id] = { ...track, updatedAt: new Date().toISOString() };
  }

  return Response.json({ kit: await kitStore().update(id, { pack }) });
}
