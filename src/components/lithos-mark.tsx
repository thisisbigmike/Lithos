// The Lithos mark: a black touchstone with a lime streak rubbed across it, the
// line a tester draws gold on to see whether it's real. The stone stays black in
// both themes (lime never sits on white); a faint rim keeps it visible on black.
// Inside a `group`, hovering redraws the streak. The favicon and app icons in
// src/app are drawn from the same shapes.
export function LithosMark({ size = 32 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 256 256" className="shrink-0 overflow-visible">
      <path
        d="M64 48C100 36 170 34 206 50C236 64 244 118 238 164C232 206 196 222 128 222C60 222 24 208 18 166C12 120 30 62 64 48Z"
        fill="#000000"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="8"
      />
      <path
        d="M76 174L166 141"
        pathLength={1}
        className="ck-streak"
        fill="none"
        stroke="#ccff00"
        strokeWidth="30"
        strokeLinecap="round"
        style={{ filter: "drop-shadow(0 0 4px #ccff00)" }}
      />
    </svg>
  );
}
