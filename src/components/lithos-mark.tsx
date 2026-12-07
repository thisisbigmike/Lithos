// The Lithos mark: a black touchstone with a lime streak across it, the line a
// tester rubs gold on to see whether it's real. The stone stays black in both
// themes (lime never sits on white); a faint rim keeps it visible on black.
// Inside a `group`, hovering redraws the streak.
export function LithosMark({ size = 32 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 32 32" className="shrink-0 overflow-visible">
      <path
        d="M7 8.5C10 3.8 21.5 3 25.8 6.8 30 10.5 29.6 22.6 24.6 26 19.4 29.5 8.6 28.6 5.2 22.6 2.9 18.4 4.6 12.3 7 8.5Z"
        fill="#000000"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1"
      />
      <path
        d="M9.5 20.5C13.5 17.6 17.8 14.6 23 11"
        pathLength={1}
        className="ck-streak"
        fill="none"
        stroke="#ccff00"
        strokeWidth="3"
        strokeLinecap="round"
        style={{ filter: "drop-shadow(0 0 4px #ccff00)" }}
      />
    </svg>
  );
}
