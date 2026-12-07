import { Icon } from "./icon";

export type ProgressState = "pending" | "active" | "done" | "skipped" | "error";

const STATE_TEXT: Record<ProgressState, string> = {
  pending: "Waiting",
  active: "In progress",
  done: "Done",
  skipped: "Not available",
  error: "Failed",
};

export function ProgressList({ steps }: { steps: { label: string; state: ProgressState }[] }) {
  return (
    <ol className="ck-progress" aria-live="polite">
      {steps.map((s) => (
        <li key={s.label} data-state={s.state === "skipped" ? "done" : s.state}>
          {s.state === "done" && <Icon name="circle-check" label={STATE_TEXT.done} className="text-ev-strong" />}
          {s.state === "active" && <Icon name="loader-circle" label={STATE_TEXT.active} className="ck-spin" />}
          {s.state === "pending" && <Icon name="clock" label={STATE_TEXT.pending} />}
          {s.state === "skipped" && <Icon name="minus" label={STATE_TEXT.skipped} />}
          {s.state === "error" && <Icon name="circle-x" label={STATE_TEXT.error} className="text-ev-against" />}
          <span className="flex-1">{s.label}</span>
          {(s.state === "skipped" || s.state === "error") && <span className="label text-muted">{STATE_TEXT[s.state]}</span>}
        </li>
      ))}
    </ol>
  );
}
