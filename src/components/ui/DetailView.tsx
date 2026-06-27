import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Panel } from './Panel';
import { Avatar } from '../icons';

export interface DetailField {
  label: ReactNode;
  value: ReactNode;
  /** Optional leading icon (tinted to the role accent). */
  icon?: ReactNode;
}
export interface DetailSection {
  title?: string;
  fields: DetailField[];
}

interface DetailViewProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  avatar?: { name: string; src?: string | null };
  /** Pills/badges shown under the name in the hero. */
  badge?: ReactNode;
  sections: DetailSection[];
  /** Right-aligned header actions (edit, deactivate…). */
  actions?: ReactNode;
  /** Extra content rendered under the panel (e.g. a related list/roster). */
  children?: ReactNode;
}

/**
 * DetailView — a reusable, calm "record detail" page: a clean header (avatar +
 * name + badges) over a Panel, with fields laid out as an airy key–value list.
 * Generic — use for any entity (user, student, invoice…).
 */
export function DetailView({ title, subtitle, onBack, avatar, badge, sections, actions, children }: DetailViewProps) {
  return (
    <div data-route="detail" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex items-center gap-3 pt-6 pb-5">
        <button type="button" onClick={onBack} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 items-center gap-1.5 rounded-xl border t-border px-3 text-[13px] font-medium transition">
          <ChevronLeft size={17} /> Retour
        </button>
        <div className="flex-1" />
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </section>

      <Panel className="mx-auto max-w-2xl" padding="none">
        {/* Header — clean and soft */}
        <div className="flex items-center gap-4 px-6 pt-6 pb-5">
          <div className="shrink-0 rounded-full ring-2" style={{ ['--tw-ring-color' as string]: 'color-mix(in srgb, var(--role) 18%, transparent)' }}>
            {avatar?.src ? (
              <img src={avatar.src} alt={avatar.name} className="h-12 w-12 rounded-full object-cover" />
            ) : (
              <Avatar name={avatar?.name ?? title} size={48} />
            )}
          </div>
          <div className="min-w-0">
            <div className="t-text truncate text-[17px] font-semibold tracking-[-0.01em]">{avatar?.name ?? title}</div>
            {subtitle && <div className="t-text-3 truncate text-[12.5px]">{subtitle}</div>}
            {badge && <div className="mt-2 flex flex-wrap items-center gap-1.5">{badge}</div>}
          </div>
        </div>

        {/* Sections — airy key/value, no boxed cells */}
        {sections.map((sec, i) => (
          <div key={i} className="border-t t-border px-6 py-5">
            {sec.title && (
              <div className="t-text-3 mb-3.5 text-[10.5px] font-semibold tracking-[0.13em] uppercase">{sec.title}</div>
            )}
            <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              {sec.fields.map((f, j) => {
                const empty = f.value === null || f.value === undefined || f.value === '';
                return (
                  <div key={j} className="min-w-0">
                    <dt className="t-text-3 flex items-center gap-1.5 text-[11px] font-medium">
                      {f.icon && <span className="t-text-3 shrink-0 opacity-70">{f.icon}</span>}
                      <span className="truncate">{f.label}</span>
                    </dt>
                    <dd className={`mt-1 text-[13.5px] ${empty ? 't-text-3' : 't-text'}`}>{empty ? '—' : f.value}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </Panel>
      {children && <div className="mx-auto mt-6 max-w-2xl">{children}</div>}
    </div>
  );
}
