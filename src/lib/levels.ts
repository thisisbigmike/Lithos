// Evidence levels and verdicts, shared by the data layer and the UI.
// A verdict uses the same keys: strong / some (supports) / mixed (against) / not enough (check).
export type Level = "strong" | "supports" | "against" | "check";
export type Verdict = Level;

// Display order for evidence cards: warnings first, then the strongest support.
export const LEVEL_ORDER: Level[] = ["against", "strong", "supports", "check"];

export type LevelCounts = Record<Level, number>;

export function countLevels(levels: Level[]): LevelCounts {
  const counts: LevelCounts = { strong: 0, supports: 0, against: 0, check: 0 };
  for (const l of levels) counts[l]++;
  return counts;
}
