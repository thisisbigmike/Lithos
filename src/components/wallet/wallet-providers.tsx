"use client";

import { SelectedWalletAccountContextProvider } from "@solana/react";
import type { UiWallet } from "@wallet-standard/react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { isExplorer } from "@/lib/explorer";
import { setExplorerPreference } from "../explorer-link";

const STORAGE_KEY = "ck-wallet-account";

// Solana wallets that can sign messages: needed for sign-in and holder support.
function isSolanaWallet(wallet: UiWallet): boolean {
  return wallet.chains.some((c) => c.startsWith("solana:")) && wallet.features.includes("solana:signMessage");
}

const stateSync = {
  getSelectedWallet: () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  storeSelectedWallet: (key: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch {
      // Storage can be blocked; the wallet just won't be remembered.
    }
  },
  deleteSelectedWallet: () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clear.
    }
  },
};

type Session = {
  // The wallet the server has a signed-in session for, or null.
  lead: string | null;
  loading: boolean;
  setLead: (address: string | null) => void;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session>({ lead: null, loading: true, setLead: () => {}, signOut: async () => {} });

export function useSession() {
  return useContext(SessionContext);
}

function SessionProvider({ children }: { children: React.ReactNode }) {
  const [lead, setLead] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    fetch("/api/auth/session")
      .then((r) => r.json() as Promise<{ address: string | null }>)
      .then((s) => live && setLead(s.address))
      .catch(() => {})
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  // Signed in: copy the account's explorer choice to this device for every link.
  useEffect(() => {
    if (!lead) return;
    fetch("/api/account")
      .then((r) => r.json() as Promise<{ account?: { settings?: { explorer?: unknown } } | null }>)
      .then((b) => {
        const explorer = b.account?.settings?.explorer;
        if (isExplorer(explorer)) setExplorerPreference(explorer);
      })
      .catch(() => {});
  }, [lead]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    setLead(null);
  }, []);

  return <SessionContext.Provider value={{ lead, loading, setLead, signOut }}>{children}</SessionContext.Provider>;
}

export function WalletProviders({ children }: { children: React.ReactNode }) {
  return (
    <SelectedWalletAccountContextProvider filterWallets={isSolanaWallet} stateSync={stateSync}>
      <SessionProvider>{children}</SessionProvider>
    </SelectedWalletAccountContextProvider>
  );
}
