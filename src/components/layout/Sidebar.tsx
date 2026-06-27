import { useState } from 'react';
import { Icons, type IconName, LogoMark } from '../icons';
import { getSectionsForRole } from '../../config/navigation';
import { useAuth, useNav, useSidebar } from '../../store/uiStore';
import { RoleBadge } from '../auth/RoleBadge';
import { SIDEBAR_WIDTH, SIDEBAR_COLLAPSED_WIDTH } from './constants';

function Divider({ className = '' }: { className?: string }) {
  return <div className={`border-t t-border ${className}`} />;
}

/**
 * Top-level sidebar row — leaf item or expandable group header.
 * Active/open: soft `--active` fill, role-tinted icon (stroke 2.2), and a
 * role dot (leaf) or a 90°-rotating chevron (group) on the trailing edge.
 */
function NavRow({
  icon, label, badge, active, collapsed,
  expandable = false, expanded = false, onClick,
}: {
  icon: IconName;
  label: string;
  badge?: string;
  active: boolean;
  collapsed: boolean;
  expandable?: boolean;
  expanded?: boolean;
  onClick: () => void;
}) {
  const IconC = Icons[icon];
  const lit = active || expanded;
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`ring-focus my-0.5 flex w-full items-center gap-2.5 rounded-xl transition-colors ${
        collapsed ? 'justify-center px-0 py-2.5' : 'px-3 py-[7px]'
      } ${lit ? 't-active' : 't-hover'}`}
      style={{ color: lit ? 'var(--text-primary)' : 'var(--text-secondary)' }}
    >
      <span className="shrink-0 transition-opacity" style={{ color: lit ? 'var(--role)' : undefined, opacity: lit ? 1 : 0.6 }}>
        <IconC size={17} strokeWidth={lit ? 2.2 : 1.7} />
      </span>
      {!collapsed && (
        <>
          <span className="flex-1 truncate text-left text-[13px]" style={{ fontWeight: lit ? 600 : 500 }}>
            {label}
          </span>
          {expandable ? (
            <span className="shrink-0 transition-transform" style={{ transform: expanded ? 'rotate(90deg)' : 'none', opacity: 0.4 }}>
              <Icons.ChevronR size={13} />
            </span>
          ) : active ? (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--role)' }} />
          ) : (
            badge && (
              <span className="num rounded-md px-1.5 py-0.5 text-[10px] font-medium" style={{ background: 'var(--hover)', color: 'var(--text-muted)' }}>
                {badge}
              </span>
            )
          )}
        </>
      )}
    </button>
  );
}

/** Nested sub-item — colored dot + small label on a left rule. */
function SubItem({ label, color, active, onClick }: { label: string; color: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="t-hover ring-focus flex w-full items-center gap-2 rounded-lg px-2 py-[7px] transition-colors"
    >
      <span className="h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: active ? color : 'var(--text-muted)' }} />
      <span
        className="truncate text-left"
        style={{ fontSize: '11.5px', fontWeight: active ? 600 : 400, color: active ? 'var(--text-primary)' : 'var(--text-secondary)' }}
      >
        {label}
      </span>
    </button>
  );
}

export function Sidebar() {
  const { collapsed, mobileOpen, toggleCollapsed, closeMobile } = useSidebar();
  const { route, setRoute } = useNav();
  const { role } = useAuth();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Role drives which sections/items are rendered.
  const sections = role ? getSectionsForRole(role) : [];

  const go = (id: typeof route) => {
    setRoute(id);
    closeMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        onClick={closeMobile}
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden ${
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        style={{ width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH }}
        className={`sidebar-transition t-surface fixed top-0 left-0 z-50 flex h-screen shrink-0 flex-col border-r t-border
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform lg:translate-x-0`}
      >
        {/* Brand */}
        <div
          className={`flex h-16 shrink-0 items-center gap-3 ${collapsed ? 'justify-center px-2' : 'px-5'}`}
        >
          <LogoMark size={28} />
          {!collapsed && (
            <div className="flex flex-col">
              <span className="t-text text-[15px] leading-none font-bold tracking-[0.04em]">
                SKOLIA
              </span>
              {role && (
                <span className="mt-1.5">
                  <RoleBadge role={role} variant="compact" />
                </span>
              )}
            </div>
          )}
        </div>

        <Divider />

        {/* Nav sections — filtered by role */}
        <nav className="scroll-thin flex-1 overflow-y-auto px-2 py-3">
          {sections.map((section, si) => (
            <div key={section.label} className={si > 0 ? 'mt-5' : ''}>
              {!collapsed ? (
                <div className="t-text-3 px-3 pb-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase">
                  {section.label}
                </div>
              ) : (
                <Divider className="mx-2 mb-2" />
              )}

              {section.items.map((item) => {
                // Expandable group (e.g. Finance with subsections).
                if (item.children && item.children.length > 0) {
                  const childActive = item.children.some((c) => c.id === route);
                  const open = openGroups[item.id] ?? childActive;
                  return (
                    <div key={item.id}>
                      <NavRow
                        icon={item.icon}
                        label={item.label}
                        active={collapsed && childActive}
                        collapsed={collapsed}
                        expandable
                        expanded={open}
                        onClick={() => {
                          // Collapsed rail can't expand — jump to the first child.
                          if (collapsed) go(item.children![0].id);
                          else setOpenGroups((g) => ({ ...g, [item.id]: !open }));
                        }}
                      />
                      {!collapsed && open && (
                        <div className="mt-0.5 ml-5 space-y-0.5 border-l t-border" style={{ paddingInlineStart: 8 }}>
                          {item.children.map((child) => (
                            <SubItem
                              key={child.id}
                              label={child.label}
                              color={child.color ?? 'var(--role)'}
                              active={route === child.id}
                              onClick={() => go(child.id)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                // Leaf item.
                return (
                  <NavRow
                    key={item.id}
                    icon={item.icon}
                    label={item.label}
                    badge={item.badge}
                    active={route === item.id}
                    collapsed={collapsed}
                    onClick={() => go(item.id)}
                  />
                );
              })}
            </div>
          ))}
        </nav>

        {/* Collapse toggle (desktop only) */}
        <div className="hidden border-t t-border px-2 py-2 lg:block">
          <button
            type="button"
            onClick={toggleCollapsed}
            className={`t-text-3 t-hover ring-focus flex w-full items-center gap-2.5 rounded-xl py-2 transition ${
              collapsed ? 'justify-center' : 'px-3'
            }`}
          >
            {collapsed ? (
              <Icons.ChevronR size={16} />
            ) : (
              <>
                <Icons.ChevronL size={16} />
                <span className="text-[12px]">Réduire</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
