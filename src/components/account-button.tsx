"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { shortAddress } from "@/lib/format";
import { Icon } from "./icon";
import { useToast } from "./toast";
import { ConnectDialog } from "./wallet/connect-dialog";
import { useSession } from "./wallet/wallet-providers";

// The nav's account control: "Sign in" when signed out, the wallet and a link to
// the account page when signed in. The wallet is the primary sign-in method.
export function AccountButton({ variant = "nav", onNavigate }: { variant?: "nav" | "menu"; onNavigate?: () => void }) {
  const { lead, loading, setLead } = useSession();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const menu = variant === "menu";

  if (loading) return <span aria-hidden className={menu ? "h-11" : "h-9 w-9 sm:w-[96px]"} />;

  if (lead) {
    return (
      <Link
        href="/dashboard"
        onClick={onNavigate}
        aria-label={`Your dashboard, wallet ${shortAddress(lead)}`}
        className={
          menu
            ? "su-btn su-btn-secondary su-btn-md justify-start rounded-full no-underline"
            : "inline-flex h-9 items-center gap-2 rounded-full border border-line bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] p-1 text-ink no-underline [font:var(--text-label)] font-bold tracking-[0.02em] transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] sm:pr-3"
        }
      >
        {menu ? (
          <Icon name="wallet" size={16} />
        ) : (
          <span aria-hidden className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#ccff00] text-black">
            <Icon name="wallet" size={14} />
          </span>
        )}
        <span className={menu ? undefined : "hidden sm:inline"}>{menu ? `Dashboard · ${shortAddress(lead)}` : shortAddress(lead)}</span>
      </Link>
    );
  }

  return (
    <>
      {menu ? (
        <button type="button" onClick={() => setOpen(true)} aria-label="Sign in with your wallet" className="su-btn su-btn-primary su-btn-md justify-start rounded-full">
          <Icon name="wallet" size={16} />
          Sign in
        </button>
      ) : (
        // A pill with a lime bead tucked behind it; on hover the bead slides out to the
        // left and the gooey filter melts the two shapes together.
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Sign in with your wallet"
          className="group relative inline-flex h-9 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
          style={{ filter: "url(#nav-goo)" }}
        >
          <span
            aria-hidden
            className="absolute left-0.5 hidden h-8 w-8 items-center justify-center rounded-full bg-[#ccff00] text-black transition-transform duration-300 ease-out group-hover:-translate-x-9 motion-reduce:transition-none sm:flex"
          >
            <Icon name="arrow-up-right" size={14} />
          </span>
          <span className="relative inline-flex h-9 w-9 items-center justify-center gap-2 rounded-full bg-ink text-surface [font:var(--text-label)] font-bold tracking-[0.02em] sm:w-auto sm:px-5">
            <Icon name="wallet" size={16} className="sm:hidden" />
            <span className="hidden sm:inline">Sign in</span>
          </span>
          <svg aria-hidden className="absolute h-0 w-0">
            <filter id="nav-goo" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9" result="goo" />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
          </svg>
        </button>
      )}
      {open && (
        <ConnectDialog
          quick
          onClose={() => setOpen(false)}
          onSignedIn={(address) => {
            setOpen(false);
            setLead(address);
            onNavigate?.();
            // Signing in from the nav lands on the dashboard.
            router.push("/dashboard");
            toast({ title: "Signed in", message: `Your account is linked to wallet ${shortAddress(address)}.` });
          }}
        />
      )}
    </>
  );
}
