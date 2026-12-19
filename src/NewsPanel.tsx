import { useEffect, useState } from 'react'

const SRC: [string, string][] = [
  ['google', 'Google News'],
  ['bbc', 'BBC World'],
  ['bbcru', 'BBC Русская'],
  ['cnn', 'CNN'],
  ['aljazeera', 'Al Jazeera'],
]

const fmt = (s: string) => {
  const d = new Date(s)
  return isNaN(+d) ? s : d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
}

export default function NewsPanel() {
  const [src, setSrc] = useState('google')
  const [q, setQ] = useState('')
  const [lang, setLang] = useState('ru')
  const [items, setItems] = useState<any[]>([])
  const [msg, setMsg] = useState('')

  async function load(s: string, query: string, l: string) {
    setMsg('Загрузка...')
    setItems([])
    try {
      const url =
        '/api/news?src=' + s + '&q=' + encodeURIComponent(query) + '&lang=' + l
      const r = await fetch(url)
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
    load('google', '', 'ru')
  }, [])

  return (
    <>
      <h2>МИРОВЫЕ СОБЫТИЯ</h2>
      <div className="chips">
        {SRC.map(([id, name]) => (
          <button
            key={id}
            className={'chip' + (src === id ? ' on' : '')}
            onClick={() => { setSrc(id); load(id, q, lang) }}
          >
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
          {a.title}
          <small>{a.source ? a.source + ' · ' : ''}{fmt(a.date)}</small>
        </a>
      ))}
      <p className="dim">
        Показаны только заголовки и ссылки на оригиналы. Достоверность не проверяется: сверяйте несколько независимых источников.
      </p>
    </>
  )
}
