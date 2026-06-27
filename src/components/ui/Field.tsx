import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  hint?: string;
}

/** Labelled text input with inline error — the building block for the auth forms. */
export function Field({
  label,
  value,
  onChange,
  error,
  required,
  hint,
  className = '',
  ...rest
}: FieldProps) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="t-text-2 text-[12.5px] font-medium">
        {label}
        {required && <span style={{ color: 'var(--rose)' }}> *</span>}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        className="t-text placeholder:t-text-3 h-10 rounded-xl border px-3.5 text-[13px] outline-none transition focus:ring-2"
        style={{
          background: 'var(--surface)',
          borderColor: error ? 'var(--rose)' : 'var(--border)',
        }}
        {...rest}
      />
      {hint && !error && <span className="t-text-3 text-[11px]">{hint}</span>}
      {error && (
        <span className="text-[11px] font-medium" style={{ color: 'var(--rose)' }}>
          {error}
        </span>
      )}
    </div>
  );
}
