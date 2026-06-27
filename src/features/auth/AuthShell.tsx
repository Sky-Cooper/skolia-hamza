import type { ReactNode } from 'react';
import { GraduationCap } from 'lucide-react';

interface AuthShellProps {
  /** Content in the middle of the navy panel (step tracker, feature pills…). */
  panelMiddle?: ReactNode;
  /** Fixed top-right toast element. */
  toast?: ReactNode;
  /** Right-side content (the form / success view). */
  children: ReactNode;
}

/**
 * Branded auth card shared by login & registration: ambient canvas +
 * navy brand panel (brand · panelMiddle · editorial · metrics) + form slot.
 */
export function AuthShell({ panelMiddle, toast, children }: AuthShellProps) {
  return (
    <div
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4"
      style={{ backgroundColor: 'var(--scholia-canvas)', fontFamily: 'var(--font-ui)' }}
    >
      {/* Ambient glows + zellige */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute rounded-full" style={{ top: '-15%', left: '-10%', width: '55%', height: '55%', background: 'var(--skolia-navy)', filter: 'blur(140px)', opacity: 0.06 }} />
        <div className="absolute rounded-full" style={{ bottom: '-15%', right: '-10%', width: '50%', height: '50%', background: 'var(--skolia-gold)', filter: 'blur(160px)', opacity: 0.05 }} />
        <div className="absolute inset-0" style={{ backgroundImage: 'url(/zellige_pattern.png)', backgroundSize: '600px', opacity: 0.025, mixBlendMode: 'multiply' }} />
      </div>

      <div className="fixed top-6 right-6 z-[100]">{toast}</div>

      {/* Card */}
      <div
        className="relative z-10 flex w-full max-w-4xl overflow-hidden"
        style={{ backgroundColor: 'var(--scholia-surface)', borderRadius: '2rem', border: '1px solid var(--scholia-border)', boxShadow: '0 32px 80px -16px rgba(10,31,63,0.12), 0 8px 24px -8px rgba(10,31,63,0.06)', minHeight: '640px' }}
      >
        {/* Left navy brand panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden p-12 md:flex" style={{ width: '44%', flexShrink: 0, background: '#0A1F3F' }}>
          <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: 'url(/zellige_pattern.png)', backgroundSize: '300px', opacity: 0.06, mixBlendMode: 'screen' }} />
          <div className="absolute pointer-events-none" style={{ top: '-20%', right: '-20%', width: '70%', height: '70%', background: 'var(--skolia-gold)', filter: 'blur(80px)', opacity: 0.08, borderRadius: '50%' }} />
          <div className="absolute pointer-events-none" style={{ bottom: '-15%', left: '-15%', width: '60%', height: '60%', background: 'var(--skolia-teal)', filter: 'blur(80px)', opacity: 0.07, borderRadius: '50%' }} />

          {/* Brand */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: '#D4A843', boxShadow: '0 6px 20px rgba(212,168,67,0.40)' }}>
              <GraduationCap className="h-5 w-5" style={{ color: '#0A1F3F' }} strokeWidth={2.5} />
            </div>
            <span className="text-[16px] font-extrabold tracking-[0.14em] text-white">SKOLIA</span>
          </div>

          {/* Middle (step tracker / pills) */}
          <div className="relative z-10">{panelMiddle}</div>

          {/* Editorial */}
          <div className="relative z-10 space-y-4">
            <p className="font-light" style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', color: 'rgba(255,255,255,0.95)', lineHeight: 1.25, fontStyle: 'italic' }}>
              L'école,<br /><span style={{ color: '#D4A843' }}>enfin</span><br />maîtrisée.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1.5" style={{ backgroundColor: 'rgba(212,168,67,0.12)', border: '1px solid rgba(212,168,67,0.20)' }}>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: '#D4A843', boxShadow: '0 0 6px rgba(212,168,67,0.8)' }} />
              <span className="text-[10px] font-semibold" style={{ color: '#D4A843', fontFamily: 'var(--font-arabic)', direction: 'rtl' }}>المدرسة، أخيراً تحت السيطرة</span>
            </div>
          </div>

          {/* Metrics */}
          <div className="relative z-10 grid grid-cols-3 gap-3 pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            {[{ n: '150+', l: 'Écoles' }, { n: '98%', l: 'Satisfaction' }, { n: '50k+', l: 'Élèves' }].map(({ n, l }) => (
              <div key={l} className="text-center">
                <p className="text-[18px] leading-none font-black text-white">{n}</p>
                <p className="mt-1 text-[9px] font-medium tracking-widest uppercase" style={{ color: 'rgba(255,255,255,0.35)' }}>{l}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right: form slot */}
        <div className="flex flex-1 flex-col overflow-y-auto px-10 py-10 md:px-14" style={{ backgroundColor: 'var(--scholia-surface)' }}>
          {children}
        </div>
      </div>
    </div>
  );
}
