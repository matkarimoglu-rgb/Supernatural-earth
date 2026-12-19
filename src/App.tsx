import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import Icon from './icons'
import Sky from './sky'
import AirPanel from './AirPanel'
import TravelerPanel from './TravelerPanel'
import SatPanel, { Raster } from './SatPanel'
import EventsPanel from './EventsPanel'
import NewsPanel from './NewsPanel'
import CityPanel from './CityPanel'
import SoonPanel from './SoonPanel'
import { MODULES, Place } from './lib'
import { LAYERS, runSource, describe, Result, Sel, Bounds, FC } from './sources'

const SOON = [
  'MARITIME', 'LAND TRANSPORT', 'INVESTIGATION', 'DOSSIER', 'WATCHLIST',
  'DATA VAULT', 'REPORTS', 'AI ASSISTANT', 'SYSTEM SETTINGS',
]

export default function App() {
  const [active, setActive] = useState('COMMAND CENTER')
  const [now, setNow] = useState(new Date())
  const [globe, setGlobe] = useState(true)
  const [vis, setVis] = useState<Record<string, boolean>>({ quakes: true, events: true, planes: false })
  const [data, setData] = useState<Record<string, FC>>({})
  const [raster, setRaster] = useState<Raster>(null)
  const [results, setResults] = useState<Result[]>([])
  const [lastUpdate, setLastUpdate] = useState('нет данных')
  const [selected, setSelected] = useState<Sel | null>(null)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const [query, setQuery] = useState('')
  const [searchMsg, setSearchMsg] = useState('')
  const [target, setTarget] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [place, setPlace] = useState<Place | null>(null)
  const [infoOpen, setInfoOpen] = useState(true)
  const [skyPos, setSkyPos] = useState({ lat: 41.3, lng: 64.5 })
  const bounds = useRef<Bounds | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  function openModule(m: string) {
    setActive(m)
    setSelected(null)
    if (m === 'AIR TRAFFIC') setVis({ quakes: false, events: false, planes: true })
    else if (m === 'SATELLITE') setVis({ quakes: false, events: false, planes: false })
    else if (m === 'TIME MACHINE') setVis({ quakes: true, events: false, planes: false })
    else if (['TRAVELER', 'NATURAL EVENTS', 'CITY INTELLIGENCE', 'WEATHER'].includes(m))
      setVis({ quakes: true, events: true, planes: false })
  }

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
      setPlace({ name: 'Координаты ' + m[1] + ', ' + m[2], lat: +m[1], lng: +m[2] })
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
      setPlace({ name: res[0].display_name, lat: +res[0].lat, lng: +res[0].lon })
      setSearchMsg(res[0].display_name)
    } catch {
      setSearchMsg('Ошибка поиска')
    }
  }

  function centerPlace() {
    const b = bounds.current
    if (!b) return
    const lat = (b.lamin + b.lamax) / 2
    const lng = (b.lomin + b.lomax) / 2
    setPlace({ name: 'Центр карты ' + lat.toFixed(2) + ', ' + lng.toFixed(2), lat, lng })
  }

  function pickFeature(layer: string, f: any) {
    const c = f.geometry.coordinates
    setSelected(describe(layer, f.properties, c))
    setTarget({ lng: c[0], lat: c[1], zoom: layer === 'planes' ? 7 : 5, n: Date.now() })
  }

  function setQuakes(f: FC) {
    setData((d) => ({ ...d, quakes: f }))
    setVis((v) => ({ ...v, quakes: true }))
  }

  const okCount = results.filter((r) => r.ok).length
  const planes = (data.planes?.features ?? []) as any[]
  const generic = active === 'COMMAND CENTER' || active === 'LIVE MAP'

  return (
    <>
      <Sky lat={skyPos.lat} lng={skyPos.lng} />
      <div className="mapbg">
        <MapView
          globe={globe}
          data={data}
          vis={vis}
          raster={raster}
          target={target}
          onSelect={setSelected}
          onCursor={(lng, lat) => setCursor([lng, lat])}
          onBounds={(b) => {
            bounds.current = b
            setSkyPos({ lat: (b.lamin + b.lamax) / 2, lng: (b.lomin + b.lomax) / 2 })
          }}
        />
      </div>

      <div className={'app' + (infoOpen ? '' : ' closed')}>
        <header className="glass top">
          <div className="logo">HASTINAKOG</div>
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
          {MODULES.map(([id, ru]) => (
            <button
              key={id}
              title={ru}
              className={'nav' + (id === active ? ' on' : '')}
              onClick={() => openModule(id)}
            >
              <Icon name={id} />
              <span>{id}</span>
            </button>
          ))}
        </nav>

        <main className="stage">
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
          {!infoOpen && (
            <button className="chip infotoggle" onClick={() => setInfoOpen(true)}>ИНФОРМАЦИЯ</button>
          )}
          {SOON.includes(active) && <div className="badge">{active}: в разработке</div>}
          {searchMsg && <div className="searchmsg">{searchMsg}</div>}
          <div className="coords">{cursor ? `${cursor[1].toFixed(4)}, ${cursor[0].toFixed(4)}` : '—'}</div>
        </main>

        {infoOpen && (
          <aside className="glass info">
            <div className="infohead">
              <span>ПАНЕЛЬ</span>
              <button className="chip" onClick={() => setInfoOpen(false)}>Свернуть</button>
            </div>

            {active === 'AIR TRAFFIC' && <AirPanel planes={planes} onPick={(f) => pickFeature('planes', f)} />}
            {(active === 'TRAVELER' || active === 'WEATHER') && (
              <TravelerPanel place={place} data={data} onCenter={centerPlace} />
            )}
            {(active === 'SATELLITE' || active === 'TIME MACHINE') && (
              <SatPanel key={active} mode={active} onRaster={setRaster} onQuakes={setQuakes} />
            )}
            {active === 'NATURAL EVENTS' && <EventsPanel data={data} onPick={pickFeature} />}
            {active === 'WORLD EVENTS' && <NewsPanel />}
            {active === 'CITY INTELLIGENCE' && <CityPanel place={place} />}
            {SOON.includes(active) && <SoonPanel id={active} />}

            {generic && (
              <>
                <h2>ИНФОРМАЦИЯ</h2>
                {!selected && (
                  <p className="dim">Объект не выбран. Включите слои, нажмите UPDATE DATA и выберите точку на карте.</p>
                )}
              </>
            )}

            {selected && (
              <>
                <h2>ОБЪЕКТ</h2>
                <p><b>{selected.title}</b></p>
                {selected.rows.map(([k, v]) => (
                  <p key={k} className="dim">{k}: {v}</p>
                ))}
                {selected.url && (
                  <p className="dim"><a href={selected.url} target="_blank" rel="noreferrer">Источник события</a></p>
                )}
              </>
            )}

            <h2>ИСТОЧНИКИ</h2>
            <p className="dim">Последнее обновление: {lastUpdate}</p>
            {results.map((r) => (
              <p key={r.id} className={r.ok ? 'dim' : 'err'}>
                {r.name}: {r.message} ({r.ms} мс)
              </p>
            ))}
            <h2>ХРАНИЛИЩЕ</h2>
            <p className="dim">Облако не подключено. После обновления страницы данные сбрасываются. Это следующий шаг.</p>
          </aside>
        )}
      </div>
    </>
  )
}
