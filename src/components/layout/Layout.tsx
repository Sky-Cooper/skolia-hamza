import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { Footer } from './Footer';
import { useSidebar } from '../../store/uiStore';
import { SIDEBAR_WIDTH, SIDEBAR_COLLAPSED_WIDTH } from './constants';

/**
 * App shell: fixed Sidebar + sticky Header + scrollable content + Footer.
 * The content column is offset by the live sidebar width on desktop.
 */
export function Layout({ children }: { children: ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <Sidebar />

      <div
        className="sidebar-transition flex min-h-screen flex-col"
        style={{
          marginLeft: 'var(--content-offset)',
          // CSS var so the offset only applies on lg+ (set via inline media trick below)
          ['--content-offset' as string]: '0px',
        }}
        data-collapsed={collapsed}
      >
        <Header />
        <main className="min-w-0 flex-1">{children}</main>
        <Footer />
      </div>

      {/* Desktop offset: push the content column past the fixed sidebar. */}
      <style>{`
        @media (min-width: 1024px) {
          [data-collapsed] { --content-offset: ${collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH}px !important; }
        }
      `}</style>
    </div>
  );
}
