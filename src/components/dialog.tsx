"use client";

import { useEffect, useId, useRef } from "react";
import { Icon } from "./icon";

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

// Modal dialog on a scrim: focus moves inside and stays there, Esc and the
// scrim close it, and focus returns to whatever opened it.
export function Dialog({
  eyebrow,
  title,
  onClose,
  children,
}: {
  eyebrow?: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const box = ref.current!;
    (box.querySelector<HTMLElement>(FOCUSABLE) ?? box).focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, []);

  return (
    <div
      className="su-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={ref} className="su-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="su-dialog-head">
          <div className="su-head">
            {eyebrow && <p className="su-eyebrow">{eyebrow}</p>}
            <h2 id={titleId} className="su-dialog-title">
              {title}
            </h2>
          </div>
          <button type="button" className="su-iconbtn su-btn-ghost su-iconbtn-sm" aria-label="Close" onClick={onClose}>
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function WaitingForWallet({ text = "Approve or cancel the request in your wallet." }: { text?: string }) {
  return (
    <div className="flex items-center gap-4" role="status">
      <Icon name="loader-circle" size={24} className="ck-spin" />
      <p className="body m-0">{text}</p>
    </div>
  );
}
