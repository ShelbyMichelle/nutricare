/**
 * OfficialCare line icons (24 x 24, stroke-based), carried over from the
 * original app's own icon set. Use <Icon name="home" /> anywhere.
 */
import type { ReactElement, SVGProps } from "react";

const PATHS = {
  adult: <><circle cx="12" cy="5.5" r="2.5"/><path d="M12 8.5v6M8 11h8M10 21l2-6.5 2 6.5"/></>,
  alert: <><path d="M12 3.5l9 16H3z"/><path d="M12 10v4.5M12 17.2v.3"/></>,
  apple: <><path d="M12 7c-2-2-7-1.5-7 4 0 4 3 9 5 9 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-5 5-9 0-5.5-5-6-7-4z"/><path d="M12 7c0-2 1-3.5 3-4"/></>,
  archive: <><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11h14V8M10 12h4"/></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  bars: <><path d="M4 20h16"/><rect x="6" y="11" width="3" height="7"/><rect x="11" y="7" width="3" height="11"/><rect x="16" y="4" width="3" height="14"/></>,
  book: <><path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5V19"/></>,
  bottle: <><path d="M10 2h4M10.5 2v3L9 7.5V20a1.5 1.5 0 0 0 1.5 1.5h3A1.5 1.5 0 0 0 15 20V7.5L13.5 5V2"/><path d="M9 12h6M9 16h6"/></>,
  bowl: <><path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M8 21h8M15.5 3.5L12.5 10"/></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/></>,
  cap: <><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10.5 10.2a2.2 2.2 0 1 0 0 3.6M17 10.2a2.2 2.2 0 1 0 0 3.6"/></>,
  card: <><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/></>,
  chat: <><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></>,
  check: <><path d="M5 12.5l4.5 4.5L19 7.5"/></>,
  child: <><circle cx="12" cy="6" r="2.6"/><path d="M8 21l1-6-2-3 3-2h4l3 2-2 3 1 6"/></>,
  clip: <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 10h7M8.5 13.5h7M8.5 17h4"/></>,
  drop: <><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/></>,
  flask: <><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/></>,
  gear: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>,
  glass: <><path d="M6 4h12l-1.5 16h-9z"/><path d="M7 10h10"/></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></>,
  growth: <><path d="M4 20V4M4 20h16"/><path d="M7 16c3-1 5-4 7-7s3-3 5-3"/></>,
  heart: <><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/><path d="M6 12h3l1.5-2.5 2 5 1.5-2.5H18"/></>,
  home: <><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.3"/></>,
  kidney: <><path d="M10 4C6.5 4 4.5 7.5 4.5 11.5S6.5 20 10 20c2 0 3-1.5 3-3.5s-2-2.5-2-4.5 2-2.5 2-4.5S12 4 10 4z"/><path d="M13 12h3.5c1.5 0 2.5 1 2.5 2.5V20"/></>,
  leaf: <><path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-4 6-6.5 9-8"/></>,
  limit: <><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></>,
  lungs: <><path d="M12 3v8M12 11c-1 1-2.5 1.5-3.5 1.5M12 11c1 1 2.5 1.5 3.5 1.5"/><path d="M8.5 7C6 7 4 11 4 16c0 2.5 1.5 4 3.5 4S11 18 11 15V9"/><path d="M15.5 7C18 7 20 11 20 16c0 2.5-1.5 4-3.5 4S13 18 13 15V9"/></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
  meter: <><rect x="6" y="3" width="12" height="18" rx="3"/><rect x="9" y="6" width="6" height="5" rx="1"/><circle cx="12" cy="16" r="1.6"/></>,
  mother: <><circle cx="11" cy="5" r="2.4"/><path d="M9 9h4l1 3c2 .5 3 2 3 4s-1.5 3-3.5 3H13l-.5 2.5M9 9l-1 6 1.5 6"/></>,
  person: <><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></>,
  pin: <><path d="M12 21s7-6 7-11.5A7 7 0 0 0 5 9.5C5 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></>,
  plate: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/></>,
  play: <><path d="M8 5.5v13l10.5-6.5z"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  refs: <><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 13l2 2 4-4"/></>,
  report: <><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 15.5h5M10 9h2"/></>,
  ribbon: <><path d="M12 3c-2 0-3 1.5-3 3.5 0 2.5 3 6 3 6s3-3.5 3-6C15 4.5 14 3 12 3z"/><path d="M10.5 10.5L6 20l3-1 1.5 2.5 3-6.5M13.5 10.5L18 20l-3-1-1.5 2.5"/></>,
  scale: <><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 9.5a5 5 0 0 1 7 0"/><path d="M12 12l1.5-2.5"/></>,
  search: <><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></>,
  shield: <><path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/></>,
  spark: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/></>,
  spoon: <><ellipse cx="12" cy="6.5" rx="3.5" ry="4"/><path d="M12 10.5V21"/></>,
  steth: <><path d="M6 3v5a4 4 0 0 0 8 0V3"/><path d="M10 12v3a5 5 0 0 0 10 0v-1"/><circle cx="20" cy="12" r="2"/></>,
  tape: <><rect x="2.5" y="9" width="19" height="6" rx="1.5"/><path d="M6 9v3M9 9v2M12 9v3M15 9v2M18 9v3"/></>,
  target: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></>,
  trend: <><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></>,
  users: <><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.2c2.6-.2 4.8 1.3 5.5 4.3"/></>,
  x: <><path d="M6 6l12 12M18 6L6 18"/></>,
} satisfies Record<string, ReactElement>;

export type IconName = keyof typeof PATHS;

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  /** Size in pixels (width and height). Default 20. */
  size?: number;
  /** Accessible label. Without it the icon is hidden from screen readers. */
  label?: string;
}

export function Icon({ name, size = 20, label, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
