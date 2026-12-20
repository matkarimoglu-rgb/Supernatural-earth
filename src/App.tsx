import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import Icon from './icons'
import Sky from './sky'
import AirPanel from './AirPanel'
import TravelerPanel from './TravelerPanel'
import SatPanel, { Raster } from './SatPanel'
import StreetPanel, { CamIcon } from './StreetPanel'
import EventsPanel from './EventsPanel'
import NewsPanel from './NewsPanel'
import SoonPanel from './SoonPanel'
import LivePanel from './LivePanel'
import CommandPanel from './CommandPanel'
import CityPanel from './CityPanel'
import MoonPanel from './MoonPanel'
import DossierPage from './DossierPage'
import FlightCard from './flight'
import ThemeSwitch from './ThemeSwitch'
import TopInfo from './TopInfo'
import { MODULES, Place } from './lib'
import { LAYERS, describe, Result, Sel, Bounds, FC } from './sources'
import { useDataLoader } from './useDataLoader'
import { choosePointFn, searchFn } from './geoSearch'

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

export default function App() {
  const [active, setActive] = useState('COMMAND CENTER')
  const [now, setNow] = useState(new Date())
  const [tz, setTz] = useState('UTC')
  const [globe, setGlobe] = useState(true)
  const [vis, setVis] = useState<Record<string, boolean>>({
    quakes: true, events: true, planes: true, ships: true, trains: true, sats: false,
  })
  const [raster, setRaster] = useState<Raster>(null)
  const [selected, setSelected] = useState<Sel | null>(null)
  const [query, setQuery] = useState('')
  const [searchMsg, setSearchMsg] = useState('')
  const [target, setTarget] = useState<any>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [infoOpen, setInfoOpen] = useState(true)
  const [navMini, setNavMini] = useState(false)
  const [skyPos, setSkyPos] = useState({ lat: 41.3, lng: 64.5 })
  const bounds = useRef<Bounds | null>(null)

  const loader = useDataLoader(vis, bounds, setSearchMsg)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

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
    } else if (m === 'STREET CAMS') setVis({ cams: true })
    else if (m === 'TIME MACHINE') setVis({ quakes: true })
    else if (m === 'WEATHER' || m === 'NATURAL EVENTS') setVis({ quakes: true, events: true })
    else if (m === 'WORLD EVENTS') setVis({})
  }

  async function choosePoint(lng: number, lat: number) {
    await choosePointFn(lng, lat, setPlace, setSearchMsg)
  }

  async function search() {
    const q = query.trim()
    if (!q) return
    await searchFn(q, setTarget, setPlace, setSearchMsg, choosePoint)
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
    loader.setDataFor('quakes', f)
    setVis((v) => ({ ...v, quakes: true }))
  }

  const planes = (loader.data.planes?.features ?? []) as any[]
  const isDossier = active === 'DOSSIER'
  const icao = selected?.rows.find((r) => r[0] === 'ICAO24')?.[1]

  return (
    <>
      {globe ? <Sky lat={skyPos.lat} lng={skyPos.lng} /> : <div className="flatbg" />}
      <div className="mapbg">
        <MapView
          globe={globe}
          data={loader.data}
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
          <div className="utc">Источников: {loader.okCount}</div>
          <button className="btn" onClick={loader.updateData} disabled={loader.loading}>
            {loader.loading ? 'UPDATING...' : 'UPDATE DATA'}
          </button>
        </header>

        <TopInfo place={place} />

        <nav className="glass side">
          <button className="nav navtoggle" title={navMini ? 'Развернуть меню' : 'Свернуть меню'} onClick={() => setNavMini(!navMini)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            <span>СВЕРНУТЬ</span>
          </button>
          {MODULES.map(([id, ru]) => (
            <button key={id} title={ru} className={'nav' + (id === active ? ' on' : '')} onClick={() => openModule(id)}>
              {id === 'STREET CAMS' ? <CamIcon /> : <Icon name={id} />}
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
              <button className={'chip live' + (loader.live ? ' on' : '')} onClick={() => loader.setLive(!loader.live)}>LIVE</button>
              {loader.live && (
                <button className="chip" onClick={loader.cycleLiveSec}>каждые {loader.liveSec} с</button>
              )}
            </div>
            {!infoOpen && <button className="chip infotoggle" onClick={() => setInfoOpen(true)}>ИНФОРМАЦИЯ</button>}
            {SOON.includes(active) && <div className="badge">{active}: в разработке</div>}
            {loader.live && (
              <div className="livebadge">
                LIVE: данные обновляются каждые {loader.liveSec} с, между обновлениями движение рассчитывается по скорости и курсу
              </div>
            )}
            {searchMsg && <div className="searchmsg">{searchMsg}</div>}
          </main>
        )}

        {!isDossier && infoOpen && (
          <aside className="glass info">
            <div className="infohead">
              <span>ПАНЕЛЬ</span>
              <button className="chip" onClick={() => setInfoOpen(false)}>Свернуть</button>
            </div>

            {active === 'COMMAND CENTER' && <CommandPanel place={place} data={loader.data} />}
            {active === 'AIR TRAFFIC' && <AirPanel planes={planes} onPick={(f) => pickFeature('planes', f)} />}
            {active === 'MARITIME' && (
              <LivePanel kind="ships" items={(loader.data.ships?.features ?? []) as any[]} onPick={pickFeature} />
            )}
            {active === 'LAND TRANSPORT' && (
              <LivePanel kind="trains" items={(loader.data.trains?.features ?? []) as any[]} onPick={pickFeature} />
            )}
            {active === 'WEATHER' && (
              <>
                <p className="dim">Выберите точку: нажмите на карту или найдите город в поиске.</p>
                <TravelerPanel place={place} data={loader.data} onCenter={centerPlace} />
              </>
            )}
            {active === 'STREET CAMS' && (
              <StreetPanel
                getBounds={() => bounds.current}
                onCams={(f) => window.dispatchEvent(new CustomEvent('obs-frame', { detail: { cams: f } }))}
              />
            )}
            {active === 'TIME MACHINE' && (
              <SatPanel key={active} mode={active} onRaster={setRaster} onQuakes={setQuakes} />
            )}
            {active === 'NATURAL EVENTS' && <EventsPanel data={loader.data} onPick={pickFeature} />}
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
                  <p className="dim"><a href={selected.url} target="_blank" rel="noreferrer">Открыть</a></p>
                )}
                {icao && <FlightCard icao={icao} callsign={selected.title} />}
              </>
            )}

            <h2>ИСТОЧНИКИ</h2>
            <p className="dim">Последнее обновление: {loader.lastUpdate}</p>
            {loader.results.map((r: Result) => (
              <p key={r.id} className={r.ok ? 'dim' : 'err'}>
                {r.name}: {r.message} ({r.ms} мс)
              </p>
            ))}
            {loader.satMsg && <p className={loader.satMsg.includes('ошибка') ? 'err' : 'dim'}>{loader.satMsg}</p>}
          </aside>
        )}
      </div>
    </>
  )
}
