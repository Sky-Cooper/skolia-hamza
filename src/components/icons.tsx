/**
 * SKOLIA — minimal Lucide-style line icons (stroke 1.6).
 * Ported from the prototype to typed React components.
 */
import type { SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number;
  strokeWidth?: number;
}

type IconComponent = (props: IconProps) => React.ReactElement;

const base = (children: React.ReactNode): IconComponent => {
  const Component = ({ size = 18, strokeWidth = 1.6, ...rest }: IconProps) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
  return Component;
};

export const Icons = {
  Search: base(
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>,
  ),
  Bell: base(
    <>
      <path d="M6 8a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </>,
  ),
  Sparkle: base(
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" />,
  ),
  Chevron: base(<path d="m6 9 6 6 6-6" />),
  ChevronR: base(<path d="m9 6 6 6-6 6" />),
  ChevronL: base(<path d="m15 6-6 6 6 6" />),
  Menu: base(<path d="M3 6h18M3 12h18M3 18h18" />),
  Plus: base(<path d="M12 5v14M5 12h14" />),
  Check: base(<path d="M20 6 9 17l-5-5" />),
  X: base(<path d="M18 6 6 18M6 6l12 12" />),
  Dashboard: base(
    <>
      <rect x="3" y="3" width="8" height="10" rx="1.5" />
      <rect x="13" y="3" width="8" height="6" rx="1.5" />
      <rect x="13" y="11" width="8" height="10" rx="1.5" />
      <rect x="3" y="15" width="8" height="6" rx="1.5" />
    </>,
  ),
  Users: base(
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c.8-3.4 3.2-5 6-5s5.2 1.6 6 5" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M21 19c-.4-2.2-1.8-3.4-3.6-3.8" />
    </>,
  ),
  Cap: base(
    <>
      <path d="M3 9 12 5l9 4-9 4-9-4z" />
      <path d="M7 11v4c0 1.5 2.5 3 5 3s5-1.5 5-3v-4" />
      <path d="M21 9v5" />
    </>,
  ),
  Wallet: base(
    <>
      <path d="M3 7a2 2 0 0 1 2-2h12l4 4v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
      <path d="M16 13h3" />
    </>,
  ),
  Inbox: base(
    <>
      <path d="M3 13h5l1 2h6l1-2h5" />
      <path d="M5 5h14l2 8v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6L5 5z" />
    </>,
  ),
  Bus: base(
    <>
      <rect x="4" y="5" width="16" height="12" rx="2" />
      <path d="M4 11h16" />
      <circle cx="8" cy="19" r="1.6" />
      <circle cx="16" cy="19" r="1.6" />
      <path d="M7 8h3M14 8h3" />
    </>,
  ),
  Calendar: base(
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>,
  ),
  Eye: base(
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>,
  ),
  Sun: base(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </>,
  ),
  Moon: base(<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />),
  Logout: base(
    <>
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="m10 17-5-5 5-5" />
      <path d="M5 12h12" />
    </>,
  ),
  Shield: base(<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z" />),
  Layers: base(
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5z" />
      <path d="m3 13 9 5 9-5" />
    </>,
  ),
  Book: base(
    <>
      <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z" />
      <path d="M4 19a2 2 0 0 0 2 2h13" />
    </>,
  ),
  Utensils: base(
    <>
      <path d="M7 3v7a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3M9 12v9" />
      <path d="M17 3c-1.5 0-3 1.5-3 4s1.5 4 3 4v10" />
    </>,
  ),
  Activity: base(
    <>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </>,
  ),
  Chat: base(
    <>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </>,
  ),
  Settings: base(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>,
  ),
  Doc: base(
    <>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6z" />
      <path d="M14 3v6h6M8 13h8M8 17h6" />
    </>,
  ),
  Heart: base(
    <path d="M12 20s-7-4.3-9.5-8.3C1 9 2 5.5 5.2 5c2-.3 3.5 1 3.8 1.7C9.3 6 10.8 4.7 12.8 5 16 5.5 17 9 16.5 11.7 14 15.7 12 20 12 20z" />,
  ),
  Mail: base(
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </>,
  ),
  Phone: base(
    <path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 5 5L17 18l5 2v3a2 2 0 0 1-2 2 16 16 0 0 1-15-15 2 2 0 0 1 2-2z" />,
  ),
  Globe: base(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18" />
    </>,
  ),
  Pin: base(
    <>
      <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.6" />
    </>,
  ),
  Building: base(
    <>
      <rect x="4" y="3" width="16" height="18" rx="1.5" />
      <path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3" />
    </>,
  ),
  User: base(
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" />
    </>,
  ),
} as const;

export type IconName = keyof typeof Icons;

/** SKOLIA brand mark. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M10 21c0-2.2 1.6-3.4 3.8-3.4h4.4c1 0 1.6-.5 1.6-1.3 0-.8-.6-1.3-1.6-1.3H11v-3h7.6c2.6 0 4.4 1.5 4.4 3.9 0 2.4-1.8 3.9-4.4 3.9h-4.4c-1 0-1.6.5-1.6 1.3 0 .8.6 1.3 1.6 1.3H21v3h-7.2C11.6 24.6 10 23.2 10 21z"
        fill="var(--gold)"
      />
    </svg>
  );
}

/** Initials avatar. */
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <div
      className="num flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: 'var(--accent)',
      }}
    >
      {initials}
    </div>
  );
}
