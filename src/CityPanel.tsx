import { useEffect, useState } from 'react'
import { Place } from './lib'

const J = (u: string) => fetch(u).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })

async function wikiSummary(lang: string, title: string) {
  return J(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
}

async function wikidataId(lang: string, title: string): Promise<string | null> {
  const j = await J(`https://${lang}.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&format=json&origin=*&titles=${encodeURIComponent(title)}`)
  const p: any = Object.values(j.query.pages)[0]
  return p?.pageprops?.wikibase_item ?? null
}

async function populationHistory(id: string) {
  const j = await J(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${id}&props=claims&format=json&origin=*`)
  const claims: any[] = j.entities[id]?.claims?.P1082 ?? []
  return claims
    .map((c) => ({
      v: c.mainsnak?.datavalue?.value?.amount,
      y: c.qualifiers?.P585?.[0]?.datavalue?.value?.time?.slice(1, 5) ?? 'н/д',
    }))
    .filter((x) => x.v)
    .map((x) => ({ v: Math.round(+x.v), y: x.y }))
    .sort((a, b) => String(a.y).localeCompare(String(b.y)))
}

export default function CityPanel({ place }: { place: Place | null }) {
  const [info, setInfo] = useState<any>(null)
  const [pop, setPop] = useState<{ v: number; y: string }[]>([])
  const [news, setNews] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const title = place ? (place.short || place.name.split(',')[0]).trim() : ''

  useEffect(() => {
    if (!title) return
    let stop = false
    setInfo(null); setPop([]); setNews([]); setMsg('Загрузка...')

    const main = wikiSummary('ru', title).catch(() => wikiSummary('en', title))
    const hist = main.then(async (s) => {
      const lang = s.lang || 'ru'
      const id = await wikidataId(lang, s.title)
      return id ? populationHistory(id) : []
    }).catch(() => [])
    const nw = J('/api/news?src=all&lang=ru&q=' + encodeURIComponent(title)).then((j) => j.items || []).catch(() => [])

    Promise.all([main, hist, nw]).then(([s, h, n]) => {
      if (stop) return
      setInfo(s); setPop(h); setNews(n.slice(0, 8)); setMsg('')
    }).catch(() => {
      if (!stop) setMsg('Статья не найдена для «' + title + '». Попробуйте более точное название.')
    })
    return () => { stop = true }
  }, [title])

  if (!place) return <><h2>ГОРОД</h2><p className="dim">Нажмите на карту, чтобы выбрать место.</p></>

  return (
    <>
      <h2>ИНФОРМАЦИЯ О ГОРОДЕ</h2>
      <p><b>{info?.title || title}</b></p>
      <p className="dim">{place.lat.toFixed(3)}, {place.lng.toFixed(3)}</p>
      {msg && <p className={msg.includes('не найдена') ? 'err' : 'dim'}>{msg}</p>}
      {info?.description && <p className="dim">{info.description}</p>}
      {info?.extract && <p>{info.extract.slice(0, 700)}{info.extract.length > 700 ? '…' : ''}</p>}
      {info?.content_urls?.desktop?.page && (
        <p className="dim"><a href={info.content_urls.desktop.page} target="_blank" rel="noreferrer">Статья целиком (история)</a></p>
      )}

      <h2>ЧИСЛЕННОСТЬ ПО ГОДАМ</h2>
      {pop.length ? pop.map((x, i) => (
        <div key={i} className="row"><span>{x.y}</span><b>{x.v.toLocaleString('ru-RU')}</b></div>
      )) : <p className="dim">Исторических данных о численности в Викиданных нет.</p>}

      <h2>НОВОСТИ</h2>
      {news.length ? news.map((a, i) => (
        <a key={i} className="item" href={a.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
          {a.title}<small>{a.source}</small>
        </a>
      )) : <p className="dim">Свежих новостей по названию нет.</p>}
    </>
  )
}
