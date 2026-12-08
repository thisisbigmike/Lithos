"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_EXPLORER, EXPLORERS, isExplorer, rewriteExplorerUrl, type Explorer } from "@/lib/explorer";

// The explorer picked in Settings, kept on this device so every link can use it
// without loading the account. The account holds the saved choice; signing in
// copies it here.
const KEY = "lithos:explorer";
const listeners = new Set<() => void>();

function read(): Explorer {
  try {
    const v = localStorage.getItem(KEY);
    return isExplorer(v) ? v : DEFAULT_EXPLORER;
  } catch {
    return DEFAULT_EXPLORER;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function setExplorerPreference(explorer: Explorer) {
  try {
    localStorage.setItem(KEY, explorer);
  } catch {
    // Storage blocked: links stay on the default explorer.
  }
  listeners.forEach((l) => l());
}

// Server render and first paint use the default, so hydration matches.
export function useExplorer(): Explorer {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_EXPLORER);
}

type Props = {
  // A Solscan link; it opens on the user's explorer instead.
  href: string;
  // Link text. "Solscan" in it becomes the chosen explorer's name.
  label?: string;
  children?: ReactNode;
  className?: string;
  "aria-label"?: string;
};

export function ExplorerLink({ href, label, children, className, "aria-label": ariaLabel }: Props) {
  const explorer = useExplorer();
  const name = EXPLORERS[explorer];
  return (
    <a href={rewriteExplorerUrl(href, explorer)} target="_blank" rel="noopener noreferrer" className={className} aria-label={ariaLabel?.replace("Solscan", name)}>
      {children ?? label?.replace("Solscan", name)}
    </a>
  );
}
