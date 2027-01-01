// Onderdelen van de app, met hun icoon.
// menuItems: de vier grote knoppen en de menubalk; meerItems: onder "Meer" in de menubalk.

import type { ReactNode } from "react";

export type MenuItem = {
  href: string;
  label: string;
  icoon: ReactNode;
};

const svg = {
  width: 28,
  height: 28,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const menuItems: MenuItem[] = [
  {
    href: "/agenda",
    label: "Agenda",
    icoon: (
      <svg {...svg}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    href: "/klanten",
    label: "Klanten",
    icoon: (
      <svg {...svg}>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" />
        <path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.8 2.6 2.6 3 5.2" />
      </svg>
    ),
  },
  {
    href: "/projecten",
    label: "Projecten",
    icoon: (
      <svg {...svg}>
        <path d="M12 21c-4.5-2-7-5.6-7-10 3.5 0 6 1.5 7 4 1-2.5 3.5-4 7-4 0 4.4-2.5 8-7 10Z" />
        <path d="M12 15V9M12 9c0-2.5 1.5-4.5 4-5.5M12 9c0-2-1.2-3.5-3.5-4.5" />
      </svg>
    ),
  },
  {
    href: "/todos",
    label: "To do’s",
    icoon: (
      <svg {...svg}>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="m8 8 1.5 1.5L12 7M8 14l1.5 1.5L12 13M14.5 8.5H17M14.5 14.5H17" />
      </svg>
    ),
  },
];

// Onder "Meer" in de menubalk: de overige onderdelen.
export const meerItems: MenuItem[] = [
  {
    href: "/",
    label: "Start",
    icoon: (
      <svg {...svg}>
        <path d="M3 11.5 12 4l9 7.5" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M10 20v-5.5h4V20" />
      </svg>
    ),
  },
  {
    href: "/facturen",
    label: "Facturen",
    icoon: (
      <svg {...svg}>
        <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </svg>
    ),
  },
  {
    href: "/uren",
    label: "Uren",
    icoon: (
      <svg {...svg}>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    ),
  },
  {
    href: "/personeel",
    label: "Personeel",
    icoon: (
      <svg {...svg}>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6" />
      </svg>
    ),
  },
  {
    href: "/prijzen",
    label: "Prijslijst",
    icoon: (
      <svg {...svg}>
        <path d="M3.5 12.5 12 4h7.5v7.5L11 20a1.5 1.5 0 0 1-2.1 0l-5.4-5.4a1.5 1.5 0 0 1 0-2.1Z" />
        <circle cx="15.5" cy="8.5" r="1.3" />
      </svg>
    ),
  },
  {
    href: "/instellingen",
    label: "Bedrijf",
    icoon: (
      <svg {...svg}>
        <path d="M4 21V8l8-5 8 5v13" />
        <path d="M9 21v-6h6v6M9 10h.01M15 10h.01" />
      </svg>
    ),
  },
];
