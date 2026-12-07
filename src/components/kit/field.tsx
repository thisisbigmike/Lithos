import { useId } from "react";
import { Icon } from "../icon";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  multiline?: boolean;
  maxLength?: number;
} & Omit<React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>, "id">;

// Summit text field: mono label, 40px input (or a textarea), hint or error line.
export function Field({ label, hint, error, optional, multiline, ...input }: FieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  const shared = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? msgId : undefined,
    ...input,
  };
  return (
    <div className="su-field">
      <label htmlFor={id} className="su-field-label">
        {label}
        {optional && <span className="text-muted"> (optional)</span>}
      </label>
      {multiline ? (
        <textarea className="su-input h-auto min-h-28 py-2 leading-relaxed" rows={4} {...(shared as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} />
      ) : (
        <input className="su-input" {...(shared as React.InputHTMLAttributes<HTMLInputElement>)} />
      )}
      {error ? (
        <p id={msgId} className="su-field-msg su-field-msg-error">
          <Icon name="triangle-alert" size={16} />
          {error}
        </p>
      ) : (
        hint && (
          <p id={msgId} className="su-field-msg">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
