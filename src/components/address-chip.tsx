"use client";

import { solscanUrl, type ExplorerKind } from "@/lib/explorer";
import { ExplorerLink } from "./explorer-link";
import { shortAddress } from "@/lib/format";
import { Icon } from "./icon";
import { useToast } from "./toast";

type Props = {
  address: string;
  // What the address is, for button labels: "token address", "developer wallet".
  name?: string;
  copy?: boolean;
  explorer?: ExplorerKind;
};

export function AddressChip({ address, name = "address", copy = true, explorer }: Props) {
  const toast = useToast();

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(address);
      toast({ title: "Copied", message: `${shortAddress(address)} is on your clipboard.` });
    } catch {
      toast({ title: "Couldn’t copy", message: "Your browser blocked the clipboard. Select the address and copy it instead." });
    }
  }

  return (
    <span className="ck-addr" title={address}>
      {shortAddress(address)}
      {copy && (
        <button type="button" className="ck-addr-btn" aria-label={`Copy ${name}`} onClick={onCopy}>
          <Icon name="copy" size={16} />
        </button>
      )}
      {explorer && (
        <ExplorerLink className="ck-addr-btn" href={solscanUrl(explorer, address)} aria-label={`Open ${name} on Solscan`}>
          <Icon name="external-link" size={16} />
        </ExplorerLink>
      )}
    </span>
  );
}
