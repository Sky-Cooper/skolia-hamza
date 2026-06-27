import { useEffect, useRef, useState } from 'react';
import { ROLE_META } from '../../config/roles';
import { Avatar, Icons } from '../icons';
import { useAuth, useNav } from '../../store/uiStore';
import { RoleBadge } from './RoleBadge';

/**
 * Real profile menu for the signed-in user.
 * Reflects the identity + role returned by `/api/auth/me/` and offers logout.
 * (Replaces the demo RoleSwitcher — role is fixed by the backend, not switchable.)
 */
export function ProfileMenu() {
  const { user, role, logout } = useAuth();
  const { setRoute } = useNav();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (!user || !role) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="t-hover ring-focus ml-1 flex items-center gap-2 rounded-xl py-1 pr-1 pl-1 transition sm:pl-2"
      >
        <Avatar name={user.full_name} size={32} />
        <div className="hidden text-left leading-tight sm:block">
          <div className="t-text text-[12px] font-medium">{user.full_name}</div>
          <div className="t-text-3 text-[10.5px]">{ROLE_META[role].label}</div>
        </div>
        <Icons.Chevron size={14} className="t-text-3 hidden sm:block" />
      </button>

      {open && (
        <div
          className="t-surface absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border t-border py-1.5 shadow-xl"
          style={{ boxShadow: '0 12px 32px rgba(0,0,0,0.18)' }}
        >
          {/* Identity card */}
          <div className="flex items-center gap-3 px-3 pt-2 pb-3">
            <Avatar name={user.full_name} size={40} />
            <div className="min-w-0 flex-1">
              <div className="t-text truncate text-[13px] font-semibold">{user.full_name}</div>
              <div className="t-text-3 truncate text-[11px]">{user.email}</div>
            </div>
            <RoleBadge role={role} variant="compact" />
          </div>

          {/* Clickable detail rows */}
          <div className="border-t t-border pt-1">
            <button
              type="button"
              onClick={() => {
                setRoute('profile');
                setOpen(false);
              }}
              className="t-hover ring-focus flex w-full items-center gap-2.5 px-3 py-2 text-left transition"
            >
              <span className="t-text-3 shrink-0">
                <Icons.User size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="t-text text-[13px] font-medium">Mon profil</div>
                <div className="t-text-3 truncate text-[11px]">{ROLE_META[role].label}</div>
              </div>
              <Icons.ChevronR size={14} className="t-text-3" />
            </button>

            <button
              type="button"
              onClick={() => {
                setRoute('school');
                setOpen(false);
              }}
              className="t-hover ring-focus flex w-full items-center gap-2.5 px-3 py-2 text-left transition"
            >
              <span className="t-text-3 shrink-0">
                <Icons.Building size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="t-text text-[13px] font-medium">Mon école</div>
                <div className="t-text-3 truncate text-[11px]">
                  {user.school ? user.school.name : 'Aucune école'}
                </div>
              </div>
              <Icons.ChevronR size={14} className="t-text-3" />
            </button>
          </div>

          <div className="mt-1 border-t t-border pt-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                logout();
              }}
              className="t-hover flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] font-medium transition"
              style={{ color: 'var(--rose)' }}
            >
              <Icons.Logout size={16} />
              Se déconnecter
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
