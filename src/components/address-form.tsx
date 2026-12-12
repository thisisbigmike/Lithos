"use client";

import { isAddress } from "@solana/kit";
import { SAMPLE_HREF } from "@/lib/brand";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "./icon";

// Base58, 32 to 44 characters; isAddress then checks it decodes to 32 bytes.
const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function AddressForm({ showHelp = true }: { showHelp?: boolean }) {
  const router = useRouter();
  const errorId = useId();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  function check(raw: string): boolean {
    const address = raw.trim();
    if (!ADDRESS_RE.test(address) || !isAddress(address)) return false;
    setInvalid(false);
    router.push(`/report/${address}`);
    return true;
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!check(value)) setInvalid(true);
  }

  // Pasting a valid address runs the check straight away: no button press needed.
  // Anything else pastes normally so it can be fixed by hand.
  function onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text");
    if (pasted.trim() && check(pasted)) setValue(pasted.trim());
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2" noValidate>
      <div className="flex flex-wrap gap-2">
        <input
          className="su-input h-[52px] w-auto flex-[1_1_280px] font-mono text-[15px]"
          type="text"
          aria-label="Solana token address"
          placeholder="Paste a Solana token address"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={onPaste}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="su-btn su-btn-primary su-btn-lg h-[52px] flex-[1_0_auto]">
          Check this token
        </button>
      </div>
      {invalid && (
        <div id={errorId} role="alert" className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-ev-against-soft px-4 py-3 text-ink">
          <Icon name="triangle-alert" className="mt-0.5 text-ev-against" />
          <div className="flex flex-col gap-1">
            <p className="title m-0 text-base">That doesn’t look like a Solana token address</p>
            <p className="body m-0">Token addresses are 32 to 44 letters and numbers. Copy it from Solscan, DEX Screener or your wallet.</p>
          </div>
        </div>
      )}
      {showHelp && (
        <p className="ck-help flex flex-wrap items-center gap-x-4 gap-y-1">
          Paste to check. Free, no wallet needed.
          <Link href={SAMPLE_HREF} className="su-link">
            See a sample report
          </Link>
          <Link href="/scan" className="su-link">
            Check several at once
          </Link>
        </p>
      )}
    </form>
  );
}
