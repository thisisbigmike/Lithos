import type { Signal } from "@/lib/evidence";
import { ExplorerLink } from "./explorer-link";
import { LevelChip } from "./level";

// One piece of evidence: its level, what it means, and where to check it.
// Links are omitted on the sample report, whose addresses are made up.
export function EvidenceCard({ signal, linked = true }: { signal: Signal; linked?: boolean }) {
  const { link } = signal;
  const external = link?.href.startsWith("http");
  return (
    <article className="ck-card">
      <LevelChip level={signal.level} />
      <h3 className="ck-card-title">{signal.title}</h3>
      <p className="ck-card-text">{signal.detail}</p>
      <p className="ck-source">
        <span>{signal.source}</span>
        {link &&
          (linked && external ? (
            <ExplorerLink href={link.href} label={link.label} />
          ) : !external ? (
            <a href={link.href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
              {link.label}
            </a>
          ) : (
            <span>{link.label}</span>
          ))}
      </p>
    </article>
  );
}
