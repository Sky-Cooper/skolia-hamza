import { ROLE_META, type Role } from '../../config/roles';

interface RoleBadgeProps {
  role: Role;
  /** `full` shows the label, `dot` shows just a colored marker + short tag. */
  variant?: 'full' | 'compact';
}

/** Reusable pill that reflects a role's signature color. */
export function RoleBadge({ role, variant = 'full' }: RoleBadgeProps) {
  const meta = ROLE_META[role];
  return (
    <span
      className="num inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] uppercase"
      style={{
        color: meta.color,
        background: `color-mix(in srgb, ${meta.color} 14%, transparent)`,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.color }} />
      {variant === 'full' ? meta.label : meta.short}
    </span>
  );
}
