import { Icons, LogoMark } from '../icons';

const LINKS = ['Confidentialité', 'Conditions', "Centre d'aide", 'Contact'];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="t-surface mt-auto border-t t-border">
      <div className="flex flex-col items-center gap-3 px-6 py-5 text-[12px] sm:flex-row sm:justify-between lg:px-10">
        <div className="flex items-center gap-2.5">
          <LogoMark size={20} />
          <span className="t-text-2">
            © {year} <span className="t-text font-semibold">SKOLIA</span> — Plateforme de gestion
            scolaire
          </span>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
          {LINKS.map((link) => (
            <a key={link} href="#" className="t-text-3 transition-colors hover:text-[var(--accent)]">
              {link}
            </a>
          ))}
        </nav>

        <div className="t-text-3 flex items-center gap-1.5">
          <span>Conçu avec</span>
          <Icons.Heart size={13} style={{ color: 'var(--rose)' }} />
          <span>au Maroc</span>
        </div>
      </div>
    </footer>
  );
}
