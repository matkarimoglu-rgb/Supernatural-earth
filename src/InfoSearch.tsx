import { useState } from 'react'
import { useLang } from './i18n'
import { tx } from './lang'

type Hit = { title: string; url: string; lang: string; snippet: string }
type Art = { title: string; extract: string; url: string; lang: string; description?: string }

const looksRu = (s: string) => /[а-яё]/i.test(s)

async function wikiSearch(lang: string, term: string): Promise<Hit[]> {
  const u =
    `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&origin=*&srsearch=` +
    encodeURIComponent(term)
  const j = await fetch(u).then((r) => r.json())
  return (j.query?.search ?? []).map((s: any) => ({
    title: s.title,
    snippet: String(s.snippet).replace(/<[^>]+>/g, ''),
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, '_'))}`,
    lang,
  }))
}

async function article(h: Hit): Promise<Art> {
  const r = await fetch(`https://${h.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(h.title)}`)
  if (!r.ok) return { title: h.title, extract: h.snippet, url: h.url, lang: h.lang }
  const j = await r.json()
  return {
    title: j.title || h.title,
    description: j.description,
    extract: j.extract || h.snippet,
    url: j.content_urls?.desktop?.page || h.url,
    lang: h.lang,
  }
}

export default function InfoSearch() {
  useLang()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const [art, setArt] = useState<Art | null>(null)
  const [news, setNews] = useState<any[]>([])
  const [msg, setMsg] = useState('')

  async function run() {
    const term = q.trim()
    if (!term) return
    setMsg(tx('Поиск...', 'Searching...'))
    setArt(null)
    setNews([])
    const lang = looksRu(term) ? 'ru' : 'en'
    try {
      let h = await wikiSearch(lang, term)
      if (!h.length && lang === 'ru') h = await wikiSearch('en', term)
      setHits(h)
      setMsg(h.length ? '' : tx('В Википедии ничего не найдено. Используйте ссылку Google ниже.', 'Nothing in Wikipedia. Use the Google link below.'))
      if (h[0]) setArt(await article(h[0]))
    } catch {
      setMsg(tx('Ошибка поиска в Википедии', 'Wikipedia search error'))
    }
    fetch(`/api/news?src=google&lang=${lang}&q=${encodeURIComponent(term)}`)
      .then((r) => r.json())
      .then((j) => setNews((j.items || []).slice(0, 5)))
      .catch(() => {})
  }

  async function pick(h: Hit) {
    setMsg('')
    setArt(await article(h))
  }

  return (
    <>
      <h2>{tx('ПОИСК В ИНФОРМАЦИИ', 'INFO SEARCH')}</h2>
      <input
        className="input"
        style={{ textTransform: 'none' }}
        value={q}
        placeholder={tx('Человек, тема или событие', 'Person, topic or event')}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && run()}
      />
      <div className="chips">
        <button className="chip on" onClick={run}>{tx('Найти', 'Search')}</button>
        {q.trim() && (
          <a className="chip" href={`https://www.google.com/search?q=${encodeURIComponent(q.trim())}`} target="_blank" rel="noreferrer">
            {tx('Искать в Google', 'Search on Google')}
          </a>
        )}
      </div>
      {msg && <p className={msg.includes('Ошибка') || msg.includes('error') ? 'err' : 'dim'}>{msg}</p>}

      {hits.length > 1 && (
        <div className="chips">
          {hits.map((h) => (
            <button key={h.lang + h.title} className="chip" onClick={() => pick(h)}>{h.title}</button>
          ))}
        </div>
      )}

      {art && (
        <>
          <p><b>{art.title}</b></p>
          {art.description && <p className="dim">{art.description}</p>}
          <p>{art.extract.slice(0, 900)}{art.extract.length > 900 ? '…' : ''}</p>
          <p className="dim">
            <a href={art.url} target="_blank" rel="noreferrer">
              {tx('Статья в Википедии', 'Wikipedia article')} ({art.lang})
            </a>
          </p>
        </>
      )}

      {news.length > 0 && (
        <>
          <h2>{tx('НОВОСТИ ПО ЗАПРОСУ', 'NEWS FOR QUERY')}</h2>
          {news.map((a, i) => (
            <a key={i} className="item" href={a.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
              {a.title}<small>{a.source}</small>
            </a>
          ))}
        </>
      )}
    </>
  )
}
