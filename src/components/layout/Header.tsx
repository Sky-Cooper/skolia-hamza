import { useState } from 'react';
import { Icons } from '../icons';
import { ROUTE_META } from '../../config/navigation';
import { useNav, useSidebar, useTheme } from '../../store/uiStore';
import { ProfileMenu } from '../auth/ProfileMenu';
import { HEADER_HEIGHT } from './constants';

export function Header() {
  const { route } = useNav();
  const { openMobile } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const meta = ROUTE_META[route];

  return (
    <header
      className="sticky top-0 z-30"
      style={{ background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}
    >
      <div className="flex items-center gap-4 px-4 lg:px-8" style={{ height: HEADER_HEIGHT }}>
        {/* Mobile menu button */}
        <button
          type="button"
          onClick={openMobile}
          className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl lg:hidden"
          aria-label="Ouvrir le menu"
        >
          <Icons.Menu size={18} />
        </button>

        {/* Breadcrumb */}
        <div className="flex shrink-0 items-center gap-1.5 text-[13px]">
          <span className="t-text-3 hidden sm:inline">{meta.section}</span>
          <Icons.ChevronR size={12} className="t-text-3 hidden opacity-50 sm:inline" />
          <span className="t-text font-medium">{meta.title}</span>
        </div>

        <div className="flex-1" />

        {/* Search */}
        <div
          className="hidden h-9 w-[320px] items-center gap-2 rounded-xl border px-3.5 transition md:flex"
          style={{
            borderColor: focused ? 'var(--role)' : 'var(--border)',
            background: focused ? 'var(--surface)' : 'var(--panel)',
          }}
        >
          <Icons.Search size={14} className="t-text-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Rechercher..."
            className="t-text placeholder:t-text-3 flex-1 bg-transparent text-[13px] outline-none"
          />
          <kbd
            className="t-text-3 rounded px-1.5 py-0.5 text-[10px]"
            style={{ background: 'var(--active)' }}
          >
            ⌘K
          </kbd>
        </div>

        <div className="flex-1 md:flex-none" />

        {/* Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl transition"
            aria-label="Basculer le thème"
          >
            {theme === 'dark' ? <Icons.Sun size={17} /> : <Icons.Moon size={17} />}
          </button>

          <button
            type="button"
            className="t-text-3 t-hover ring-focus relative flex h-9 w-9 items-center justify-center rounded-xl"
            aria-label="Notifications"
          >
            <Icons.Bell size={17} />
            <span
              className="absolute top-2 right-2 h-2 w-2 rounded-full"
              style={{ background: 'var(--rose)' }}
            />
          </button>

          {/* Profile menu — real signed-in user + role */}
          <div className="ml-2 pl-2" style={{ borderLeft: '1px solid var(--border)' }}>
            <ProfileMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
