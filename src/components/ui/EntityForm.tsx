import { useState, useId, type ReactNode } from 'react';
import { Loader2, Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AuthField } from '../../features/auth/AuthField';
import { FormSelect, type FormSelectOption } from './FormSelect';
import { TimePicker } from './TimePicker';
import { DatePicker } from './DatePicker';
import { ImagePicker } from './ImagePicker';
import { Toast, type ToastType } from './Toast';
import { ApiError } from '../../lib/api';

/* ---------------------------------------------------------------------------
   EntityForm — one reusable form for every create/edit screen.

   Describe the fields declaratively; it renders them with the shared controls
   (AuthField, FormSelect, DatePicker, ImagePicker, textarea), wires the gold
   submit / outline cancel, shows a toast, and maps DRF field errors back onto
   the inputs. `onSubmit` does the API call (and throws ApiError on failure).
--------------------------------------------------------------------------- */

export type FieldValue = string | File | null | unknown[];
export type FormValues = Record<string, FieldValue>;

export type EntityField =
  | { kind: 'text' | 'email' | 'tel' | 'url' | 'password' | 'number'; name: string; label: string; placeholder?: string; icon: LucideIcon; required?: boolean; minLength?: number }
  | { kind: 'select'; name: string; label: string; options: FormSelectOption[]; placeholder?: string; required?: boolean; disabled?: boolean; searchable?: boolean }
  | { kind: 'date'; name: string; label: string; max?: string; min?: string; required?: boolean }
  | { kind: 'time'; name: string; label: string; placeholder?: string; required?: boolean; step?: number }
  | { kind: 'textarea'; name: string; label: string; placeholder?: string; rows?: number }
  | { kind: 'image'; name: string; label?: string; hint?: string; shape?: 'circle' | 'rounded'; previewUrl?: string | null }
  | { kind: 'custom'; name: string; render: (ctx: { values: FormValues; set: (name: string, v: FieldValue) => void; errors: Record<string, string> }) => ReactNode }
  | { kind: 'info'; name: string; render: () => ReactNode };

/** A single field (full width) or an array of fields (rendered as a grid row). */
export type EntityRow = EntityField | EntityField[];

interface EntityFormProps {
  rows: EntityRow[];
  initial?: FormValues;
  submitLabel?: string;
  cancelLabel?: string;
  onCancel: () => void;
  onSubmit: (values: FormValues) => Promise<void>;
  /** Called after a successful submit (close, reload, reset…). */
  onSuccess?: () => void;
  successMessage?: string;
  /** Client-side guard; return an error message to block submit. */
  validate?: (values: FormValues) => string | null;
  className?: string;
}

const textareaStyle = {
  backgroundColor: 'var(--scholia-surface)', border: '1px solid var(--scholia-border)',
  borderRadius: 'var(--radius-xl)', color: 'var(--scholia-ink-900)',
} as const;
const fieldLabel = 'mb-2 block text-[10px] font-black tracking-[0.14em] uppercase';

function flatten(rows: EntityRow[]): EntityField[] {
  return rows.flatMap((r) => (Array.isArray(r) ? r : [r]));
}

export function EntityForm({
  rows, initial, submitLabel = 'Enregistrer', cancelLabel = 'Annuler',
  onCancel, onSubmit, onSuccess, successMessage = 'Enregistré.', validate, className = '',
}: EntityFormProps) {
  const [values, setValues] = useState<FormValues>(() => {
    const v: FormValues = {};
    for (const f of flatten(rows)) {
      if (f.kind === 'info') continue;
      v[f.name] = initial?.[f.name] ?? (f.kind === 'image' ? null : '');
    }
    return { ...v, ...initial };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const formId = useId().replace(/:/g, '');
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const set = (name: string, v: FieldValue) => {
    setValues((p) => ({ ...p, [name]: v }));
    setErrors((p) => (p[name] ? { ...p, [name]: '' } : p));
  };
  const str = (name: string) => (typeof values[name] === 'string' ? (values[name] as string) : '');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = validate?.(values);
    if (msg) { fire('warning', msg); return; }
    setLoading(true);
    try {
      await onSubmit(values);
      fire('success', successMessage);
      setTimeout(() => onSuccess?.(), 500);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        fire('error', err.firstMessage);
      } else {
        fire('error', (err as Error).message);
      }
    } finally {
      setLoading(false);
    }
  };

  const renderField = (f: EntityField) => {
    switch (f.kind) {
      case 'select':
        return <FormSelect key={f.name} label={f.label} required={f.required} disabled={f.disabled} placeholder={f.placeholder} value={str(f.name)} onChange={(v) => set(f.name, v)} options={f.options} searchable={f.searchable} />;
      case 'date':
        return <DatePicker key={f.name} label={f.label} max={f.max} min={f.min} required={f.required} value={str(f.name)} onChange={(v) => set(f.name, v)} error={errors[f.name]} />;
      case 'time':
        return <TimePicker key={f.name} label={f.label} placeholder={f.placeholder} required={f.required} step={f.step} value={str(f.name)} onChange={(v) => set(f.name, v)} />;
      case 'textarea':
        return (
          <div key={f.name}>
            <label htmlFor={f.name} className={fieldLabel} style={{ color: 'var(--scholia-ink-400)' }}>{f.label}</label>
            <textarea id={f.name} rows={f.rows ?? 3} placeholder={f.placeholder} value={str(f.name)} onChange={(e) => set(f.name, e.target.value)}
              className="w-full resize-none px-4 py-3 text-[13px] font-medium outline-none" style={textareaStyle} />
          </div>
        );
      case 'image':
        return <ImagePicker key={f.name} label={f.label} hint={f.hint} shape={f.shape} previewUrl={f.previewUrl} value={(values[f.name] as File | null) ?? null} onChange={(file) => set(f.name, file)} />;
      case 'custom':
        return <div key={f.name}>{f.render({ values, set, errors })}</div>;
      case 'info':
        return <div key={f.name}>{f.render()}</div>;
      default:
        return (
          <AuthField
            key={f.name}
            id={f.name}
            label={f.label}
            type={f.kind === 'text' ? 'text' : f.kind}
            placeholder={f.placeholder ?? ''}
            icon={f.icon}
            value={str(f.name)}
            onChange={(e) => set(f.name, e.target.value)}
            error={errors[f.name]}
            minLength={f.minLength}
            required={f.required}
            autoComplete="off"
            name={`f_${f.name}_${formId}`}
          />
        );
    }
  };

  return (
    <form onSubmit={submit} autoComplete="off" className={`space-y-5 ${className}`}>
      {rows.map((row, i) =>
        Array.isArray(row) ? (
          <div key={i} className={`grid gap-3 ${row.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {row.map(renderField)}
          </div>
        ) : (
          renderField(row)
        ),
      )}

      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center justify-center px-5 py-4 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-95"
          style={{ background: 'var(--scholia-ink-50)', border: '1px solid var(--scholia-border)', borderRadius: 'var(--radius-xl)', color: 'var(--scholia-ink-600)' }}
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex flex-1 items-center justify-center gap-2.5 py-4 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          style={{ background: 'var(--gold)', color: '#FFFFFF', borderRadius: 'var(--radius-xl)', boxShadow: '0 8px 24px -6px rgba(212,168,67,0.40), 0 2px 6px -2px rgba(212,168,67,0.20)' }}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="h-3.5 w-3.5" />{submitLabel}</>}
        </button>
      </div>

      <div className="fixed top-4 right-4 z-[200]">
        {toast && <Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}
      </div>
    </form>
  );
}
