import TopInfo from './TopInfo'
import { t, useLang } from './i18n'
import { Place } from './lib'

type Props = {
  place: Place | null
  loading: boolean
  onUpdate: () => void
  live: boolean
  onLive: () => void
  liveSec: number
  onCycle: () => void
}

export default function ControlWin(p: Props) {
  useLang()
  return (
    <section className="glass ctrlwin">
      <TopInfo place={p.place} />
      <div className="ctrlBtns">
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
    </section>
  )
}
