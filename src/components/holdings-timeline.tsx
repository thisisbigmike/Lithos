import type { DeveloperExit } from "@/lib/evidence";
import { compact, formatDate, plural } from "@/lib/format";
import { holdingsPath } from "@/lib/timeline";

const DAY_MS = 86_400_000;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const X0 = 40;
const X1 = 700;
const Y_TOP = 30;
const Y_BOTTOM = 190;

function tick(t: number): string {
  const d = new Date(t);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

// A rounded top for the y-axis so grid labels read cleanly.
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v) ?? 10 * p;
}

// Step chart of the developer's holdings across the lookback window: sales as
// circles, transfers as squares, the last activity as a dashed line.
export function HoldingsTimeline({ developer, supply, generatedAt }: { developer: DeveloperExit; supply: number | null; generatedAt: string }) {
  if (developer.holdingNow === null) return null;
  const end = Date.parse(generatedAt);
  const start = end - developer.lookbackDays * DAY_MS;
  const toValue = (tokens: number) => (supply ? (tokens / supply) * 100 : tokens);
  const path = holdingsPath(developer.holdingNow, developer.events, start, end).map((p) => ({ ...p, value: toValue(p.value) }));
  const yMax = niceMax(Math.max(...path.map((p) => p.value)));
  const fmt = (v: number) => (supply ? `${Number(v.toFixed(2))}%` : compact(v));
  const x = (t: number) => X0 + ((t - start) / (end - start)) * (X1 - X0);
  const y = (v: number) => Y_BOTTOM - (v / yMax) * (Y_BOTTOM - Y_TOP);

  let line = `M${X0} ${y(path[0].value)}`;
  for (const p of path.slice(1)) line += `H${x(p.t).toFixed(1)}V${y(p.value).toFixed(1)}`;
  line += `H${X1}`;
  const area = `${line}V${Y_BOTTOM}H${X0}Z`;

  const sales = path.filter((p) => p.kind === "sale");
  const transfers = path.filter((p) => p.kind === "transfer-out");
  const last = developer.lastActivity ? Date.parse(developer.lastActivity.at) : null;
  const active = developer.daysInactive !== null && developer.daysInactive < 7;
  const lastX = last !== null && last >= start ? x(last) : null;

  const changes = [plural(sales.length, "sale"), plural(transfers.length, "transfer")].join(" and ");
  const description = [
    `Developer holdings went from ${fmt(path[0].value)} to ${fmt(path.at(-1)!.value)} over the last ${developer.lookbackDays} days, through ${changes}.`,
    developer.lastActivity ? `Last activity ${formatDate(developer.lastActivity.at)}.` : "",
  ].join(" ");

  return (
    <svg viewBox="0 0 720 226" width="100%" role="img" aria-label={description} className="block overflow-visible">
      <g style={{ stroke: "var(--border)", strokeWidth: 1 }}>
        <line x1={X0} x2={X1} y1={Y_TOP} y2={Y_TOP} />
        <line x1={X0} x2={X1} y1={(Y_TOP + Y_BOTTOM) / 2} y2={(Y_TOP + Y_BOTTOM) / 2} />
        <line x1={X0} x2={X1} y1={Y_BOTTOM} y2={Y_BOTTOM} />
      </g>
      <g style={{ fill: "var(--ink-muted)", font: "500 11px var(--font-mono)" }}>
        <text x={0} y={Y_TOP + 4}>{fmt(yMax)}</text>
        <text x={0} y={(Y_TOP + Y_BOTTOM) / 2 + 4}>{fmt(yMax / 2)}</text>
        <text x={0} y={Y_BOTTOM + 4}>{fmt(0)}</text>
        {[0, 1 / 3, 2 / 3, 1].map((f, i) => (
          <text key={f} x={X0 + f * (X1 - X0)} y={216} textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"}>
            {tick(start + f * (end - start))}
          </text>
        ))}
      </g>
      <path d={area} style={{ fill: "var(--ink)", opacity: 0.08 }} />
      <path d={line} style={{ fill: "none", stroke: "var(--ink)", strokeWidth: 2.5, strokeLinejoin: "miter" }} />
      {lastX !== null && !active && (
        <g>
          <line x1={lastX} x2={lastX} y1={18} y2={Y_BOTTOM} style={{ stroke: "var(--ink-muted)", strokeWidth: 1.5, strokeDasharray: "4 4" }} />
          <text x={lastX + 8} y={28} style={{ fill: "var(--ink)", font: "500 11px var(--font-mono)" }}>
            LAST ACTIVITY · {tick(last!)}
          </text>
          {X1 - lastX > 120 && (
            <>
              <path d={`M${lastX + 8} 160h${X1 - lastX - 8}M${lastX + 8} 154v12M${X1} 154v12`} style={{ fill: "none", stroke: "var(--ev-strong)", strokeWidth: 2 }} />
              <text x={(lastX + 8 + X1) / 2} y={148} textAnchor="middle" style={{ fill: "var(--ev-strong)", font: "500 12px var(--font-mono)" }}>
                {developer.daysInactive} DAYS SILENT
              </text>
            </>
          )}
        </g>
      )}
      {lastX !== null && active && (
        <g>
          <line x1={lastX} x2={lastX} y1={18} y2={Y_BOTTOM} style={{ stroke: "var(--ev-against)", strokeWidth: 1.5, strokeDasharray: "4 4" }} />
          <text x={lastX - 8} y={28} textAnchor="end" style={{ fill: "var(--ev-against)", font: "500 11px var(--font-mono)" }}>
            {developer.daysInactive === 0 ? "ACTIVE TODAY" : `ACTIVE ${developer.daysInactive} DAYS AGO`}
          </text>
        </g>
      )}
      <g style={{ fill: "var(--ev-supports)", stroke: "var(--surface-raised)", strokeWidth: 2 }}>
        {/* Several sales can share a second, so the index keeps keys unique. */}
        {sales.map((p, i) => (
          <circle key={`s${p.t}-${i}`} cx={x(p.t)} cy={y(p.value)} r={6} />
        ))}
      </g>
      <g style={{ fill: "var(--ev-check)", stroke: "var(--surface-raised)", strokeWidth: 2 }}>
        {transfers.map((p, i) => (
          <rect key={`t${p.t}-${i}`} x={x(p.t) - 5} y={y(p.value) - 5} width={10} height={10} />
        ))}
      </g>
    </svg>
  );
}
