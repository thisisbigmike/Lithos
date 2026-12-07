// Reconstructs the developer's holdings over the lookback window from what they
// hold now and the trades and transfers in between, walking backwards in time.

export type HoldingEvent = {
  at: string;
  // Change in the developer's balance, in whole tokens: negative for sales and transfers out.
  delta: number;
  kind: "sale" | "buy" | "transfer-out" | "transfer-in";
};

export type HoldingPoint = { t: number; value: number; kind?: HoldingEvent["kind"] };

export function holdingsPath(nowValue: number, events: HoldingEvent[], start: number, end: number): HoldingPoint[] {
  const inWindow = events
    .map((e) => ({ ...e, t: Date.parse(e.at) }))
    .filter((e) => e.t >= start && e.t <= end)
    .sort((a, b) => a.t - b.t);

  // Balance just after each event, computed from the end backwards. Missing
  // history can make the sum dip below zero, so clamp: balances can't be negative.
  const after: number[] = new Array(inWindow.length);
  let value = nowValue;
  for (let i = inWindow.length - 1; i >= 0; i--) {
    after[i] = value;
    value = Math.max(0, value - inWindow[i].delta);
  }

  return [
    { t: start, value },
    ...inWindow.map((e, i) => ({ t: e.t, value: after[i], kind: e.kind })),
    { t: end, value: nowValue },
  ];
}
