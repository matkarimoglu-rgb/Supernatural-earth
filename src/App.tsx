

App
 · TSX
import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import Icon from './icons'
import Sky from './sky'
import AirPanel from './AirPanel'
import TravelerPanel from './TravelerPanel'
import StreetPanel, { CamIcon } from './StreetPanel'
import EventsPanel from './EventsPanel'
import NewsPanel from './NewsPanel'
import SoonPanel from './SoonPanel'
import LivePanel from './LivePanel'
import CommandPanel from './CommandPanel'
import DossierPage from './DossierPage'
import FlightCard from './flight'
import SettingsPanel from './SettingsPanel'
import Header from './Header'
import InfoSearch from './InfoSearch'
import HistPanel from './HistPanel'
import PeriodBar from './PeriodBar'
import Collapsible from './Collapsible'
import NavPanel from './NavPanel'
import { usePersist } from './persist'
import { loadPeriod } from './periodData'
import { exportData } from './exporter'
import { Place } from './lib'
import { t, useLang } from './i18n'
import { tx } from './lang'
import { describe, Sel, Bounds, FC } from './sources'
import { useDataLoader } from './useDataLoader'
import { choosePointFn, searchFn } from './geoSearch'
 
const NAV = [
  'COMMAND CENTER', 'AIR TRAFFIC', 'MARITIME', 'LAND TRANSPORT', 'WEATHER', 'STREET CAMS',
  'NATURAL EVENTS', 'WORLD EVENTS', 'TIME MACHINE', 'NAVIGATOR', 'DOSSIER', 'PEOPLE SEARCH', 'DATA VAULT', 'SETTINGS',
]
 
function navLabel(id: string): string {
  if (id === 'PEOPLE SEARCH') return tx('ПОИСК ЛЮДЕЙ', 'PEOPLE SEARCH')
  return t(id)
}
 
const SOON = ['DATA VAULT']
const PERIOD_IDS = ['quakes', 'events']
 
const QUAKE_KINDS = [{ k: 'quakes', t: 'EQ' }, { k: 'tsunami', t: 'TSUNAMI' }]
const EONET_KINDS: { k: string; t: string; cats: string[] }[] = [
  { k: 'Wildfires', t: 'FIRES', cats: ['Wildfires'] },
  { k: 'Volcanoes', t: 'VOLC', cats: ['Volcanoes'] },
  { k: 'Floods', t: 'FLOODS', cats: ['Floods'] },
  { k: 'Severe Storms', t: 'STORMS', cats: ['Severe Storms'] },
  { k: 'Ice', t: 'ICE', cats: ['Sea and Lake Ice', 'Snow'] },
  { k: 'Dust and Haze', t: 'DUST', cats: ['Dust and Haze'] },
  { k: 'Landslides', t: 'LAND', cats: ['Landslides'] },
  { k: 'Drought', t: 'DROUGHT', cats: ['Drought'] },
  { k: 'Temperature Extremes', t: 'TEMP', cats: ['Temperature Extremes'] },
]
const ALL_KINDS = [...QUAKE_KINDS, ...EONET_KINDS].map((x) => x.k)
 
function initKinds(): Record<string, boolean> {
  return Object.fromEntries(ALL_KINDS.map((k) => [k, true])) as Record<string, boolean>
}
 
function evCatsOf(k: Record<string, boolean>): string[] | null {
  if (EONET_KINDS.every((x) => k[x.k])) return null
  return EONET_KINDS.filter((x) => k[x.k]).flatMap((x) => x.cats)
}
 
const LAYER_CHIPS = [
  { id: 'quakes', key: 'EQ' },
  { id: 'planes', key: 'PLANES' },
  { id: 'ships', key: 'SHIPS' },
  { id: 'trains', key: 'TRAINS' },
  { id: 'sats', key: 'SATS' },
]
 
const SECTION_LAYERS: Record<string, string[]> = {
  'COMMAND CENTER': ['quakes', 'events', 'planes', 'ships', 'trains'],
  'AIR TRAFFIC': ['planes'],
  'MARITIME': ['ships'],
  'LAND TRANSPORT': ['trains'],
  'STREET CAMS': [],
  'TIME MACHINE': [],
  'NAVIGATOR': [],
  'NATURAL EVENTS': ['quakes', 'events'],
  'WEATHER': ['quakes', 'events'],
  'WORLD EVENTS': [],
}
 
type Photo = { url: string; title: string; id: string }
 
function clock(d: Date, tz: string): string {
  try { return d.toLocaleTimeString('en-GB', { timeZone: tz, hour12: false }) }
  catch { return d.toISOString().slice(11, 19) }
}
 
export default function App() {
  const lang = useLang()
  const [active, setActive] = usePersist<string>('active', 'COMMAND CENTER')
  const [now, setNow] = useState(new Date())
  const [tz, setTz] = usePersist<string>('tz', 'UTC')
  const [globe, setGlobe] = usePersist<boolean>('globe', true)
  const [vis, setVis] = usePersist<Record<string, boolean>>('vis', {
    quakes: true, events: true, planes: true, ships: true, trains: true, sats: false,
  })
  const [kinds, setKinds] = usePersist<Record<string, boolean>>('kinds', initKinds())
  const [natOpen, setNatOpen] = useState(false)
  const [period, setPeriod] = usePersist<number>('period', 1)
  const [periodBusy, setPeriodBusy] = useState(false)
  const [place, setPlace] = usePersist<Place | null>('place', null)
  const [selected, setSelected] = useState<Sel | null>(null)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [query, setQuery] = useState('')
  const [searchMsg, setSearchMsg] = useState('')
  const [target, setTarget] = useState<any>(null)
  const [route, setRoute] = useState<[number, number][] | null>(null)
  const [ends, setEnds] = useState<[[number, number], [number, number]] | null>(null)
  const [pick, setPick] = useState<{ from: [number, number] | null; to: [number, number] | null }>({ from: null, to: null })
  const [hist, setHist] = useState<FC | null>(null)
  const [histName, setHistName] = useState<string | null>(null)
  const [infoOpen, setInfoOpen] = useState(true)
  const [navMini, setNavMini] = useState(true)
  const [skyPos, setSkyPos] = useState({ lat: 41.3, lng: 64.5 })
  const bounds = useRef<Bounds | null>(null)
 
  const loader = useDataLoader(vis, bounds, setSearchMsg)
 
  useEffect(() => {
    const tm = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(tm)
  }, [])
 
  useEffect(() => {
    applyPeriod(period)
    const tm = setInterval(() => applyPeriod(period), 5 * 60 * 1000)
    return () => clearInterval(tm)
  }, [period])
 
  useEffect(() => {
    const h = (e: Event) => setPhoto((e as CustomEvent).detail)
    window.addEventListener('obs-photo', h)
    return () => window.removeEventListener('obs-photo', h)
  }, [])
 
  async function applyPeriod(days: number) {
    setPeriodBusy(true)
    try {
      const r = await loadPeriod(days)
      loader.setDataFor('quakes', r.quakes)
      loader.setDataFor('events', r.events)
      setSearchMsg(
        tx('Период: ', 'Period: ') + (days === 1 ? tx('24 ч', '24 h') : days + tx(' дн.', ' d.')) +
          tx(', землетрясений: ', ', quakes: ') + r.quakes.features.length
      )
    } catch (e: any) {
      setSearchMsg(tx('Период: ошибка (', 'Period error (') + e.message + ')')
    } finally {
      setPeriodBusy(false)
    }
  }
 
  function changePeriod(days: number) {
    setPeriod(days)
  }
 
  async function updateAll() {
    await loader.updateData()
    await applyPeriod(period)
  }
 
  function refreshIds(ids: string[]) {
    const other = ids.filter((i) => !PERIOD_IDS.includes(i))
    if (other.length) loader.updateIds(other)
    if (ids.some((i) => PERIOD_IDS.includes(i))) applyPeriod(period)
  }
 
  function openModule(m: string) {
    setActive(m)
    setSelected(null)
    const want = SECTION_LAYERS[m] ?? []
    const nextVis: Record<string, boolean> = { quakes: false, events: false, planes: false, ships: false, trains: false, sats: false, cams: false }
    for (const id of want) nextVis[id] = true
    if (m === 'COMMAND CENTER') nextVis.sats = true
    if (m === 'STREET CAMS') nextVis.cams = true
    setVis(nextVis)
    if (m === 'MARITIME') setTarget({ lat: 60.2, lng: 24.0, zoom: 5, n: Date.now() })
    if (m === 'LAND TRANSPORT') setTarget({ lat: 63.0, lng: 26.0, zoom: 4.6, n: Date.now() })
    if (want.length) setTimeout(() => refreshIds(want), 0)
  }
 
  function toggleNatural() {
    if (active === 'NATURAL EVENTS') setNatOpen((o) => !o)
    else {
      openModule('NATURAL EVENTS')
      setNatOpen(true)
    }
  }
 
  async function choosePoint(lng: number, lat: number) {
    if (active === 'NAVIGATOR') {
      setPick((p) => (!p.from || (p.from && p.to) ? { from: [lng, lat], to: null } : { from: p.from, to: [lng, lat] }))
      return
    }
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
 
  const evCats = evCatsOf(kinds)
  const eventsOn = evCats === null || evCats.length > 0
  const quakeOn = !!(kinds.quakes || kinds.tsunami)
  const quakeMode: 'all' | 'tsunami' = kinds.quakes ? 'all' : 'tsunami'
  const isDossier = active === 'DOSSIER'
  const isTime = active === 'TIME MACHINE'
  const isNav = active === 'NAVIGATOR'
  const planes = (loader.data.planes?.features ?? []) as any[]
  const icao = selected?.rows.find((r) => r[0] === 'ICAO24')?.[1]
  const allKindsOn = ALL_KINDS.every((k) => kinds[k])
 
  const effVis = isTime
    ? { quakes: false, events: false, planes: false, ships: false, trains: false, sats: false, cams: false }
    : { ...vis, quakes: !!vis.quakes && quakeOn, events: !!vis.events && eventsOn }
 
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const typing = !!el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
      if (typing) {
        if (e.key === 'Escape') el?.blur()
        return
      }
      if (e.key === '/') {
        e.preventDefault()
        ;(document.querySelector('.obsHead .search') as HTMLInputElement | null)?.focus()
      } else if (e.key === 'Escape') {
        setInfoOpen(false)
      } else if (/^[1-9]$/.test(e.key)) {
        const id = NAV[Number(e.key) - 1]
        if (id) openModule(id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
 
  const infoBody = (
    <div className="glass info">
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
          <p className="dim">{t('WEATHER_HINT')}</p>
          <TravelerPanel place={place} data={loader.data} onCenter={centerPlace} />
        </>
      )}
      {active === 'STREET CAMS' && (
        <StreetPanel
          getBounds={() => bounds.current}
          onCams={(f) => window.dispatchEvent(new CustomEvent('obs-frame', { detail: { cams: f } }))}
        />
      )}
      {isTime && <HistPanel name={histName} onData={setHist} onPick={setHistName} />}
      {isNav && (
        <NavPanel
          place={place}
          getBounds={() => bounds.current}
          onFly={(lng, lat) => setTarget({ lng, lat, zoom: 12, n: Date.now() })}
          onRoute={(routes, e, idx) => {
            setRoute(routes && routes[idx] ? routes[idx].line : null)
            setEnds(e)
          }}
          pick={pick}
          onClearPick={() => setPick({ from: null, to: null })}
        />
      )}
      {active === 'NATURAL EVENTS' && <EventsPanel data={loader.data} onPick={pickFeature} />}
      {active === 'WORLD EVENTS' && <NewsPanel place={place} />}
      {active === 'PEOPLE SEARCH' && <InfoSearch />}
      {active === 'SETTINGS' && (
        <SettingsPanel tz={tz} setTz={setTz} results={loader.results} lastUpdate={loader.lastUpdate} satMsg={loader.satMsg} />
      )}
      {SOON.includes(active) && <SoonPanel id={active} />}
 
      {photo && photo.url && (
        <div className="photoBox">
          <h2>{photo.title}</h2>
          <img className="photoImg" src={photo.url} alt={photo.title} />
          <p className="dim">
            <a href={'https://www.mapillary.com/app/?pKey=' + photo.id} target="_blank" rel="noreferrer">
              {tx('Открыть в Mapillary', 'Open in Mapillary')}
            </a>
          </p>
          <button className="chip" onClick={() => setPhoto(null)}>{tx('Закрыть фото', 'Close photo')}</button>
        </div>
      )}
 
      {selected && (
        <>
          <h2>{t('OBJECT')}</h2>
          <p><b>{selected.title}</b></p>
          {selected.rows.map(([k, v]) => (
            <p key={k} className="dim">{k}: {v}</p>
          ))}
          {selected.url && (
            <p className="dim"><a href={selected.url} target="_blank" rel="noreferrer">{t('OPEN')}</a></p>
          )}
          {icao && <FlightCard icao={icao} callsign={selected.title} />}
        </>
      )}
 
      {active === 'COMMAND CENTER' && (
        <div className="layersBox">
          <h2>{t('LAYERS')}</h2>
          <div className="chips">
            {LAYER_CHIPS.map((l) => (
              <button
                key={l.id}
                className={'chip' + (vis[l.id] ? ' on' : '')}
                onClick={() => {
                  const next = !vis[l.id]
                  setVis({ ...vis, [l.id]: next })
                  if (next) refreshIds([l.id])
                }}
              >
                {t(l.key)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
 
  return (
    <>
      {globe ? <Sky lat={skyPos.lat} lng={skyPos.lng} /> : <div className="flatbg" />}
      <div className="mapbg">
        <MapView
          globe={globe}
          data={loader.data}
          vis={effVis}
          hist={isTime ? hist : null}
          histMode={isTime}
          point={place}
          target={target}
          route={route}
          ends={ends}
          navMode={isNav}
          pick={pick}
          evCats={eventsOn ? evCats : []}
          quakeMode={quakeMode}
          lang={lang}
          onSelect={setSelected}
          onCursor={(lng, lat) => window.dispatchEvent(new CustomEvent('obs-cursor', { detail: [lng, lat] }))}
          onPoint={choosePoint}
          onInfo={(s) => setSelected(s as any)}
          onHist={(n) => setHistName(n)}
          onBounds={(b) => {
            bounds.current = b
            setSkyPos({ lat: (b.lamin + b.lamax) / 2, lng: (b.lomin + b.lomax) / 2 })
          }}
        />
      </div>
 
      <div key={lang} className={'app' + (infoOpen ? '' : ' closed') + (navMini ? ' mini' : '')}>
        <Header
          query={query}
          setQuery={setQuery}
          onSearch={search}
          timeText={clock(now, tz)}
          place={place}
          loading={periodBusy || loader.loading}
          onUpdate={updateAll}
          live={loader.live}
          onLive={() => loader.setLive(!loader.live)}
          liveSec={loader.liveSec}
          onCycle={loader.cycleLiveSec}
        />
 
        <nav className="glass side">
          <button className="nav navtoggle" title={navMini ? t('EXPAND') : t('COLLAPSE')} onClick={() => setNavMini(!navMini)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            <span>{t('COLLAPSE')}</span>
          </button>
          {NAV.map((id, i) => (
            <div key={id}>
              <button
                className={'nav' + (id === active ? ' on' : '')}
                title={navLabel(id) + ' (' + (i + 1) + ')'}
                onClick={() => (id === 'NATURAL EVENTS' ? toggleNatural() : openModule(id))}
              >
                {id === 'STREET CAMS' ? <CamIcon /> : <Icon name={id} />}
                <span>{navLabel(id)}</span>
              </button>
              {id === 'NATURAL EVENTS' && active === 'NATURAL EVENTS' && natOpen && (
                <div className="navsub">
                  <button className="chip" onClick={() => setNatOpen(false)}>{tx('Свернуть', 'Collapse')}</button>
                  <button className={'chip' + (allKindsOn ? ' on' : '')} onClick={() => setKinds(initKinds())}>
                    {t('ALL')}
                  </button>
                  {[...QUAKE_KINDS, ...EONET_KINDS].map((x) => (
                    <button
                      key={x.k}
                      className={'chip' + (kinds[x.k] ? ' on' : '')}
                      onClick={() => setKinds((k) => ({ ...k, [x.k]: !k[x.k] }))}
                    >
                      {t(x.t)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
 
        {isDossier && <DossierPage />}
 
        {!isDossier && (
          <main className="stage">
            <div className="modebar">
              <button className={'chip' + (globe ? ' on' : '')} onClick={() => setGlobe(true)}>3D</button>
              <button className={'chip' + (!globe ? ' on' : '')} onClick={() => setGlobe(false)}>2D</button>
            </div>
            {!infoOpen && <button className="chip infotoggle" onClick={() => setInfoOpen(true)}>{t('INFO')}</button>}
            {SOON.includes(active) && <div className="badge">{active}: {t('SOON_BADGE')}</div>}
            {loader.live && (
              <div className="livebadge">
                {t('LIVE_NOTE')} ({loader.liveSec} {t('SEC')})
              </div>
            )}
            {searchMsg && <div className="searchmsg">{searchMsg}</div>}
          </main>
        )}
 
        {!isDossier && infoOpen && (
          <div className="rightcol">
            <Collapsible title={tx('ПЕРИОД И ЭКСПОРТ', 'PERIOD & EXPORT')}>
              <PeriodBar
                period={period}
                onPeriod={changePeriod}
                busy={periodBusy}
                onExport={(ids, fmt) => exportData(ids, loader.data, fmt)}
              />
            </Collapsible>
            <Collapsible title={t('PANEL')}>
              {infoBody}
            </Collapsible>
            <div className="hideRow">
              <button className="chip" onClick={() => setInfoOpen(false)}>{t('HIDE')}</button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
 
