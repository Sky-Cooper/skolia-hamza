import { useState, type ChangeEvent } from 'react';

/** Icon text field shared by the login and registration forms. */
export function AuthField({
  id, label, type = 'text', placeholder, icon: Icon, value, onChange,
  required, autoComplete, minLength, error, name,
}: {
  id: string;
  label: string;
  type?: string;
  placeholder: string;
  icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  autoComplete?: string;
  minLength?: number;
  error?: string;
  name?: string;
}) {
  const [focused, setFocused] = useState(false);
  const borderColor = error
    ? 'var(--color-danger)'
    : focused
      ? 'var(--skolia-navy)'
      : 'var(--scholia-border)';

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-[10px] font-black tracking-[0.14em] uppercase"
        style={{ color: error ? 'var(--color-danger)' : 'var(--scholia-ink-400)' }}
      >
        {label}
      </label>
      <div className="relative">
        <Icon
          className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 transition-colors"
          style={{ color: error ? 'var(--color-danger)' : focused ? 'var(--skolia-navy)' : 'var(--scholia-ink-300)' }}
        />
        <input
          id={id} name={name} type={type} placeholder={placeholder} autoComplete={autoComplete}
          value={value} onChange={onChange} required={required} minLength={minLength}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          className="w-full py-3.5 pr-4 pl-11 text-[13px] font-medium outline-none transition-all"
          style={{
            backgroundColor: 'var(--scholia-surface)',
            border: `1px solid ${borderColor}`,
            borderRadius: 'var(--radius-xl)',
            color: 'var(--scholia-ink-900)',
            boxShadow: focused ? '0 0 0 3px rgba(10,31,63,0.07)' : 'none',
          }}
        />
      </div>
      {error && (
        <p className="mt-1.5 text-[11px] font-semibold" style={{ color: 'var(--color-danger)' }}>
          {error}
        </p>
      )}
    </div>
  );
}
