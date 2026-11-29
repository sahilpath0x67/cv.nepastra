'use client';

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface Base {
  label: string;
  hint?: ReactNode;
  help?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Name used to focus this input from Coach and Review ("field:<name>"). */
  field?: string;
}

export function TextField({ label, hint, help, value, onChange, placeholder, field, type = 'text', autoComplete, inputMode }: Base & {
  type?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'url';
}) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        <span>{label}</span>
        {hint && <span className="field-hint">{hint}</span>}
      </label>
      <input
        id={id}
        aria-describedby={help ? `${id}-help` : undefined}
        className="input"
        data-field={field}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete ?? 'off'}
        inputMode={inputMode}
        spellCheck={type === 'text'}
        onChange={e => onChange(e.target.value)}
      />
      {help && <p className="field-help" id={`${id}-help`}>{help}</p>}
    </div>
  );
}

/** Textarea that grows with its content. */
export function AreaField({ label, hint, help, value, onChange, placeholder, field, minRows = 3 }: Base & { minRows?: number }) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 640)}px`;
  }, [value]);
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        <span>{label}</span>
        {hint && <span className="field-hint">{hint}</span>}
      </label>
      <textarea
        id={id}
        aria-describedby={help ? `${id}-help` : undefined}
        ref={ref}
        className="textarea"
        data-field={field}
        rows={minRows}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
      />
      {help && <p className="field-help" id={`${id}-help`}>{help}</p>}
    </div>
  );
}
