"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Follow } from "@/lib/account/model";
import { BRAND } from "@/lib/brand";
import { shortAddress } from "@/lib/format";
import { Icon, type IconName } from "../icon";

// The dashboard's app shell, after shadcnstore's "App Dashboard Layout": a
// sidebar (nav, followed wallets, the signed-in wallet at the bottom) that
// collapses to icons on desktop and slides in on phones, and a top bar.

export type ShellTab = { id: string; label: string; icon: IconName };

// Two letters from a label or wallet, for avatars.
export function initials(text: string): string {
  const words = text.replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : text.slice(0, 2)).toUpperCase();
}

export function Avatar({ text, size = 32, tone = "neutral" }: { text: string; size?: number; tone?: "neutral" | "brand" }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-mono font-medium ${tone === "brand" ? "bg-accent text-on-accent" : "border border-line bg-surface text-ink"}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials(text)}
    </span>
  );
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("ck-theme", next);
  } catch {
    // Storage can be blocked; the theme still applies for this visit.
  }
}

export function AppShell({
  tabs,
  current,
  onTab,
  wallet,
  follows,
  onSignOut,
  onCheck,
  children,
}: {
  tabs: readonly ShellTab[];
  current: string;
  onTab: (id: string) => void;
  wallet: string;
  follows: Follow[] | null;
  onSignOut: () => void;
  // "Check a token" in the top bar: opens the check-and-start form on the Kits tab.
  onCheck: () => void;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const pick = (id: string) => {
    onTab(id);
    setMobileOpen(false);
  };
  const title = tabs.find((t) => t.id === current)?.label ?? "Overview";
  // Labels hide only in the collapsed desktop rail; the phone drawer always shows them.
  const label = collapsed ? "lg:sr-only" : "";

  const sidebar = (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className={`flex h-11 items-center gap-2 px-2 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
        <Link href="/" className="flex min-w-0 items-center gap-2 no-underline">
          <span aria-hidden className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-accent font-extrabold text-on-accent">
            L
          </span>
          <span className={`su-wordmark su-wordmark-sm truncate ${label}`}>{BRAND.name}</span>
        </Link>
      </div>

      <nav aria-label="Dashboard" className="flex flex-col gap-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => pick(t.id)}
            aria-current={current === t.id ? "page" : undefined}
            title={collapsed ? t.label : undefined}
            className={`flex h-10 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-left text-muted [font:var(--text-label)] tracking-[0.02em] hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] hover:text-ink aria-[current=page]:bg-[var(--brand)] aria-[current=page]:text-[var(--on-brand)] ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
          >
            <Icon name={t.icon} size={18} />
            <span className={label}>{t.label}</span>
          </button>
        ))}
      </nav>

      <div className={`flex min-h-0 flex-1 flex-col gap-1 ${collapsed ? "lg:hidden" : ""}`}>
        <p className="caption m-0 px-3 pt-2 text-muted">Following</p>
        <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
          {follows === null ? (
            <span className="ck-skeleton mx-3 block h-8" />
          ) : follows.length === 0 ? (
            <button type="button" className="label px-3 py-2 text-left text-muted hover:text-ink" onClick={() => pick("following")}>
              Follow a wallet →
            </button>
          ) : (
            follows.slice(0, 8).map((f) => (
              <button
                key={f.wallet}
                type="button"
                onClick={() => pick("following")}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-3 py-1.5 text-left hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
              >
                <Avatar text={f.label ?? f.wallet} size={26} />
                <span className="flex min-w-0 flex-col">
                  <span className="body truncate text-[14px] leading-tight text-ink">{f.label ?? shortAddress(f.wallet)}</span>
                  <span className="label truncate text-[11px] text-muted">{shortAddress(f.wallet)}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className={`mt-auto flex items-center gap-2 border-t border-line pt-3 ${collapsed ? "lg:flex-col" : ""}`}>
        <Avatar text={wallet} size={34} tone="brand" />
        <span className={`flex min-w-0 flex-1 flex-col ${label}`}>
          <span className="body truncate text-[14px] leading-tight text-ink">Your wallet</span>
          <span className="label truncate text-[11px] text-muted">{shortAddress(wallet)}</span>
        </span>
        <button type="button" className="su-iconbtn su-btn-ghost su-iconbtn-sm" onClick={onSignOut} aria-label="Sign out" title="Sign out">
          <Icon name="log-out" size={16} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Desktop sidebar: full or icon rail. */}
      <aside className={`sticky top-0 hidden h-screen shrink-0 border-r border-line bg-raised transition-[width] duration-200 motion-reduce:transition-none lg:block ${collapsed ? "w-[68px]" : "w-64"}`}>
        {sidebar}
      </aside>

      {/* Phone drawer. */}
      <div className="lg:hidden" inert={!mobileOpen}>
        <div aria-hidden onClick={() => setMobileOpen(false)} className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 ${mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"}`} />
        <aside
          aria-label="Dashboard menu"
          className={`fixed top-0 bottom-0 left-0 z-50 w-[min(288px,85vw)] border-r border-line bg-raised transition-transform duration-300 ease-out motion-reduce:transition-none ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
        >
          {sidebar}
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-[clamp(12px,3vw,24px)] backdrop-blur">
          <button
            type="button"
            className="su-iconbtn su-btn-ghost su-iconbtn-md"
            aria-label="Toggle sidebar"
            onClick={() => (window.matchMedia("(min-width: 1024px)").matches ? setCollapsed(!collapsed) : setMobileOpen(true))}
          >
            <Icon name="panel-left" size={18} />
          </button>
          <span aria-hidden className="h-5 w-px bg-line" />
          <div className="flex min-w-0 flex-col">
            <span className="title truncate leading-tight">{current === "overview" ? "Welcome back" : title}</span>
            <span className="label truncate text-[11px] text-muted">{current === "overview" ? `Wallet ${shortAddress(wallet)}` : "Dashboard"}</span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" onClick={onCheck} className="su-btn su-btn-secondary su-btn-sm hidden sm:inline-flex">
              <Icon name="search" size={16} />
              Check a token
            </button>
            <button type="button" onClick={onCheck} className="su-iconbtn su-btn-ghost su-iconbtn-md sm:hidden" aria-label="Check a token">
              <Icon name="search" size={18} />
            </button>
            <button type="button" className="su-iconbtn su-btn-ghost su-iconbtn-md" aria-label="Switch between light and dark theme" onClick={toggleTheme}>
              <span className="hidden dark:inline-flex">
                <Icon name="sun" />
              </span>
              <span className="inline-flex dark:hidden">
                <Icon name="moon" />
              </span>
            </button>
          </div>
        </header>
        <main className="flex min-w-0 flex-1 flex-col gap-4 p-[clamp(12px,3vw,24px)]">{children}</main>
      </div>
    </div>
  );
}
