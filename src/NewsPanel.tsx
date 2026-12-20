import { useEffect, useState } from 'react'
import { Place } from './lib'

const NEWS: [string, string][] = [
  ['google', 'Google News'], ['bbc', 'BBC World'], ['bbcru', 'BBC Русская'],
  ['cnn', 'CNN'], ['aljazeera', 'Al Jazeera'],
]
const VIDEO: [string, string][] = [
  ['ytbbc', 'BBC News'], ['ytaj', 'Al Jazeera'], ['ytdw', 'DW News'],
  ['ytcnn', 'CNN'], ['ytsky', 'Sky News'],
]

const fmt = (s: string) => {
  const d = new Date(s)
  return isNaN(+d) ? s : d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
}

export default function NewsPanel({ place }: { place: Place | null }) {
  const [mode, setMode] = useState<'news' | 'video'>('news')
  const [src, setSrc] = useState('google')
  const [q, setQ] = useState('')
  const [lang, setLang] = useState('ru')
  const [items, setItems] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const topic = place ? place.short || place.name.split(',')[0] : ''

  async function load(s: string, query: string, l: string) {
    setMsg('Загрузка...')
    setItems([])
    try {
      const r = await fetch('/api/news?src=' + s + '&q=' + encodeURIComponent(query) + '&lang=' + l)
      let j: any
      try {
        j = await r.json()
      } catch {
        throw new Error('функция /api/news не найдена: папка api должна лежать в корне репозитория')
      }
      if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status)
      setItems(j.items || [])
      setMsg('Материалов: ' + (j.items || []).length)
    } catch (e: any) {
      setMsg('Новости: ошибка (' + e.message + ')')
    }
  }

  useEffect(() => {
    if (topic) {
      setMode('news')
      setSrc('google')
      setQ(topic)
      load('google', topic, lang)
    } else {
      load('google', '', lang)
    }
  }, [topic])

  const list = mode === 'news' ? NEWS : VIDEO

  return (
    <>
      <h2>МИРОВЫЕ СОБЫТИЯ</h2>
      <p className="dim">
        {topic ? 'Новости по точке: ' + topic + '. Нажмите на карту, чтобы выбрать другую.' : 'Нажмите на карту, чтобы получить новости по точке.'}
      </p>
      <div className="chips">
        <button className={'chip' + (mode === 'news' ? ' on' : '')} onClick={() => { setMode('news'); setSrc('google'); load('google', q, lang) }}>Новости</button>
        <button className={'chip' + (mode === 'video' ? ' on' : '')} onClick={() => { setMode('video'); setSrc('ytbbc'); load('ytbbc', q, lang) }}>Видео</button>
        {topic && <button className="chip" onClick={() => { setQ(''); setMode('news'); setSrc('google'); load('google', '', lang) }}>Весь мир</button>}
      </div>
      <div className="chips">
        {list.map(([id, name]) => (
          <button key={id} className={'chip' + (src === id ? ' on' : '')} onClick={() => { setSrc(id); load(id, q, lang) }}>
            {name}
          </button>
        ))}
      </div>
      {src === 'google' && (
        <>
          <input
            className="input"
            style={{ textTransform: 'none' }}
            value={q}
            placeholder="Тема, например: Ташкент или землетрясение"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load('google', q, lang)}
          />
          <div className="chips">
            <button className={'chip' + (lang === 'ru' ? ' on' : '')} onClick={() => { setLang('ru'); load('google', q, 'ru') }}>RU</button>
            <button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => { setLang('en'); load('google', q, 'en') }}>EN</button>
            <button className="chip on" onClick={() => load('google', q, lang)}>Найти</button>
          </div>
        </>
      )}
      {msg && <p className={msg.includes('ошибка') ? 'err' : 'dim'}>{msg}</p>}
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
            {mode === 'video' ? 'Видео на YouTube · ' : ''}
            {a.source ? a.source + ' · ' : ''}
            {fmt(a.date)}
          </small>
        </a>
      ))}
      <p className="dim">Заголовки, превью и ссылки на оригиналы. Достоверность не проверяется.</p>
    </>
  )
}
