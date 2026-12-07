"use client";

import { useState } from "react";
import { Icon } from "./icon";

export function Faq({ items }: { items: [question: string, answer: string][] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="grid items-start gap-x-12 lg:grid-cols-2">
      {items.map(([q, a], i) => {
        const isOpen = open === i;
        const panelId = `faq-${i}`;
        return (
          <div key={q} className="border-t border-line">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? -1 : i)}
              className="title m-0 flex min-h-11 w-full cursor-pointer items-start justify-between gap-4 border-0 bg-transparent py-5 text-left text-ink"
            >
              {q}
              <span className={`mt-0.5 transition-transform duration-150 ${isOpen ? "rotate-45" : ""}`}>
                <Icon name="plus" />
              </span>
            </button>
            {isOpen && (
              <p id={panelId} className="body m-0 pr-10 pb-5 text-muted">
                {a}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
