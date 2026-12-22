import { useState } from 'react'
import { Place } from './lib'
import { Bounds } from './sources'
import { tx } from './lang'
import { useLang } from './i18n'

type Props = {
  place: Place | null
  getBounds: () => Bounds | null
  onFly: (lng: number, lat: number) => void
  onRoute: (line: [number, number][] | null, ends: [[number, number], [number, number]] | null) => void
}
type Pt = { lat: number; lng: number; label: string }
type Obj = { lat: number; lng: number; kind: 'camera' | 'signal' }

const MANEUVER: Record<string, string> = {
  turn: 'поворот', depart: 'начало пути', arrive: 'прибытие', continue: 'прямо',
  roundabout: 'круговое движение', merge: 'слияние', fork: 'развилка', 'end of road': 'конец дороги',
  'new name': 'дорога', 'on ramp': 'съезд на трассу', 'off ramp': 'съезд с трассы',
}
const MODIFIER: Record<string, string> = {
  left: 'налево', right: 'направо', 'slight left': 'немного налево', 'slight right': 'немного направо',
  'sharp left': 'резко налево', 'sharp right': 'резко направо', straight: 'прямо', uturn: 'разворот',
}

async function geocode(q: string): Promise<Pt> {
  const coord = q.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/)
  if (coord) return { lat: +coord[1], lng: +coord[2], label: q }
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ru&q=' + encodeURIComponent(q))
  if (!r.ok) throw new Error(tx('сервис поиска мест недоступен', 'place search unavailable'))
  const j = await r.json()
  if (!j.length) throw new Error(tx('место не найдено: ', 'place not found: ') + q)
  return { lat: +j[0].lat, lng: +j[0].lon, label: j[0].display_name }
}

async function route(a: Pt, b: Pt) {
  const u = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson&steps=true`
  const r = await fetch(u)
  if (!r.ok) throw new Error(tx('сервис маршрутов недоступен', 'routing service unavailable'))
  const j = await r.json()
  if (j.code !== 'Ok') {
    throw new Error(
      j.code === 'NoRoute'
        ? tx('маршрут по дорогам не найден (точки на разных островах или без дорог)', 'no road route found (points on different islands or no roads)')
        : j.message || j.code
    )
  }
  const rt = j.routes[0]
  return {
    km: rt.distance / 1000,
    sec: rt.duration,
    steps: (rt.legs[0].steps as any[]).slice(0, 40),
    line: rt.geometry.coordinates as [number, number][],
  }
}

async function objects(b: Bounds): Promise<Obj[]> {
  const span = (b.lamax - b.lamin) * (b.lomax - b.lomin)
  if (span > 0.5) throw new Error(tx('приблизьте карту: область слишком большая', 'zoom in: the area is too large'))
  const box = `${b.lamin},${b.lomin},${b.lamax},${b.lomax}`
  const q = `[out:json][timeout:25];(node["highway"="traffic_signals"](${box});node["highway"="speed_camera"](${box}););out 300;`
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q) })
  if (!r.ok) throw new Error(tx('сервис объектов недоступен, HTTP ', 'objects service unavailable, HTTP ') + r.status)
  const j = await r.json()
  return j.elements.map((e: any) => ({
    lat: e.lat,
    lng: e.lon,
    kind: e.tags?.highway === 'speed_camera' ? 'camera' : 'signal',
  }))
}

function stepText(s: any): string {
  const m = s.maneuver || {}
  const act = MANEUVER[m.type] || m.type || ''
  const dir = MODIFIER[m.modifier] || ''
  const name = s.name ? ' · ' + s.name : ''
  const dist = s.distance >= 1000 ? (s.distance / 1000).toFixed(1) + ' км' : Math.round(s.distance) + ' м'
  return `${act} ${dir}${name} — ${dist}`.replace(/\s+/g, ' ').trim()
}

const fmtTime = (sec: number) => {
  const h = Math.floor(sec / 3600)
  const m = Math.round((sec % 3600) / 60)
  return h ? `${h} ч ${m} мин` : `${m} мин`
}

export default function NavPanel({ place, getBounds, onFly, onRoute }: Props) {
  useLang()
  const [from, setFrom] = useState(place?.short || '')
  const [to, setTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [res, setRes] = useState<{ km: number; sec: number; steps: any[] } | null>(null)
  const [objs, setObjs] = useState<Obj[]>([])

  async function build() {
    if (!from.trim() || !to.trim()) {
      setMsg(tx('Введите начальную и конечную точку.', 'Enter the start and the destination.'))
      return
    }
    setBusy(true)
    setMsg(tx('Построение маршрута...', 'Building route...'))
    setRes(null)
    try {
      const [a, b] = await Promise.all([geocode(from), geocode(to)])
      const r = await route(a, b)
      setRes({ km: r.km, sec: r.sec, steps: r.steps })
      onRoute(r.line, [[a.lng, a.lat], [b.lng, b.lat]])
      setMsg(tx('Маршрут построен. Время ориентировочное, без учёта пробок.', 'Route built. Time is approximate, traffic not included.'))
      onFly((a.lng + b.lng) / 2, (a.lat + b.lat) / 2)
    } catch (e: any) {
      onRoute(null, null)
      setMsg(tx('Ошибка маршрута: ', 'Route error: ') + e.message)
    } finally {
      setBusy(false)
    }
  }

  function clearRoute() {
    setRes(null)
    onRoute(null, null)
    setMsg('')
  }

  async function loadObjects() {
    const b = getBounds()
    if (!b) {
      setMsg(tx('Карта ещё не готова, попробуйте через секунду.', 'Map is not ready yet, try again in a second.'))
      return
    }
    setBusy(true)
    setMsg(tx('Загрузка объектов на дорогах...', 'Loading road objects...'))
    try {
      const o = await objects(b)
      setObjs(o)
      setMsg(
        o.length
          ? tx('Найдено объектов: ', 'Objects found: ') + o.length
          : tx('В этой области светофоров и камер в данных OpenStreetMap нет. Попробуйте приблизить другой город.', 'No signals or cameras in OpenStreetMap for this area. Try zooming into another city.')
      )
    } catch (e: any) {
      setMsg(tx('Ошибка: ', 'Error: ') + e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h2>{tx('НАВИГАТОР', 'NAVIGATOR')}</h2>
      <p className="dim">
        {tx(
          'Маршрут по автодорогам рисуется линией на карте. Время без учёта пробок. Светофоры и камеры — постоянные объекты из OpenStreetMap.',
          'Road route is drawn as a line on the map. Time excludes traffic. Signals and cameras are static objects from OpenStreetMap.'
        )}
      </p>

      <input
        className="input"
        style={{ textTransform: 'none' }}
        value={from}
        placeholder={tx('Откуда: город или координаты', 'From: city or coordinates')}
        onChange={(e) => setFrom(e.target.value)}
      />
      <input
        className="input"
        style={{ textTransform: 'none' }}
        value={to}
        placeholder={tx('Куда: город или координаты', 'To: city or coordinates')}
        onChange={(e) => setTo(e.target.value)}
      />
            <div className="chips">
        <button className="chip on" disabled={busy} onClick={build}>{tx('Построить маршрут', 'Build route')}</button>
        <button className="chip" disabled={busy} onClick={clearRoute}>{tx('Очистить', 'Clear')}</button>
        <button className="chip" disabled={busy} onClick={loadObjects}>{tx('Объекты на дорогах', 'Road objects')}</button>
      </div>

      {msg && <p className={msg.includes('Ошибка') || msg.includes('Error') ? 'err' : 'dim'}>{msg}</p>}

      {res && (
        <>
          <div className="stat">
            <div><b>{res.km.toFixed(1)} км</b>{tx('расстояние', 'distance')}</div>
            <div><b>{fmtTime(res.sec)}</b>{tx('в пути', 'travel time')}</div>
          </div>
          <h2>{tx('МАНЁВРЫ', 'STEPS')}</h2>
          {res.steps.map((s, i) => (
            <p key={i} className="dim">{i + 1}. {stepText(s)}</p>
          ))}
        </>
      )}

      {objs.length > 0 && (
        <>
          <h2>{tx('СВЕТОФОРЫ И КАМЕРЫ', 'SIGNALS AND CAMERAS')}</h2>
          {objs.slice(0, 60).map((o, i) => (
            <button key={i} className="item" onClick={() => onFly(o.lng, o.lat)}>
              {o.kind === 'camera' ? tx('Камера контроля скорости', 'Speed camera') : tx('Светофор', 'Traffic signal')}
              <small>{o.lat.toFixed(4)}, {o.lng.toFixed(4)}</small>
            </button>
          ))}
        </>
      )}

      <h2>{tx('ЧЕГО ПОКА НЕТ', 'NOT AVAILABLE YET')}</h2>
      <p className="dim">
        {tx(
          'Цвет светофоров и ДТП в реальном времени требуют платного провайдера трафика (TomTom, HERE) с ключом. Дорожные знаки и номера дорог появятся на следующем шаге.',
          'Live signal colours and live accidents need a paid traffic provider (TomTom, HERE) with a key. Road signs and route numbers come in the next step.'
        )}
      </p>
    </>
  )
}
