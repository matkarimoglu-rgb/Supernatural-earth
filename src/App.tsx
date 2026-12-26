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
