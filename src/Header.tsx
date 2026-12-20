import { t, useLang } from './i18n'
import { Place } from './lib'
import TopInfo from './TopInfo'
import ThemeSwitch from './ThemeSwitch'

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
  loading: boolean
  onUpdate: () => void
  live: boolean
  onLive: () => void
  liveSec: number
  onCycle: () => void
  place: Place | null
}

export default function Header(p: Props) {
  useLang()
  return (
    <header className="glass obsHead">
      <div className="obsRow obsRow1">
        <div className="logo">OBSIDIAN</div>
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
      <div className="obsRow obsRow2">
        <TopInfo place={p.place} />
        <div className="obsActions">
          <button className="glow" onClick={p.onUpdate} disabled={p.loading}>
            {p.loading ? t('UPDATING') : t('UPDATE')}
          </button>
          <button className={'glow' + (p.live ? ' on' : '')} onClick={p.onLive}>
            <i className="dot" />LIVE
          </button>
          {p.live && (
            <button className="glow" onClick={p.onCycle}>
              {t('EVERY')} {p.liveSec} {t('SEC')}
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
