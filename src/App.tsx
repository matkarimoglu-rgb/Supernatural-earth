import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import Icon from './icons'
import Sky from './sky'
import { LAYERS, runSource, describe, Result, Sel, Bounds, FC } from './sources'

const MODULES: [string, string][] = [
  ['COMMAND CENTER', 'Центр управления'],
  ['LIVE MAP', 'Живая карта'],
  ['AIR TRAFFIC', 'Авиа-режим'],
  ['TRAVELER', 'Режим путешественника'],
  ['MARITIME', 'Морской транспорт'],
  ['LAND TRANSPORT', 'Наземный транспорт'],
  ['WEATHER', 'Погода'],
  ['SATELLITE', 'Спутник'],
  ['NATURAL EVENTS', 'Природные события'],
  ['WORLD EVENTS', 'События мира'],
  ['CITY INTELLIGENCE', 'Города'],
  ['TIME MACHINE', 'Машина времени'],
  ['INVESTIGATION', 'Расследования'],
  ['DOSSIER', 'Досье'],
  ['WATCHLIST', 'Списки наблюдения'],
  ['DATA VAULT', 'Хранилище данных'],
  ['REPORTS', 'Отчёты'],
  ['AI ASSISTANT', 'ИИ-помощник'],
  ['SYSTEM SETTINGS', 'Настройки'],
]
const MAP_MODULES = ['COMMAND CENTER', 'LIVE MAP', 'AIR TRAFFIC', 'TRAVELER', 'NATURAL EVENTS']

const AIRPORTS: [string, string][] = [
  ['UTTT', 'Ташкент'], ['UUEE', 'Шереметьево'], ['LTFM', 'Стамбул'],
  ['OMDB', 'Дубай'], ['EGLL', 'Лондон'], ['KJFK', 'Нью-Йорк'],
]

const WX: [number, string][] = [
  [0, 'Ясно'], [1, 'Преимущественно ясно'], [2, 'Переменная облачность'], [3, 'Пасмурно'],
  [45, 'Туман'], [48, 'Туман'], [51, 'Морось'], [53, 'Морось'], [55, 'Морось'],
  [61, 'Дождь'], [63, 'Дождь'], [65, 'Сильный дождь'], [71, 'Снег'], [73, 'Снег'], [75, 'Сильный снег'],
  [80, 'Ливни'], [81, 'Ливни'], [82, 'Сильные ливни'], [85, 'Снегопад'], [86, 'Снегопад'],
  [95, 'Гроза'], [96, 'Гроза с градом'], [99, 'Гроза с градом'],
]
const wxText = (c: number) => WX.find((w) => w[0] === c)?.[1] ?? 'Код ' + c
const hm = (sec: number) => new Date(sec * 1000).toISOString().slice(11, 16)

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180
  const dLat = (bLat - aLat) * r
  const dLng = (bLng - aLng) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

type Place = { name: string; lat: number; lng: number }

export default function App() {
  const [active, setActive] = useState('COMMAND CENTER')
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
  const [place, setPlace] = useState<Place | null>(null)
  const [wx, setWx] = useState<any>(null)
  const [wxMsg, setWxMsg] = useState('')
  const [infoOpen, setInfoOpen] = useState(true)
  const [airport, setAirport] = useState('UTTT')
  const [flDir, setFlDir] = useState<'arrival' | 'departure'>('arrival')
  const [flights, setFlights] = useState<any[]>([])
  const [flMsg, setFlMsg] = useState('')
  const [skyPos, setSkyPos] = useState({ lat: 41.3, lng: 64.5 })
  const bounds = useRef<Bounds | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (active !== 'TRAVELER' || !place) return
    let stop = false
    setWx(null)
    setWxMsg('Загрузка погоды...')
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=' + place.lat + '&longitude=' + place.lng +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m' +
      '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
      '&timezone=auto&forecast_days=3&wind_speed_unit=kmh'
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        return r.json()
      })
      .then((j) => {
        if (!stop) { setWx(j); setWxMsg('') }
      })
      .catch((e) => {
        if (!stop) setWxMsg('Open-Meteo: ошибка (' + e.message + ')')
      })
    return () => { stop = true }
  }, [active, place])

  function openModule(m: string) {
    setActive(m)
    setSelected(null)
    if (m === 'AIR TRAFFIC') setVis({ quakes: false, events: false, planes: true })
    if (m === 'TRAVELER' || m === 'NATURAL EVENTS') setVis({ quakes: true, events: true, planes: false })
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

  async function loadFlights(dir: 'arrival' | 'departure', code?: string) {
    const ap = (code ?? airport).trim().toUpperCase()
    if (!/^[A-Z]{4}$/.test(ap)) {
      setFlMsg('Введите 4-буквенный код ICAO, например UTTT')
      return
    }
    setAirport(ap)
    setFlDir(dir)
    setFlights([])
    setFlMsg('Загрузка...')
    const end = Math.floor(Date.now() / 1000)
    const begin = end - 23 *
