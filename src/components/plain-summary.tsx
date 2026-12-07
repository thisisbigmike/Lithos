import type { EvidenceReport } from "@/lib/evidence";
import { inShort, overallRating, safetyChecks, type CheckStatus, type SafetyCheck } from "@/lib/plain";
import { Icon, type IconName } from "./icon";

// The plain-language layer of the report: a traffic-light rating, a few
// sentences anyone can follow, and a yes/no safety checklist.

const RATING_TONE = { ok: "strong", careful: "check", danger: "against", unknown: "check" } as const;
const RATING_ICON: Record<keyof typeof RATING_TONE, IconName> = { ok: "shield-check", careful: "circle-help", danger: "triangle-alert", unknown: "circle-help" };

export function RatingCard({ report }: { report: EvidenceReport }) {
  const checks = safetyChecks(report);
  const rating = overallRating(report, checks);
  const lines = inShort(report, checks);
  const tone = RATING_TONE[rating.level];
  return (
    <section aria-labelledby="ck-rating" className="grid grid-cols-1 overflow-hidden rounded-[var(--radius-md)] border border-line lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className={`ck-verdict ck-verdict-${tone} gap-3 rounded-none p-[clamp(20px,3vw,32px)]`}>
        <p className="label m-0 flex items-center gap-1.5">
          <Icon name={RATING_ICON[rating.level]} size={16} />
          Our take
        </p>
        <h2 id="ck-rating" className="ck-verdict-title m-0 text-[clamp(28px,2.4vw+18px,44px)]">
          {rating.title}
        </h2>
        <p className="ck-verdict-text">{rating.text}</p>
      </div>
      <div className="flex flex-col gap-3 bg-raised p-[clamp(20px,3vw,32px)]">
        <p className="caption m-0 text-muted">In short</p>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {lines.map((l) => (
            <li key={l} className="body flex gap-2.5">
              <span aria-hidden className={`mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full ${l.startsWith("Watch out") ? "bg-ev-against" : "bg-ink"}`} />
              <span className={l.startsWith("Watch out") ? "font-semibold" : undefined}>{l}</span>
            </li>
          ))}
        </ul>
        <p className="ck-help m-0">Not financial advice. A token with no red flags can still lose value.</p>
      </div>
    </section>
  );
}

const STATUS: Record<CheckStatus, { icon: IconName; tone: string; label: string }> = {
  pass: { icon: "check", tone: "strong", label: "Yes" },
  warn: { icon: "circle-help", tone: "check", label: "Partly" },
  fail: { icon: "x", tone: "against", label: "No" },
  unknown: { icon: "minus", tone: "check", label: "Unknown" },
};

export function SafetyChecklist({ report }: { report: EvidenceReport }) {
  const checks = safetyChecks(report);
  // Problems first, so the eye lands on them.
  const order: CheckStatus[] = ["fail", "warn", "pass", "unknown"];
  const sorted = [...checks].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2">
      {sorted.map((c) => (
        <CheckRow key={c.id} check={c} />
      ))}
    </ul>
  );
}

function CheckRow({ check }: { check: SafetyCheck }) {
  const s = STATUS[check.status];
  return (
    <li className={`flex min-w-0 items-start gap-3 rounded-[var(--radius-md)] border p-4 ${check.status === "fail" ? "border-[var(--ev-against)] bg-ev-against-soft" : "border-line bg-raised"}`}>
      <span className={`ck-level ck-level-${s.tone} h-8 w-8 shrink-0 justify-center p-0`} aria-hidden>
        <Icon name={s.icon} size={18} />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="title m-0">
          {check.label}
          <span className="sr-only">: {s.label}.</span>
        </p>
        <p className="body m-0 text-muted">{check.detail}</p>
      </div>
    </li>
  );
}

export const REPORT_SECTIONS = [
  ["summary", "Summary"],
  ["safety", "Safety"],
  ["market", "Market"],
  ["data", "Data check"],
  ["developer", "Developer"],
  ["holders", "Holders"],
] as const;

// Jump links to each part of the report; stays under the site nav while scrolling.
export function SectionNav() {
  return (
    <nav aria-label="Report sections" className="sticky top-[76px] z-20 -mx-1 flex gap-1 overflow-x-auto rounded-full border border-line bg-raised/95 p-1 backdrop-blur">
      {REPORT_SECTIONS.map(([id, label]) => (
        <a key={id} href={`#${id}`} className="inline-flex h-8 shrink-0 items-center rounded-full px-3.5 whitespace-nowrap text-muted no-underline [font:var(--text-label)] hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] hover:text-ink">
          {label}
        </a>
      ))}
    </nav>
  );
}

// A report section with a plain heading and one line on why it matters.
export function ReportSection({ id, title, lead, aside, children }: { id: string; title: string; lead: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className="flex scroll-mt-[136px] flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex max-w-[70ch] flex-col gap-1">
          <h2 id={`${id}-title`} className="heading-2 m-0">
            {title}
          </h2>
          <p className="body m-0 text-muted">{lead}</p>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

// Extra detail folded away so the first read stays short.
export function MoreDetail({ label, children, open = false }: { label: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="group flex flex-col gap-4" open={open}>
      <summary className="su-btn su-btn-ghost su-btn-sm w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <Icon name="chevron-right" size={16} className="transition-transform group-open:rotate-90" />
        {label}
      </summary>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </details>
  );
}
