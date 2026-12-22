import { t, useLang } from './i18n'
import ThemeSwitch from './ThemeSwitch'
import logoUrl from './logo.png'

const TZS = [
  'UTC', 'Asia/Tashkent', 'Europe/Moscow', 'Europe/London', 'Europe/Berlin', 'Europe/Istanbul',
  'Asia/Dubai', 'Asia/Almaty', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo',
  'Australia/Sydney', 'America/New_York', 'America/Chicago', 'America/Los_Angeles',
]

type Props = {
  query: string
  setQuery: (s: string) => void
  onSearch: () => void
  tz: string
  setTz: (s: string) => void
  timeText: string
  sources: number
}

export default function Header(p: Props) {
  useLang()
  return (
    <header className="glass obsHead">
      <div className="obsRow obsRow1">
        <div className="brand">
          <img className="brandMark" src={logoUrl} alt="" />
          <div className="logo">EAGLE EYE</div>
        </div>
        <input
          className="search"
          placeholder={t('SEARCH')}
          value={p.query}
          onChange={(e) => p.setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && p.onSearch()}
        />
        <select className="search tz" aria-label={t('TZ')} value={p.tz} onChange={(e) => p.setTz(e.target.value)}>
          {TZS.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
        <div className="utc">{p.timeText}</div>
        <ThemeSwitch />
        <div className="utc">{t('SOURCES')}: {p.sources}</div>
      </div>
    </header>
  )
}
