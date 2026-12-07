// Progress through a multi-step flow. Finished steps are links when onStep is given.
export function Stepper({ steps, current, onStep }: { steps: string[]; current: number; onStep?: (step: number) => void }) {
  return (
    <ol className="ck-stepper" aria-label="Kit progress">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const content = (
          <>
            <span className="ck-step-num">{n}</span>
            <span className="ck-step-label">{label}</span>
          </>
        );
        return (
          <li key={label} className={`ck-step${done ? " ck-step-done" : ""}`} aria-current={n === current ? "step" : undefined}>
            {done && onStep ? (
              <button type="button" className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-inherit" style={{ font: "inherit" }} onClick={() => onStep(n)}>
                {content}
              </button>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ol>
  );
}
