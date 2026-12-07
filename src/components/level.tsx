import type { Level } from "@/lib/levels";
import { Icon, type IconName } from "./icon";

export const LEVEL_META: Record<Level, { label: string; icon: IconName; meaning: string }> = {
  strong: { label: "Strong evidence", icon: "circle-check", meaning: "Reviewers usually accept this on its own." },
  supports: { label: "Supports your claim", icon: "plus", meaning: "Helpful, but not enough alone." },
  against: { label: "Works against your claim", icon: "triangle-alert", meaning: "Expect reviewers to ask about this." },
  check: { label: "Needs checking", icon: "circle-help", meaning: "We can’t tell yet. Look into it before you submit." },
};

// Always an icon plus a word; with iconOnly the word moves to aria-label and title.
export function LevelChip({ level, label, iconOnly }: { level: Level; label?: string; iconOnly?: boolean }) {
  const meta = LEVEL_META[level];
  const text = label ?? meta.label;
  return (
    <span className={`ck-level ck-level-${level}`} title={iconOnly ? text : undefined} aria-label={iconOnly ? text : undefined} role={iconOnly ? "img" : undefined}>
      <Icon name={meta.icon} size={16} />
      {!iconOnly && text}
    </span>
  );
}
