import { useState } from 'react'

const TOPICS = ['earthquake OR flood OR wildfire', 'Uzbekistan', 'aviation', 'economy']

const fmt = (s: string) =>
  String(s).replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2}).*/, '$1-$2-$3 $4:$5') + ' UTC'

export default function NewsPanel() {
  const [q, setQ] = useState(TOPICS[0])
  const [items, setItems] = useState<any[]>([])
  const [msg, setMsg] = useState('')

  async function load(query: string) {
    setMsg('Загрузка...')
    setItems([])
    try {
      const url =
        'https://api.gdeltproject.org/api/v2/doc/doc?query=' + encodeURIComponent(query) +
        '&mode=artlist&maxrecords=20&format=json&sort=datedesc'
      const r = await fetch(url)
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const t = await r.text()
      let j: any
      try {
        j = JSON.parse(t)
      } catch {
        throw new Error(t.slice(0, 90))
      }
      setItems(j.articles || [])
      setMsg('Найдено материалов: ' + (j.articles || []).length)
    } catch (e: any) {
      setMsg('GDELT: ошибка (' + (e.message === 'Failed to fetch' ? 'сеть или CORS' : e.message) + ')')
    }
  }

  return (
    <>
      <h2>МИРОВЫЕ СОБЫТИЯ</h2>
      <div className="chips">
        {TOPICS.map((t) => (
          <button key={t} className={'chip' + (q === t ? ' on' : '')} onClick={() => { setQ(t); load(t) }}>
            {t.length > 16 ? 'Бедствия' : t}
          </button>
        ))}
      </div>
      <input
        className="input"
        style={{ textTransform: 'none' }}
        value={q}
        placeholder="Тема на английском, например: Tashkent"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && load(q)}
      />
      <div className="chips">
        <button className="chip on" onClick={() => load(q)}>Найти</button>
      </div>
      {msg && <p className={msg.includes('ошибка') ? 'err' : 'dim'}>{msg}</p>}
      {items.map((a, i) => (
        <a key={i} className="item" href={a.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
          {a.title}
          <small>{a.domain} · {a.sourcecountry} · {fmt(a.seendate)}</small>
        </a>
      ))}
      <p className="dim">
        Источник: GDELT. Это заголовки изданий, достоверность не проверяется. Сверяйте с независимыми источниками.
      </p>
    </>
  )
}
