import { t, useLang } from './i18n'
import Logo from './Logo'

type Props = {
  query: string
  setQuery: (s: string) => void
  onSearch: () => void
  timeText: string
}

export default function Header(p: Props) {
  useLang()
  return (
    <header className="glass obsHead">
      <div className="obsRow obsRow1">
        <div className="brand">
          <Logo size={34} />
          <div className="logo">EAGLE EYE</div>
        </div>
        <input
          className="search"
          placeholder={t('SEARCH')}
          value={p.query}
          onChange={(e) => p.setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && p.onSearch()}
        />
        <div className="utc">{p.timeText}</div>
      </div>
    </header>
  )
}
