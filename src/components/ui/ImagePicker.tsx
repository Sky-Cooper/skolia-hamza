import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface ImagePickerProps {
  label?: string;
  hint?: string;
  value: File | null;
  onChange: (file: File | null) => void;
  /** Existing image URL to show when no new file is picked. */
  previewUrl?: string | null;
  shape?: 'circle' | 'rounded';
}

/** Reusable avatar/logo file picker (branded dashed tile). */
export function ImagePicker({ label = 'Photo', hint, value, onChange, previewUrl, shape = 'circle' }: ImagePickerProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  useEffect(() => () => { if (localPreview) URL.revokeObjectURL(localPreview); }, [localPreview]);

  const shown = localPreview ?? previewUrl ?? null;
  const radius = shape === 'circle' ? 'rounded-full' : 'rounded-lg';

  return (
    <div>
      {label && (
        <p className="mb-2 block text-[10px] font-black tracking-[0.14em] uppercase" style={{ color: 'var(--scholia-ink-400)' }}>
          {label}
        </p>
      )}
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="flex w-full items-center gap-4 px-4 py-3 transition-all"
        style={{ backgroundColor: 'var(--scholia-ink-50)', border: '1px dashed var(--scholia-border)', borderRadius: 'var(--radius-xl)' }}
      >
        {shown ? (
          <img src={shown} alt="" className={`h-10 w-10 shrink-0 object-cover ${radius}`} />
        ) : (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center ${radius}`} style={{ background: 'var(--scholia-border)' }}>
            <ImageIcon className="h-5 w-5" style={{ color: 'var(--scholia-ink-400)' }} />
          </div>
        )}
        <div className="min-w-0 text-left">
          <p className="truncate text-[12px] font-semibold" style={{ color: 'var(--scholia-ink-700)' }}>
            {value ? value.name : shown ? 'Changer l’image' : 'Choisir une image'}
          </p>
          <p className="text-[10px]" style={{ color: 'var(--scholia-ink-400)' }}>{hint ?? 'PNG, JPG — max 2 Mo'}</p>
        </div>
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          if (f) setLocalPreview(URL.createObjectURL(f));
          onChange(f);
        }}
      />
    </div>
  );
}
