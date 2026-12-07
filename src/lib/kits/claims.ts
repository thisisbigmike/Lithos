import "server-only";
import type { Kit, SupportTotals } from "./model";
import { kitStore } from "./store";
import { supportTotals } from "./support";

export type Claim = { kit: Kit; totals: SupportTotals; supportOpen: boolean };

// Every recorded kit for a token, oldest claim first, with its holder support.
export async function claimsFor(mint: string): Promise<Claim[]> {
  const store = kitStore();
  const kits = await store.listRecordedByMint(mint);
  const claims = await Promise.all(
    kits.map(async (kit) => {
      const [snapshot, t] = await Promise.all([store.getSnapshot(kit.id), store.endorsementTotals(kit.id)]);
      return { kit, totals: supportTotals(t.signers, t.amountRaw, snapshot?.supplyRaw ?? null), supportOpen: snapshot !== null };
    }),
  );
  return claims.sort((a, b) => (a.kit.recordedAt ?? "").localeCompare(b.kit.recordedAt ?? ""));
}
