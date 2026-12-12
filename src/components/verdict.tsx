import type { LevelCounts, Verdict } from "@/lib/levels";
import { Icon } from "./icon";
import { LEVEL_META } from "./level";

// `short` is the badge text: one line even on the narrowest phone.
export const VERDICT_META: Record<Verdict, { title: string; short: string; text: string }> = {
  strong: { title: "Strong evidence the creator left", short: "Strong evidence", text: "The creator owns none of it and has done nothing for over a month." },
  supports: { title: "Some evidence the creator left", short: "Some evidence", text: "Some signs say the creator left, but reviewers may want more." },
  against: { title: "Mixed evidence: the creator may still be around", short: "Mixed evidence", text: "Some of the evidence says the creator hasn’t left. Look into it before you submit." },
  check: { title: "Not enough evidence yet", short: "Not enough evidence", text: "We couldn’t check enough to tell. See what’s missing below." },
};

export function countText(c: LevelCounts): string {
  return [
    c.strong && `${c.strong} strong`,
    c.supports && `${c.supports} supporting`,
    c.against && `${c.against} against`,
    c.check && `${c.check} to check`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// The solid verdict block at the top of a report. Colour is never the only cue:
// it carries an icon, the level counts and a sentence.
export function VerdictBlock({ verdict, counts }: { verdict: Verdict; counts: LevelCounts }) {
  const meta = VERDICT_META[verdict];
  const summary = countText(counts);
  return (
    <section aria-label="Verdict" className={`ck-verdict ck-verdict-${verdict} gap-3 p-[clamp(20px,3vw,32px)]`}>
      <p className="label m-0 flex items-center gap-1.5">
        <Icon name={LEVEL_META[verdict].icon} size={16} />
        Verdict{summary && ` · ${summary}`}
      </p>
      <h2 className="ck-verdict-title text-[clamp(24px,4vw+12px,48px)]">{meta.title}</h2>
      <p className="ck-verdict-text">{meta.text}</p>
    </section>
  );
}

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return (
    <span className={`ck-badge ck-badge-${verdict} max-w-full self-start`} title={VERDICT_META[verdict].title}>
      <Icon name={LEVEL_META[verdict].icon} size={16} />
      <span aria-hidden>{VERDICT_META[verdict].short}</span>
      <span className="sr-only">{VERDICT_META[verdict].title}</span>
    </span>
  );
}
