import { useEffect, useState } from 'react'
import MapView, { Selected } from './MapView'

const MODULES = [
  'COMMAND CENTER', 'LIVE MAP', 'AIR TRAFFIC', 'MARITIME',
  'LAND TRANSPORT', 'WEATHER', 'SATELLITE', 'NATURAL EVENTS',
  'WORLD EVENTS', 'CITY INTELLIGENCE', 'TIME MACHINE',
  'INVESTIGATION', 'DOSSIER', 'WATCHLIST', 'DATA VAULT',
  'REPORTS', 'AI ASSISTANT', 'SYSTEM SETTINGS',
]
const MAP_MODULES = ['COMMAND CENTER', 'LIVE MAP', 'NATURAL EVENTS']
const USGS = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson'

export default function App() {
  const [active, setActive] = useState(MODULES[0])
  const [now, setNow] = useState(new Date())
  const [globe, setGlobe] = useState(true)
  const [showQuakes, setShowQuakes] = useState(true)
  const [quakes, setQuakes] = useState<any>(null)
  const [status, setStatus] = useState('Данные не загружены')
  const [sources, setSources] = useState(0)
  const [selected, setSelected] = useState<Selected | null>(null)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const [query, setQuery] = useState('')
  const [searchMsg, setSearchMsg] = useState('')
  const [target, setTarget] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  async function updateData() {
    setLoading(true)
    setStatus('USGS: запрос...')
    try {
      const r = await fetch(USGS)
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const data = await r.json()
      setQuakes(data)
      setSources(1)
      setStatus(
        `USGS: получено ${data.features.length} событий, ${new Date().toISOString().slice(11, 19)} UTC`
      )
    } catch (e: any) {
      setStatus('USGS: ошибка подключения (' + e.message + ')')
    } finally {
      setLoading(false)
    }
  }

  async function search() {
    const q = query.trim()
    if (!q) return
    setSearchMsg('Поиск...')
    const m = q.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/)
    if (m) {
      setTarget({ lat: +m[1], lng: +m[2], zoom: 8, n: Date.now() })
      setSearchMsg('Координаты: ' + m[1] + ', ' + m[2])
      return
    }
    try {
      const r = await fetch(
        'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q)
      )
      const res = await r.json()
      if (!res.length) return setSearchMsg('Ничего не найдено')
      const z = res[0].boundingbox
        ? Math.max(3, Math.min(12, 9 - Math.log2(Math.abs(+res[0].boundingbox[1] - +res[0].boundingbox[0]) + 0.01)))
        : 8
      setTarget({ lat: +res[0].lat, lng: +res[0].lon, zoom: z, n: Date.now() })
      setSearchMsg(res[0].display_name)
    } catch {
      setSearchMsg('Ошибка поиска')
    }
  }

  return (
    <div className="app">
      <header className="glass top">
        <div className="logo">OBSIDIAN</div>
        <input
          className="search"
          placeholder="Страна, город или координаты (41.3, 69.2) и Enter"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()}
        />
        <div className="utc">UTC {now.toISOString().slice(11, 19)}</div>
        <div className="utc">Источников: {sources}</div>
        <button className="btn" onClick={updateData} disabled={loading}>
          {loading ? 'UPDATING...' : 'UPDATE DATA'}
        </button>
      </header>

      <nav className="glass side">
        {MODULES.map((m) => (
          <button key={m} className={'nav' + (m === active ? ' on' : '')} onClick={() => setActive(m)}>
            {m}
          </button>
        ))}
      </nav>

      <main className="glass map">
        <MapView
          globe={globe}
          showQuakes={showQuakes}
          quakes={quakes}
          target={target}
          onSelect={setSelected}
          onCursor={(lng, lat) => setCursor([lng, lat])}
        />
        <div className="ctrl">
          <button className={'chip' + (globe ? ' on' : '')} onClick={() => setGlobe(true)}>3D</button>
          <button className={'chip' + (!globe ? ' on' : '')} onClick={() => setGlobe(false)}>2D</button>
          <button className={'chip' + (showQuakes ? ' on' : '')} onClick={() => setShowQuakes(!showQuakes)}>
            Землетрясения
          </button>
        </div>
        {!MAP_MODULES.includes(active) && (
          <div className="badge">{active}: модуль в разработке</div>
        )}
        {searchMsg && <div className="searchmsg">{searchMsg}</div>}
        <div className="coords">
          {cursor ? `${cursor[1].toFixed(4)}, ${cursor[0].toFixed(4)}` : '—'}
        </div>
      </main>

      <aside className="glass info">
        <h2>ИНФОРМАЦИЯ</h2>
        {selected ? (
          <>
            <p><b>{selected.title}</b></p>
            <p className="dim">Тип: землетрясение</p>
            <p className="dim">Магнитуда: {selected.mag}</p>
            <p className="dim">Глубина: {selected.depth} км</p>
            <p className="dim">Время: {selected.time}</p>
            <p className="dim">Координаты: {selected.lat.toFixed(3)}, {selected.lng.toFixed(3)}</p>
            <p className="dim">Источник: USGS</p>
            <p className="dim"><a href={selected.url} target="_blank" rel="noreferrer">Страница события</a></p>
          </>
        ) : (
          <p className="dim">Объект не выбран. Нажмите UPDATE DATA, затем на точку на карте.</p>
        )}
        <p className="dim" style={{ marginTop: 16 }}>Статус: {status}</p>
        <p className="dim">Хранение данных в облаке пока не подключено.</p>
      </aside>
    </div>
  )
}
