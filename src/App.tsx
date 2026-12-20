import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import Icon from './icons'
import Sky from './sky'
import AirPanel from './AirPanel'
import TravelerPanel from './TravelerPanel'
import SatPanel, { Raster } from './SatPanel'
import EventsPanel from './EventsPanel'
import NewsPanel from './NewsPanel'
import SoonPanel from './SoonPanel'
import LivePanel from './LivePanel'
import CommandPanel from './CommandPanel'
import CityPanel from './CityPanel'
import MoonPanel from './MoonPanel'
import DossierPage from './DossierPage'
import FlightCard from './flight'
import { runPlanes } from './adsb'
import { loadSats, propagateAll, Sat } from './satellites'
import { MODULES, Place } from './lib'
import { LAYERS, runSource, advance, describe, Result, Sel, Bounds, FC } from './sources'
import ThemeSwitch from './ThemeSwitch'
import Coords from './coords'

const SOON = ['DATA VAULT']
const CHIPS = [...LAYERS.map((l) => ({ id: l.id, label: l.label })), { id: 'sats', label: 'Спутники' }]

const TZS = [
  'UTC', 'Asia/Tashkent', 'Europe/Moscow', 'Europe/London', 'Europe/Berlin', 'Europe/Istanbul',
  'Asia/Dubai', 'Asia/Almaty', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo',
  'Australia/Sydney', 'America/New_York', 'America/Chicago', 'America/Los_Angeles',
]
const clock = (d: Date, tz: string) => {
  try { return d.toLocaleTimeString('ru-RU', { timeZone: tz, hour12: false }) }
  catch { return d.toISOString().slice(11, 19) }
}

const planeSpeed = (p: any) => (p.ground || p.speed == null ? null : p.speed)
const planeCourse = (p: any) => (p.track == null ? null : p.track)
const shipSpeed = (p: any) => (p.sog == null || p.sog >= 102 ? null : p.sog * 1.852)
const shipCourse = (p: any) =>
  p.cog != null && p.cog < 360 ? p.cog : p.heading != null && p.heading < 360 ? p.heading : null

export default function App() {
  const [active, setActive] = useState('COMMAND CENTER')
  const [now, setNow] = useState(new Date())
  const [tz, setTz] = useState('UTC')
  const [globe, setGlobe] = useState(true)
  const [vis, setVis] = useState<Record<string, boolean>>({ quakes: true, events: true, planes: true, ships: true, trains: true, sats: false })
  const [data, setData] = useState<Record<string, FC>>({})
  const [raster, setRaster] = useState<Raster>(null)
  const [results, setResults] = useState<Result[]>([])
  const [satMsg, setSatMsg] = useState('')
  const [lastUpdate, setLastUpdate] = useState('нет данных')
  const [selected, setSelected] = useState<Sel | null>(null)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const [query, setQuery] = useState('')
  const [searchMsg, setSearchMsg] = useState('')
  const [target, setTarget] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [place, setPlace] = useState<Place | null>(null)
  const [infoOpen, setInfoOpen] = useState(true)
  const [navMini, setNavMini] = useState(false)
  const [skyPos, setSkyPos] = useState({ lat: 41.3, lng: 64.5 })
  const [live, setLive] = useState(false)
  const [liveSec, setLiveSec] = useState(60)
  const bounds = useRef<Bounds | null>(null)
  const busy = useRef(false)
  const base = useRef<Record<string, { fc: FC; at: number }>>({})

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

    // Спутники: TLE грузятся один раз, положение уходит в карту каждые 2 секунды
  useEffect(() => {
    if (!vis.sats) return
    let timer: any
    let stop = false
    setSatMsg('CelesTrak: загрузка орбит...')
    loadSats()
      .then((sats: Sat[]) => {
        if (stop) return
        setSatMsg('Спутников рассчитано: ' + sats.length + ' (CelesTrak, SGP4)')
        const tick = () =>
          window.dispatchEvent(new CustomEvent('obs-frame', { detail: { sats: propagateAll(sats, new Date()) } }))
        tick()
        timer = setInterval(tick, 2000)
      })
      .catch((e) => { if (!stop) setSatMsg('CelesTrak: ошибка (' + e.message + ')') })
    return () => { stop = true; clearInterval(timer) }
  }, [vis.sats])

  function openModule(m: string) {
    setActive(m)
    setSelected(null)
    if (m === 'COMMAND CENTER') setVis({ quakes: true, events: true, planes: true, ships: true, trains: true, sats: true })
    else if (m === 'AIR TRAFFIC') setVis({ planes: true })
    else if (m === 'MARITIME') {
      setVis({ ships: true })
      setTarget({ lat: 60.2, lng: 24.0, zoom: 5, n: Date.now() })
    } else if (m === 'LAND TRANSPORT') {
      setVis({ trains: true })
      setTarget({ lat: 63.0, lng: 26.0, zoom: 4.6, n: Date.now() })
    } else if (m === 'SATELLITE') setVis({ sats: true })
    else if (m === 'TIME MACHINE') setVis({ quakes: true })
    else if (m === 'WEATHER' || m === 'NATURAL EVENTS') setVis({ quakes: true, events: true })
    else if (m === 'WORLD EVENTS') setVis({})
  }

  async function updateData() {
    const ids = LAYERS.map((l) => l.id).filter((id) => vis[id])
    if (!ids.length || busy.current) return
    busy.current = true
    setLoading(true)
    const out = await Promise.all(
      ids.map((id) => (id === 'planes' ? runPlanes(bounds.current) : runSource(id, bounds.current)))
    )
    const t = Date.now()
    out.forEach((o) => {
      if (o.data && (o.result.id === 'planes' || o.result.id === 'ships')) base.current[o.result.id] = { fc: o.data, at: t }
    })
    setData((d) => {
      const n = { ...d }
      out.forEach((o) => { if (o.data) n[o.result.id] = o.data })
      return n
    })
    setResults(out.map((o) => o.result))
    if (out.some((o) => o.result.ok)) setLastUpdate(new Date().toISOString().slice(11, 19) + ' UTC')
    if (out.some((o) => o.result.message.includes('429'))) {
      setLive(false)
      setSearchMsg('LIVE остановлен: лимит запросов источника (429)')
    }
    busy.current = false
    setLoading(false)
  }

  const upd = useRef(updateData)
  upd.current = updateData

  useEffect(() => {
    if (!live) return
    upd.current()
    const t = setInterval(() => upd.current(), liveSec * 1000)
    return () => clearInterval(t)
  }, [live, liveSec])

    useEffect(() => {
    if (!live) return
    const t = setInterval(() => {
      const b = base.current
      const n = Date.now()
      const detail: Record<string, FC> = {}
      if (vis.planes && b.planes) detail.planes = advance(b.planes.fc, b.planes.at, n, planeSpeed, planeCourse)
      if (vis.ships && b.ships) detail.ships = advance(b.ships.fc, b.ships.at, n, shipSpeed, shipCourse)
      window.dispatchEvent(new CustomEvent('obs-frame', { detail }))
    }, 1000)
    return () => clearInterval(t)
  }, [live, vis.planes, vis.ships])

  async function choosePoint(lng: number, lat: number) {
    const fb = lat.toFixed(3) + ', ' + lng.toFixed(3)
    setPlace({ name: 'Точка ' + fb, lat, lng })
    setSearchMsg('Точка: ' + fb)
    try {
      const r = await fetch(
        'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=ru&lat=' + lat + '&lon=' + lng
      )
      const j = await r.json()
      if (!j || j.error) return
      const a = j.address || {}
      const short = j.name || a.city || a.town || a.village || a.county || a.state || a.country
      setPlace({ name: j.display_name, lat, lng, short })
      setSearchMsg(j.display_name)
    } catch {}
  }

  async function search() {
    const q = query.trim()
    if (!q) return
    setSearchMsg('Поиск...')
    const m = q.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/)
    if (m) {
      setTarget({ lat: +m[1], lng: +m[2], zoom: 8, n: Date.now() })
      choosePoint(+m[2], +m[1])
      return
    }
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ru&q=' + encodeURIComponent(q))
      const res = await r.json()
      if (!res.length) return setSearchMsg('Ничего не найдено')
      const bb = res[0].boundingbox
      const z = bb ? Math.max(3, Math.min(12, 9 - Math.log2(Math.abs(+bb[1] - +bb[0]) + 0.01))) : 8
      setTarget({ lat: +res[0].lat, lng: +res[0].lon, zoom: z, n: Date.now() })
      setPlace({
        name: res[0].display_name, lat: +res[0].lat, lng: +res[0].lon,
        short: res[0].name || String(res[0].display_name).split(',')[0],
      })
      setSearchMsg(res[0].display_name)
    } catch {
      setSearchMsg('Ошибка поиска')
    }
  }

  function centerPlace() {
    const b = bounds.current
    if (!b) return
    choosePoint((b.lomin + b.lomax) / 2, (b.lamin + b.lamax) / 2)
  }

  function pickFeature(layer: string, f: any) {
    const c = f.geometry.coordinates
    setSelected(describe(layer, f.properties, c))
    setTarget({ lng: c[0], lat: c[1], zoom: ['planes', 'ships', 'trains'].includes(layer) ? 8 : 5, n: Date.now() })
  }

  function setQuakes(f: FC) {
    setData((d) => ({ ...d, quakes: f }))
    setVis((v) => ({ ...v, quakes: true }))
  }

  const okCount = results.filter((r) => r.ok).length
  const planes = (data.planes?.features ?? []) as any[]
  const isDossier = active === 'DOSSIER'
  const icao = selected?.rows.find((r) => r[0] === 'ICAO24')?.[1]

  return (
    <>
      <Sky lat={skyPos.lat} lng={skyPos.lng} />
      <div className="mapbg">
        <MapView
          globe={globe}
          data={data}
          vis={vis}
          raster={raster}
          point={place}
          target={target}
          onSelect={setSelected}
          onCursor={(lng, lat) => window.dispatchEvent(new CustomEvent('obs-cursor', { detail: [lng, lat] }))}
          onPoint={choosePoint}
          onInfo={(s) => setSelected(s as any)}
          onBounds={(b) => {
            bounds.current = b
            setSkyPos({ lat: (b.lamin + b.lamax) / 2, lng: (b.lomin + b.lomax) / 2 })
          }}
        />
      </div>

      <div className={'app' + (infoOpen ? '' : ' closed') + (navMini ? ' mini' : '')}>
        <header className="glass top">
          <div className="logo">OBSIDIAN</div>
          <input
            className="search"
            placeholder="Город, страна или координаты (41.3, 69.2) и Enter"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && search()}
          />
          <select className="search tz" aria-label="Часовой пояс" value={tz} onChange={(e) => setTz(e.target.value)}>
            {TZS.map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
          <div className="utc">{clock(now, tz)}</div>
          <ThemeSwitch />
          <div className="utc">Источников: {okCount}</div>
          <button className="btn" onClick={updateData} disabled={loading}>
            {loading ? 'UPDATING...' : 'UPDATE DATA'}
          </button>
        </header>

        <nav className="glass side">
          <button className="nav navtoggle" title={navMini ? 'Развернуть меню' : 'Свернуть меню'} onClick={() => setNavMini(!navMini)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            <span>СВЕРНУТЬ</span>
          </button>
          {MODULES.map(([id, ru]) => (
            <button key={id} title={ru} className={'nav' + (id === active ? ' on' : '')} onClick={() => openModule(id)}>
              <Icon name={id} />
              <span>{id}</span>
            </button>
          ))}
        </nav>

        {isDossier && <DossierPage />}

        {!isDossier && (
          <main className="stage">
            <div className="ctrl">
              <button className={'chip' + (globe ? ' on' : '')} onClick={() => setGlobe(true)}>3D</button>
              <button className={'chip' + (!globe ? ' on' : '')} onClick={() => setGlobe(false)}>2D</button>
              {CHIPS.map((l) => (
                <button key={l.id} className={'chip' + (vis[l.id] ? ' on' : '')} onClick={() => setVis({ ...vis, [l.id]: !vis[l.id] })}>
                  {l.label}
                </button>
              ))}
              <button className={'chip live' + (live ? ' on' : '')} onClick={() => setLive(!live)}>LIVE</button>
              {live && (
                <button className="chip" onClick={() => setLiveSec(liveSec === 30 ? 60 : liveSec === 60 ? 120 : 30)}>
                  каждые {liveSec} с
                </button>
              )}
            </div>
            {!infoOpen && <button className="chip infotoggle" onClick={() => setInfoOpen(true)}>ИНФОРМАЦИЯ</button>}
            {SOON.includes(active) && <div className="badge">{active}: в разработке</div>}
            {live && (
              <div className="livebadge">
                LIVE: данные обновляются каждые {liveSec} с, между обновлениями движение рассчитывается по скорости и курсу
              </div>
            )}
            {searchMsg && <div className="searchmsg">{searchMsg}</div>}
            <Coords />
          </main>
        )}

        {!isDossier && infoOpen && (
          <aside className="glass info">
            <div className="infohead">
              <span>ПАНЕЛЬ</span>
              <button className="chip" onClick={() => setInfoOpen(false)}>Свернуть</button>
            </div>

            {active === 'COMMAND CENTER' && <CommandPanel place={place} data={data} />}
            {active === 'AIR TRAFFIC' && <AirPanel planes={planes} onPick={(f) => pickFeature('planes', f)} />}
            {active === 'MARITIME' && <LivePanel kind="ships" items={(data.ships?.features ?? []) as any[]} onPick={pickFeature} />}
            {active === 'LAND TRANSPORT' && <LivePanel kind="trains" items={(data.trains?.features ?? []) as any[]} onPick={pickFeature} />}
            {active === 'WEATHER' && (
              <>
                <p className="dim">Выберите точку: нажмите на карту или найдите город в поиске.</p>
                <TravelerPanel place={place} data={data} onCenter={centerPlace} />
              </>
            )}
            {(active === 'SATELLITE' || active === 'TIME MACHINE') && (
              <SatPanel key={active} mode={active} onRaster={setRaster} onQuakes={setQuakes} />
            )}
            {active === 'NATURAL EVENTS' && <EventsPanel data={data} onPick={pickFeature} />}
            {active === 'WORLD EVENTS' && <NewsPanel place={place} />}
            {active === 'CITY' && <CityPanel place={place} />}
            {active === 'MOON' && <MoonPanel />}
            {SOON.includes(active) && <SoonPanel id={active} />}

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
                {icao && <FlightCard icao={icao} callsign={selected.title} />}
              </>
            )}

            <h2>ИСТОЧНИКИ</h2>
            <p className="dim">Последнее обновление: {lastUpdate}</p>
            {results.map((r) => (
              <p key={r.id} className={r.ok ? 'dim' : 'err'}>
                {r.name}: {r.message} ({r.ms} мс)
              </p>
            ))}
            {satMsg && <p className={satMsg.includes('ошибка') ? 'err' : 'dim'}>{satMsg}</p>}
          </aside>
        )}
      </div>
    </>
  )
}
.glass {
  backdrop-filter: blur(12px) saturate(110%) !important;
  -webkit-backdrop-filter: blur(12px) saturate(110%) !important;
}
.cur-a { transition: none !important; }
.chip, .btn, .searchmsg, .coords, .badge, .livebadge {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  background: rgba(40, 43, 48, 0.82) !important;
}
.obs-tip {
  position: absolute; display: none; pointer-events: none; z-index: 5;
  padding: 6px 10px; font-size: 12px; white-space: nowrap; color: #eceef0;
  background: rgba(40, 43, 48, 0.92); border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 12px;
}
.mapview canvas { cursor: inherit; }
