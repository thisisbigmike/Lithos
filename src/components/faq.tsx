"use client";

import { useState } from "react";
import { Icon } from "./icon";

// Answers stay mounted so they can slide open and shut: the panel animates its
// grid row from 0fr to 1fr (a height transition that needs no measuring), and
// the text fades and settles in. Closed answers are `inert`, so keyboard and
// screen-reader users skip them.
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

export function Faq({ items }: { items: [question: string, answer: string][] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="grid items-start gap-x-12 lg:grid-cols-2">
      {items.map(([q, a], i) => {
        const isOpen = open === i;
        const panelId = `faq-${i}`;
        return (
          <div key={q} className="group/faq border-t border-line">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? -1 : i)}
              className="title m-0 flex min-h-11 w-full cursor-pointer items-start justify-between gap-4 border-0 bg-transparent py-5 text-left text-ink transition-colors duration-200 hover:text-[color-mix(in_srgb,var(--ink)_75%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus)]"
            >
              {q}
              <span
                aria-hidden
                className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full transition-[transform,background-color,color] duration-500 ${EASE} motion-reduce:transition-none ${
                  isOpen
                    ? "rotate-[135deg] bg-[var(--accent)] text-[var(--on-accent)]"
                    : "group-hover/faq:bg-[color-mix(in_srgb,var(--ink)_9%,transparent)]"
                }`}
              >
                <Icon name="plus" size={18} />
              </span>
            </button>
            <div
              id={panelId}
              role="region"
              aria-label={q}
              inert={!isOpen}
              className={`grid transition-[grid-template-rows] duration-500 ${EASE} motion-reduce:transition-none ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
            >
              <div className="overflow-hidden">
                <p
                  className={`body m-0 pr-10 pb-5 text-muted transition-[opacity,translate] duration-500 ${EASE} motion-reduce:transition-none ${
                    isOpen ? "translate-y-0 opacity-100 delay-75" : "-translate-y-2 opacity-0"
                  }`}
                >
                  {a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
