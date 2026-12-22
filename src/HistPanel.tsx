import { useEffect, useState } from 'react'
import { FC } from './sources'
import { tx } from './lang'
import { useLang } from './i18n'

const LIST = 'https://api.github.com/repos/aourednik/historical-basemaps/contents/geojson'
const RAW = 'https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/'

type Props = { name: string | null; onData: (f: FC | null) => void; onPick: (name: string) => void }

const yLabel = (y: number) => (y < 0 ? -y + tx(' до н.э.', ' BC') : y + tx(' н.э.', ' AD'))

// Цвет государства из его названия: одно и то же государство всегда одного цвета
const hue = (s: string) => {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

export default function HistPanel({ name, onData, onPick }: Props) {
  useLang()
  const [years, setYears] = useState<{ y: number; file: string }[]>([])
  const [idx, setIdx] = useState(0)
  const [names, setNames] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [wiki, setWiki] = useState<any>(null)

  useEffect(() => {
    let stop = false
    setMsg(tx('Загрузка списка периодов...', 'Loading periods...'))
    fetch(LIST)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then((list: any[]) => {
        if (stop) return
        const ys = list
          .map((f) => { const m = /world_(-?\d+)\.geojson$/.exec(f.name); return m ? { y: +m[1], file: f.name } : null })
          .filter(Boolean) as { y: number; file: string }[]
        ys.sort((a, b) => a.y - b.y)
        setYears(ys)
        const near = ys.findIndex((x) => x.y >= 1000)
        setIdx(near >= 0 ? near : Math.max(0, ys.length - 1))
        setMsg(ys.length ? '' : tx('Периоды не найдены', 'No periods found'))
      })
      .catch((e) => { if (!stop) setMsg(tx('Ошибка списка периодов: ', 'Period list error: ') + e.message) })
    return () => { stop = true }
  }, [])

  useEffect(() => {
    const y = years[idx]
    if (!y) return
    let stop = false
    setMsg(tx('Загрузка границ: ', 'Loading borders: ') + yLabel(y.y) + '...')
    fetch(RAW + y.file)
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then((j: FC) => {
        if (stop) return
        const colored: FC = {
          type: 'FeatureCollection',
          features: j.features.map((f: any) => ({
            ...f,
            properties: { ...f.properties, color: `hsl(${hue(String(f.properties?.NAME || ''))}, 55%, 52%)` },
          })),
        }
        onData(colored)
        const set = new Set<string>()
        for (const f of j.features as any[]) if (f.properties?.NAME) set.add(String(f.properties.NAME))
        setNames(Array.from(set).sort())
        setMsg(tx('Государств и образований: ', 'Entities: ') + j.features.length)
      })
      .catch((e) => { if (!stop) setMsg(tx('Ошибка границ: ', 'Border error: ') + e.message) })
    return () => { stop = true }
  }, [idx, years])

  useEffect(() => () => onData(null), [])

  useEffect(() => {
    if (!name) { setWiki(null); return }
    let stop = false
    setWiki(null)
    ;(async () => {
      for (const lang of ['ru', 'en']) {
        try {
          const r = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`)
          if (r.ok) {
            const j = await r.json()
            if (!stop) setWiki({ ...j, lang })
            return
          }
        } catch {}
      }
      if (!stop) setWiki({ title: name, extract: tx('В Википедии не найдено.', 'Not found in Wikipedia.'), lang: '' })
    })()
    return () => { stop = true }
  }, [name])

  const cur = years[idx]

  return (
    <>
      <h2>{tx('МАШИНА ВРЕМЕНИ', 'TIME MACHINE')}</h2>
      {cur && (
        <>
          <p className="histYear"><b>{yLabel(cur.y)}</b></p>
          <input
            className="histRange"
            type="range"
            min={0}
            max={Math.max(0, years.length - 1)}
            value={idx}
            onChange={(e) => setIdx(+e.target.value)}
          />
          <div className="histRow">
            <span>{yLabel(years[0].y)}</span>
            <span>{yLabel(years[years.length - 1].y)}</span>
          </div>
        </>
      )}
      {msg && <p className={msg.includes('Ошибка') || msg.includes('error') ? 'err' : 'dim'}>{msg}</p>}

      {name && (
        <>
          <h2>{tx('ГОСУДАРСТВО', 'STATE')}</h2>
          {!wiki && <p className="dim">{tx('Загрузка описания...', 'Loading description...')}</p>}
          {wiki && (
            <>
              <p><b>{wiki.title}</b></p>
              {wiki.description && <p className="dim">{wiki.description}</p>}
              <p>{String(wiki.extract || '').slice(0, 700)}{String(wiki.extract || '').length > 700 ? '…' : ''}</p>
              {wiki.content_urls?.desktop?.page && (
                <p className="dim"><a href={wiki.content_urls.desktop.page} target="_blank" rel="noreferrer">{tx('Статья', 'Article')}</a></p>
              )}
            </>
          )}
        </>
      )}

      {names.length > 0 && (
        <>
          <h2>{tx('ТЕРРИТОРИИ ЭТОГО ПЕРИОДА', 'TERRITORIES OF THIS PERIOD')}</h2>
          <div className="chips">
            {names.slice(0, 60).map((n) => (
              <button key={n} className={'chip' + (n === name ? ' on' : '')} onClick={() => onPick(n)}>{n}</button>
            ))}
          </div>
        </>
      )}

      <p className="dim">
        {tx(
          'Источник границ: aourednik/historical-basemaps (GitHub). Границы приблизительные. Проверьте лицензию данных перед коммерческим использованием.',
          'Border source: aourednik/historical-basemaps (GitHub). Borders are approximate. Check the data license before commercial use.'
        )}
      </p>
    </>
  )
}
