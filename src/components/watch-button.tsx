"use client";

import { useEffect, useState } from "react";
import type { WatchItem } from "@/lib/account/model";
import { Icon } from "./icon";
import { useToast } from "./toast";
import { ConnectDialog } from "./wallet/connect-dialog";
import { useSession } from "./wallet/wallet-providers";

// Adds the token to the account's watchlist. Signed out, the same click signs in
// first and then adds it, so it's still one action.
export function WatchButton({ mint, symbol, name }: { mint: string; symbol: string | null; name: string | null }) {
  const { lead, setLead } = useSession();
  const toast = useToast();
  const [watching, setWatching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!lead) return;
    let live = true;
    fetch("/api/account/watchlist")
      .then((r) => r.json() as Promise<{ items?: WatchItem[] }>)
      .then((b) => live && setWatching(!!b.items?.some((i) => i.mint === mint)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [lead, mint]);

  async function toggle(add = !watching) {
    setBusy(true);
    try {
      const res = add
        ? await fetch("/api/account/watchlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mint, symbol, name }) })
        : await fetch(`/api/account/watchlist?mint=${mint}`, { method: "DELETE" });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Couldn’t update your watchlist.");
      setWatching(add);
      toast({ title: add ? "Added to your watchlist" : "Removed from your watchlist", message: add ? "Find it on your account page." : "" });
    } catch (e) {
      toast({ title: "Watchlist not updated", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="su-btn su-btn-secondary su-btn-lg"
        aria-pressed={watching}
        disabled={busy}
        onClick={() => (lead ? toggle() : setSigningIn(true))}
      >
        <Icon name={watching ? "circle-check" : "plus"} size={18} />
        {watching ? "Watching" : "Watch"}
      </button>
      {signingIn && (
        <ConnectDialog
          quick
          onClose={() => setSigningIn(false)}
          onSignedIn={(address) => {
            setSigningIn(false);
            setLead(address);
            void toggle(true);
          }}
        />
      )}
    </>
  );
}
