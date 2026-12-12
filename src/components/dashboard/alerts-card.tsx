"use client";

import { useCallback, useEffect, useState } from "react";
import type { Alert } from "@/lib/watchdog/model";
import { AlertRow } from "../kit/watchdog-panel";

type Alerts = { alerts: (Alert & { symbol: string | null })[]; unread: number };

// Watchdog alerts for every kit this wallet leads. In the overview it shows only
// when something is unread.
export function AlertsCard({ compact, onMore }: { compact?: boolean; onMore?: () => void }) {
  const [data, setData] = useState<Alerts | null>(null);
  const load = useCallback(async () => {
    const res = await fetch("/api/alerts");
    if (res.ok) setData((await res.json()) as Alerts);
  }, []);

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

  if (!data) return null;
  if (compact && data.unread === 0) return null;
  const list = compact ? data.alerts.filter((a) => !a.readAt).slice(0, 3) : data.alerts;

  return (
    <section className="su-card gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="title m-0">
          Watchdog alerts{data.unread > 0 && <span className="ml-2 label text-muted">{data.unread} new</span>}
        </h2>
        <div className="flex gap-2">
          {data.unread > 0 && (
            <button
              type="button"
              className="su-btn su-btn-ghost su-btn-sm"
              onClick={async () => {
                await fetch("/api/alerts", { method: "POST" });
                await load();
              }}
            >
              Mark all read
            </button>
          )}
          {compact && onMore && (
            <button type="button" className="su-btn su-btn-ghost su-btn-sm" onClick={onMore}>
              See all
            </button>
          )}
        </div>
      </div>
      {list.length === 0 ? (
        <p className="body m-0 text-muted">No alerts yet. Start Watchdog on a takeover kit and anything that changes on the listing sites shows up here.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list.map((a) => (
            <AlertRow key={a.id} alert={a} symbol={a.symbol} />
          ))}
        </ul>
      )}
    </section>
  );
}
