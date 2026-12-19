type P = { name: string; size?: number }

export default function Icon({ name, size = 18 }: P) {
  let body: JSX.Element
  switch (name) {
    case 'COMMAND CENTER':
      body = <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>
      break
    case 'LIVE MAP':
      body = <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>
      break
    case 'AIR TRAFFIC':
      body = <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      break
    case 'TRAVELER':
      body = <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>
      break
    case 'MARITIME':
      body = <><circle cx="12" cy="5" r="2.5" /><path d="M12 7.5V21M5 12H2a10 10 0 0 0 20 0h-3M8 11h8" /></>
      break
    case 'LAND TRANSPORT':
      body = <><rect x="3" y="8" width="18" height="9" rx="2" /><circle cx="7.5" cy="17.5" r="1.6" /><circle cx="16.5" cy="17.5" r="1.6" /><path d="M5 8l2-3h10l2 3" /></>
      break
    case 'WEATHER':
      body = <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
      break
    case 'SATELLITE':
      body = <path d="M13 7 9 3 5 7l4 4M17 11l4 4-4 4-4-4M8 12l4 4M16 8l3-3M9 21a6 6 0 0 0-6-6" />
      break
    case 'NATURAL EVENTS':
      body = <path d="m8 3 4 8 5-5 5 15H2z" />
      break
    case 'WORLD EVENTS':
      body = <path d="M4 5h13v14H4zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4" />
      break
    case 'CITY INTELLIGENCE':
      body = <path d="M4 21V8l6-4v17M10 21V10l10 3v8M3 21h18M13 16h4" />
      break
    case 'TIME MACHINE':
      body = <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>
      break
    case 'INVESTIGATION':
      body = <><circle cx="11" cy="11" r="6" /><path d="m20 20-4.2-4.2" /></>
      break
    case 'DOSSIER':
      body = <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      break
    case 'WATCHLIST':
      body = <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>
      break
    case 'DATA VAULT':
      body = <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>
      break
    case 'REPORTS':
      body = <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6" />
      break
    case 'AI ASSISTANT':
      body = <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
      break
    default:
      body = <><path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></>
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {body}
    </svg>
  )
}
