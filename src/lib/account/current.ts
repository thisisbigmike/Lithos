import "server-only";
import { connection } from "next/server";
import { jsonError, serverError } from "../kits/api";
import { sessionAddress } from "../session";
import type { Account } from "./model";
import { accountStore } from "./store";

// The signed-in wallet's account, created on first use. Wallet sign-in sets the
// session; Google and email will resolve to the same account through identities.
export async function currentAccount(): Promise<{ account: Account; wallet: string } | null> {
  const wallet = await sessionAddress();
  if (!wallet) return null;
  return { account: await accountStore().forIdentity({ kind: "wallet", value: wallet }), wallet };
}

export async function requireAccount(): Promise<{ account: Account; wallet: string } | { response: Response }> {
  // Per request, never prerendered; outside the try so Next's own signal isn't swallowed.
  await connection();
  try {
    const current = await currentAccount();
    return current ?? { response: jsonError(401, "Sign in with your wallet first.") };
  } catch (e) {
    return { response: serverError(e, "We couldn’t load your account.") };
  }
}
