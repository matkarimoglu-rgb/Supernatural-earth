import { t, useLang } from './i18n'
import Logo from './Logo'
import TopInfo from './TopInfo'
import { Place } from './lib'

type Props = {
  query: string
  setQuery: (s: string) => void
  onSearch: () => void
  timeText: string
  place: Place | null
  loading: boolean
  onUpdate: () => void
  live: boolean
  onLive: () => void
  liveSec: number
  onCycle: () => void
}

export default function Header(p: Props) {
  useLang()
  return (
    <header className="glass obsHead">
      <div className="obsRow obsRow1">
        <div className="brand">
          <Logo size={30} />
          <div className="logo">EAGLE EYE</div>
        </div>
        <input
          className="search"
          placeholder={t('SEARCH')}
          value={p.query}
          onChange={(e) => p.setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && p.onSearch()}
        />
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
        <div className="utc">{p.timeText}</div>
      </div>
    </header>
  )
}
