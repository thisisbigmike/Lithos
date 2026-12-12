"use client";

import { useEffect, useState } from "react";
import type { Alert } from "@/lib/watchdog/model";
import { AlertRow } from "../kit/watchdog-panel";

type Alerts = { alerts: (Alert & { symbol: string | null })[]; unread: number };

// New Watchdog alerts at the top of the overview. Shows nothing when there's
// nothing new, so the overview stays quiet.
export function AlertsCard({ onMore }: { onMore: () => void }) {
  const [data, setData] = useState<Alerts | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/alerts")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => live && b && setData(b as Alerts))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  if (!data || data.unread === 0) return null;
  const fresh = data.alerts.filter((a) => !a.readAt).slice(0, 2);

  return (
    <section className="su-card gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="title m-0">
          {data.unread} new Watchdog {data.unread === 1 ? "alert" : "alerts"}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            className="su-btn su-btn-ghost su-btn-sm"
            onClick={async () => {
              await fetch("/api/alerts", { method: "POST" });
              setData({ ...data, unread: 0 });
            }}
          >
            Dismiss
          </button>
          <button type="button" className="su-btn su-btn-ghost su-btn-sm" onClick={onMore}>
            Open kits
          </button>
        </div>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {fresh.map((a) => (
          <AlertRow key={a.id} alert={a} symbol={a.symbol} />
        ))}
      </ul>
    </section>
  );
}
