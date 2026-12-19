import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import { LAYERS, runSource, Result, Sel, Bounds, FC } from './sources'

const MODULES = [
  'COMMAND CENTER', 'LIVE MAP', 'AIR TRAFFIC', 'MARITIME',
  'LAND TRANSPORT', 'WEATHER', 'SATELLITE', 'NATURAL EVENTS',
  'WORLD EVENTS', 'CITY INTELLIGENCE', 'TIME MACHINE',
  'INVESTIGATION', 'DOSSIER', 'WATCHLIST', 'DATA VAULT',
  'REPORTS', 'AI ASSISTANT', 'SYSTEM SETTINGS',
]
const MAP_MODULES = ['COMMAND CENTER', 'LIVE MAP', 'AIR TRAFFIC', 'NATURAL EVENTS']

export default function App() {
  const [active, setActive] = useState(MODULES[0])
  const [now, setNow] = useState(new Date())
  const [globe, setGlobe] = useState(true)
  const [vis, setVis] = useState<Record<string, boolean>>({ quakes: true, events: true, planes: false })
  const [data, setData] = useState<Record<string, FC>>({})
  const [results, setResults] = useState<Result[]>([])
  const [lastUpdate, setLastUpdate] = useState('нет данных')
  const [selected, setSelected] = useState<Sel | null>(null)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const [query, setQuery] = useState('')
  const [searchMsg, setSearchMsg] = useState('')
  const [target, setTarget] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const bounds = useRef<Bounds | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  async function updateData() {
    const ids = LAYERS.map((l) => l.id).filter((id) => vis[id])
    if (!ids.length) return
    setLoading(true)
    const out = await Promise.all(ids.map((id) => runSource(id, bounds.current)))
    setData((d) => {
      const n = { ...d }
      out.forEach((o) => { if (o.data) n[o.result.id] = o.data })
      return n
    })
    setResults(out.map((o) => o.result))
    if (out.some((o) => o.result.ok)) setLastUpdate(new Date().toISOString().slice(11, 19) + ' UTC')
    setLoading(false)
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
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q))
      const res = await r.json()
      if (!res.length) return setSearchMsg('Ничего не найдено')
      const bb = res[0].boundingbox
      const z = bb ? Math.max(3, Math.min(12, 9 - Math.log2(Math.abs(+bb[1] - +bb[0]) + 0.01))) : 8
      setTarget({ lat: +res[0].lat, lng: +res[0].lon, zoom: z, n: Date.now() })
      setSearchMsg(res[0].display_name)
    } catch {
      setSearchMsg('Ошибка поиска')
    }
  }

  const okCount = results.filter((r) => r.ok).length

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
        <div className="utc">Источников: {okCount}</div>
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
          data={data}
          vis={vis}
          target={target}
          onSelect={setSelected}
          onCursor={(lng, lat) => setCursor([lng, lat])}
          onBounds={(b) => (bounds.current = b)}
        />
        <div className="ctrl">
          <button className={'chip' + (globe ? ' on' : '')} onClick={() => setGlobe(true)}>3D</button>
          <button className={'chip' + (!globe ? ' on' : '')} onClick={() => setGlobe(false)}>2D</button>
          {LAYERS.map((l) => (
            <button
              key={l.id}
              className={'chip' + (vis[l.id] ? ' on' : '')}
              onClick={() => setVis({ ...vis, [l.id]: !vis[l.id] })}
            >
              {l.label}
            </button>
          ))}
        </div>
        {!MAP_MODULES.includes(active) && <div className="badge">{active}: модуль в разработке</div>}
        {searchMsg && <div className="searchmsg">{searchMsg}</div>}
        <div className="coords">{cursor ? `${cursor[1].toFixed(4)}, ${cursor[0].toFixed(4)}` : '—'}</div>
      </main>

      <aside className="glass info">
        <h2>ИНФОРМАЦИЯ</h2>
        {selected ? (
          <>
            <p><b>{selected.title}</b></p>
            {selected.rows.map(([k, v]) => (
              <p key={k} className="dim">{k}: {v}</p>
            ))}
            {selected.url && (
              <p className="dim"><a href={selected.url} target="_blank" rel="noreferrer">Источник события</a></p>
            )}
          </>
        ) : (
          <p className="dim">Объект не выбран. Включите слои, нажмите UPDATE DATA и выберите точку на карте.</p>
        )}

        <h2 style={{ marginTop: 20 }}>ИСТОЧНИКИ</h2>
        <p className="dim">Последнее обновление: {lastUpdate}</p>
        {results.map((r) => (
          <p key={r.id} className={r.ok ? 'dim' : 'err'}>
            {r.name}: {r.message} ({r.ms} мс)
          </p>
        ))}
        <p className="dim" style={{ marginTop: 14 }}>
          Самолёты запрашиваются по текущему виду карты. Приблизьте регион перед обновлением.
        </p>
        <p className="dim">Облачное хранение пока не подключено.</p>
      </aside>
    </div>
  )
}
