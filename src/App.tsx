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
    const ids
