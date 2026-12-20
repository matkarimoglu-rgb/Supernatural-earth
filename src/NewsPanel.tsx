import { useEffect, useState } from 'react'
import { Place } from './lib'
import { useLang } from './i18n'
import { tx } from './lang'

const fmt = (s: string) => {
  const d = new Date(s)
  return isNaN(+d) ? s : d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
}

export default function NewsPanel({ place }: { place: Place | null }) {
  useLang()
  const NEWS: [string, string][] = [
    ['all', tx('Все источники', 'All sources')],
    ['google', 'Google News'],
    ['bbc', 'BBC World'],
    ['bbcru', 'BBC Русская'],
    ['cnn', 'CNN'],
    ['aljazeera', 'Al Jazeera'],
  ]
  const VIDEO: [string, string][] = [
    ['ytbbc', 'BBC News'],
    ['ytaj', 'Al Jazeera'],
    ['ytdw', 'DW News'],
    ['ytcnn', 'CNN'],
    ['ytsky', 'Sky News'],
  ]
  const [mode, setMode] = useState<'news' | 'video'>('news')
  const [src, setSrc] = useState('all')
  const [q, setQ] = useState('')
  const [lang, setLang] = useState('ru')
  const [items, setItems] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const topic = place ? (place.short || place.name.split(',')[0]).trim() : ''

  async function load(s: string, query: string, l: string) {
    setMsg(tx('Загрузка...', 'Loading...'))
    setItems([])
    try {
      const r = await fetch('/api/news?src=' + s + '&q=' + encodeURIComponent(query) + '&lang=' + l)
      const j = await r.json()
      if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status)
      setItems(j.items || [])
      setMsg(tx('Материалов: ', 'Items: ') + (j.items || []).length)
    } catch (e: any) {
      setMsg(tx('Ошибка: ', 'Error: ') + e.message)
    }
  }

  useEffect(() => {
    setMode('news')
    setSrc('all')
    setQ(topic)
    load('all', topic, lang)
  }, [topic])

  const list = mode === 'news' ? NEWS : VIDEO
  const searchable = src === 'all' || src === 'google'

  return (
    <>
      <h2>{tx('МИРОВЫЕ СОБЫТИЯ', 'WORLD EVENTS')}</h2>
      <p className="dim">
        {topic
          ? tx('Новости по точке: ', 'News for: ') + topic
          : tx('Нажмите на карту, чтобы получить новости по точке.', 'Click the map to get news for a point.')}
      </p>
      <div className="chips">
        <button className={'chip' + (mode === 'news' ? ' on' : '')} onClick={() => { setMode('news'); setSrc('all'); load('all', q, lang) }}>
          {tx('Новости', 'News')}
        </button>
        <button className={'chip' + (mode === 'video' ? ' on' : '')} onClick={() => { setMode('video'); setSrc('ytbbc'); load('ytbbc', q, lang) }}>
          {tx('Видео', 'Video')}
        </button>
        <button className="chip" onClick={() => { setQ(''); setMode('news'); setSrc('all'); load('all', '', lang) }}>
          {tx('Весь мир', 'Whole world')}
        </button>
      </div>
      <div className="chips">
        {list.map(([id, name]) => (
          <button key={id} className={'chip' + (src === id ? ' on' : '')} onClick={() => { setSrc(id); load(id, q, lang) }}>
            {name}
          </button>
        ))}
      </div>
      {searchable && (
        <>
          <input
            className="input"
            style={{ textTransform: 'none' }}
            value={q}
            placeholder={tx('Тема, например: Ташкент или землетрясение', 'Topic, e.g. Tashkent or earthquake')}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(src, q, lang)}
          />
          <div className="chips">
            <button className={'chip' + (lang === 'ru' ? ' on' : '')} onClick={() => { setLang('ru'); load(src, q, 'ru') }}>RU</button>
            <button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => { setLang('en'); load(src, q, 'en') }}>EN</button>
            <button className="chip on" onClick={() => load(src, q, lang)}>{tx('Найти', 'Search')}</button>
          </div>
        </>
      )}
      {msg && <p className={msg.includes('Ошибка') || msg.includes('Error') ? 'err' : 'dim'}>{msg}</p>}
      {items.map((a, i) => (
        <a key={i} className="item" href={a.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
          {a.image && (
            <img
              className="thumb"
              src={a.image}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
            />
          )}
          {a.title}
          <small>
            {mode === 'video' ? tx('Видео на YouTube · ', 'YouTube video · ') : ''}
            {a.source ? a.source + ' · ' : ''}
            {fmt(a.date)}
          </small>
        </a>
      ))}
      <p className="dim">{tx('Заголовки, превью и ссылки на оригиналы. Достоверность не проверяется.', 'Headlines, previews and links to originals. Accuracy is not checked.')}</p>
    </>
  )
}
