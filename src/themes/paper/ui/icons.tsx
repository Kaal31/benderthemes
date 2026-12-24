// Cut-paper icons: a cream piece with a thin dark cut line, no glow, no text (papercraft paper-UI section 4).
const CUT = "rgba(40,30,22,.75)";

export const Search = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <circle cx="12.5" cy="12.5" r="8" fill="none" stroke={CUT} strokeWidth="5.6" />
    <circle cx="12.5" cy="12.5" r="8" fill="none" stroke="currentColor" strokeWidth="3.6" />
    <path d="M18.6 18.6l7 7" stroke={CUT} strokeWidth="6.4" strokeLinecap="round" />
    <path d="M18.6 18.6l7 7" stroke="currentColor" strokeWidth="4.2" strokeLinecap="round" />
  </svg>
);

export const Wifi = () => (
  <svg width="32" height="30" viewBox="0 0 32 30">
    {[["M3.5 11.5a18 18 0 0 1 25 0", 0], ["M7.8 16a12 12 0 0 1 16.4 0", 1], ["M12 20.4a6 6 0 0 1 8 0", 2]].map(([d], i) => (
      <g key={i}>
        <path d={d as string} fill="none" stroke={CUT} strokeWidth="5" strokeLinecap="round" />
        <path d={d as string} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </g>
    ))}
    <circle cx="16" cy="25" r="2.8" fill="currentColor" stroke={CUT} strokeWidth="1" />
  </svg>
);

export const Help = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <circle cx="15" cy="15" r="12" fill="currentColor" stroke={CUT} strokeWidth="1.2" />
    <path d="M11 11.5a4 4 0 1 1 5.6 3.7c-1.1.5-1.6 1.2-1.6 2.4v.6" fill="none" stroke="#4d8a86" strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="15" cy="22" r="1.7" fill="#4d8a86" />
  </svg>
);

export function Battery({ level, charging }: { level: number; charging: boolean }) {
  const w = Math.max(2, Math.round(22 * level));
  return (
    <svg width="38" height="22" viewBox="0 0 38 22">
      <rect x="1.5" y="2.5" width="30" height="17" rx="3" fill="currentColor" stroke={CUT} strokeWidth="1.2" />
      <rect x="32" y="7.5" width="4" height="7" rx="1.2" fill="currentColor" stroke={CUT} strokeWidth="1" />
      <rect x="5.5" y="6" width={w} height="10" rx="1.2" fill={level < 0.15 && !charging ? "#a4512f" : "#6f8a4a"} />
      {charging && <path d="M19 3.8 13 12h4.4l-1.6 6.2L22 10h-4.4z" fill="#d9a441" stroke={CUT} strokeWidth=".8" />}
    </svg>
  );
}

/** books on a shelf, for the Library card */
export const Books = () => (
  <svg width="86" height="70" viewBox="0 0 86 70">
    <g stroke={CUT} strokeWidth="1.4">
      <rect x="8" y="12" width="15" height="50" rx="1.5" fill="#efe0c2" />
      <rect x="24" y="6" width="13" height="56" rx="1.5" fill="#d9a441" />
      <rect x="38" y="16" width="16" height="46" rx="1.5" fill="#c98374" />
      <rect x="55" y="10" width="11" height="52" rx="1.5" transform="rotate(12 60 62)" fill="#efe0c2" />
      <rect x="3" y="62" width="80" height="5" rx="1" fill="#8c6742" />
    </g>
    <g stroke="rgba(78,50,34,.6)" strokeWidth="1.4">
      <path d="M11 20h9M11 52h9M27 14h7M27 54h7M41 24h10M41 52h10" />
    </g>
  </svg>
);

/** Steam Deck verified tick, as a little cut-paper badge */
export const Tick = () => (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <path d="M3 8.4l3.2 3.1L13 4.6" fill="none" stroke="#fbf6ea" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// a price tag
export const Store = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <path d="M4 15.5V5.5a1.5 1.5 0 0 1 1.5-1.5h10l10 10-11.5 11.5z" fill="currentColor" stroke={CUT} strokeWidth="1.4" strokeLinejoin="round" />
    <circle cx="10" cy="10" r="2.4" fill="#4d8a86" />
  </svg>
);

// an arrow down into a tray
export const Download = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <path d="M15 4v13M9.5 12l5.5 5.5 5.5-5.5" fill="none" stroke={CUT} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15 4v13M9.5 12l5.5 5.5 5.5-5.5" fill="none" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5 20v4.5h20V20" fill="none" stroke={CUT} strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5 20v4.5h20V20" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// two cut-out people
export const People = () => (
  <svg width="32" height="30" viewBox="0 0 32 30">
    <circle cx="21.5" cy="10" r="4.6" fill="currentColor" stroke={CUT} strokeWidth="1.2" opacity=".8" />
    <path d="M13.5 25c.6-5 3.8-7.6 8-7.6s7.4 2.6 8 7.6z" fill="currentColor" stroke={CUT} strokeWidth="1.2" opacity=".8" />
    <circle cx="11" cy="10.5" r="5.2" fill="currentColor" stroke={CUT} strokeWidth="1.2" />
    <path d="M2 26c.7-5.6 4.3-8.4 9-8.4s8.3 2.8 9 8.4z" fill="currentColor" stroke={CUT} strokeWidth="1.2" />
  </svg>
);

// a cog cut from card
export const Gear = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <path
      d="M13 3h4l.7 3.2 2.3 1 2.8-1.8 2.8 2.8-1.8 2.8 1 2.3L27 13v4l-3.2.7-1 2.3 1.8 2.8-2.8 2.8-2.8-1.8-2.3 1L17 27h-4l-.7-3.2-2.3-1-2.8 1.8-2.8-2.8 1.8-2.8-1-2.3L3 17v-4l3.2-.7 1-2.3-1.8-2.8 2.8-2.8 2.8 1.8 2.3-1z"
      fill="currentColor" stroke={CUT} strokeWidth="1.2" strokeLinejoin="round"
    />
    <circle cx="15" cy="15" r="4" fill="#4d8a86" stroke={CUT} strokeWidth="1" />
  </svg>
);

// a little paper house
export const House = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <path d="M4 14.5 15 5l11 9.5M7.5 12v13h15V12" fill="none" stroke={CUT} strokeWidth="5.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7.5 12v13h15V12L15 5.6z" fill="currentColor" />
    <path d="M4 14.5 15 5l11 9.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="12.6" y="17" width="4.8" height="8" fill="#4d8a86" />
  </svg>
);

// a snapshot print with a hill and a sun
export const Snapshot = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <rect x="3.5" y="6" width="23" height="18" rx="1.5" fill="currentColor" stroke={CUT} strokeWidth="1.4" />
    <path d="M6.5 21l6-7 4.5 5 3-3 3.5 5z" fill="#4d8a86" />
    <circle cx="20.5" cy="11" r="2.2" fill="#a4512f" />
  </svg>
);

// the power symbol, cut from card
export const Power = () => (
  <svg width="30" height="30" viewBox="0 0 30 30">
    <path d="M9.5 8.8a9 9 0 1 0 11 0M15 4v10" fill="none" stroke={CUT} strokeWidth="6" strokeLinecap="round" />
    <path d="M9.5 8.8a9 9 0 1 0 11 0M15 4v10" fill="none" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
  </svg>
);
