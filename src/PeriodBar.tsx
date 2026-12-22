import { tx } from './lang'
import { useLang } from './i18n'

type Props = {
  period: number
  onPeriod: (days: number) => void
  busy: boolean
  onExport: (ids: string[], fmt: 'csv' | 'geojson') => void
}

const PERIODS = [1, 7, 30]

export default function PeriodBar({ period, onPeriod, busy, onExport }: Props) {
  useLang()
  return (
    <section className="glass periodbar">
      <div className="pbRow">
        <span className="pbLabel">{tx('ПЕРИОД СОБЫТИЙ', 'EVENT PERIOD')}</span>
        {PERIODS.map((d) => (
          <button key={d} className={'chip' + (period === d ? ' on' : '')} disabled={busy} onClick={() => onPeriod(d)}>
            {d === 1 ? tx('24 ч', '24 h') : d === 7 ? tx('7 дн', '7 d') : tx('30 дн', '30 d')}
          </button>
        ))}
      </div>
      <div className="pbRow">
        <span className="pbLabel">{tx('ЭКСПОРТ', 'EXPORT')}</span>
        <button className="chip" onClick={() => onExport(['quakes', 'events'], 'csv')}>CSV</button>
        <button className="chip" onClick={() => onExport(['quakes', 'events'], 'geojson')}>GeoJSON</button>
        <button className="chip" onClick={() => onExport(['planes'], 'csv')}>{tx('Самолёты CSV', 'Planes CSV')}</button>
      </div>
      {busy && <p className="dim">{tx('Загрузка периода...', 'Loading period...')}</p>}
    </section>
  )
}
