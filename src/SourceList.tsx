import { t } from './i18n'
import { Result } from './sources'

type Props = { results: Result[]; lastUpdate: string; satMsg: string }

export default function SourceList({ results, lastUpdate, satMsg }: Props) {
  return (
    <>
      <h2>{t('SOURCES_H')}</h2>
      <p className="dim">{t('LAST_UPDATE')}: {lastUpdate}</p>
      {results.map((r) => (
        <div key={r.id} className="srcrow">
          <i
            className="sdot"
            style={{
              background: r.ok ? '#7fe3a0' : '#ff7a7a',
              boxShadow: '0 0 8px ' + (r.ok ? '#7fe3a0' : '#ff7a7a'),
            }}
          />
          <span className={r.ok ? 'dim' : 'err'}>{r.name}</span>
          <small className="dim">{r.ok ? r.count + ' · ' + r.ms + ' мс' : r.message}</small>
        </div>
      ))}
      {satMsg && <p className="dim">{satMsg}</p>}
    </>
  )
}
