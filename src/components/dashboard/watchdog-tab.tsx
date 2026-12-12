"use client";

import { useEffect, useState } from "react";
import type { KitSummary } from "@/lib/kits/progress";
import { WatchdogPanel } from "../kit/watchdog-panel";

// Watchdog for each takeover kit this wallet leads, under the kit list. Nothing
// shows for a wallet without kits: Watchdog watches a kit's links.
export function WatchdogList({ lead }: { lead: string }) {
  const [kits, setKits] = useState<KitSummary[]>([]);

  useEffect(() => {
    let live = true;
    fetch("/api/kits", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { kits: KitSummary[] } | null) => live && b && setKits(b.kits))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  return (
    <>
      {kits.map((k) => (
        <WatchdogPanel key={k.id} kit={{ id: k.id, mint: k.mint, lead }} title={k.symbol ?? k.name ?? undefined} />
      ))}
    </>
  );
}
