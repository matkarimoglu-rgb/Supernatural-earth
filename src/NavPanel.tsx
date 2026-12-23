import { useEffect, useRef, useState } from 'react'
import { Place } from './lib'
import { Bounds } from './sources'
import { tx } from './lang'
import { useLang } from './i18n'

export type Mode = 'car' | 'foot' | 'bike'
export type RouteOpt = { line: [number, number][]; km: number; sec: number; steps: any[] }
type Pt = { lat: number; lng: number; label: string }
type Sug = { label: string; lat: number; lng: number }
type PickState = { from: [number, number] | null; to: [number, number] | null }

type Props = {
  place: Place | null
  getBounds: () => Bounds | null
  onFly: (lng: number, lat: number) => void
  onRoute: (routes: RouteOpt[] | null, ends: [[number, number], [number, number]] | null, active: number) => void
  pick: PickState
  onClearPick: () => void
}

const OSRM: Record<Mode, string> = {
  car: 'https://router.project-osrm.org/route/v1/driving/',
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/',
  bike: 'https://routing.openstreetmap.de/routed-bike/route/v1/driving/',
}

const MANEUVER: Record<string, string> = {
  turn: 'Поворот', depart: 'Начало пути', arrive: 'Прибытие', continue: 'Прямо',
  roundabout: 'Круговое движение', merge: 'Слияние', fork: 'Развилка', 'end of road': 'Конец дороги',
  'new name': 'Дорога', 'on ramp': 'Съезд на трассу', 'off ramp': 'Съезд с трассы',
}
const MODIFIER: Record<string, string> = {
  left: 'налево', right: 'направо', 'slight left': 'немного налево', 'slight right': 'немного направо',
  'sharp left': 'резко налево', 'sharp right': 'резко направо', straight: 'прямо', uturn: 'разворот',
}
const ICON: Record<string, string> = {
  'turn left': '↰', 'turn right': '↱', 'slight left': '↖', 'slight right': '↗', 'sharp left': '↲',
  'sharp right': '↳', straight: '↑', uturn: '⤾', arrive: '⚑', depart: '●',
}

async function suggest(q: string): Promise<Sug[]> {
  if (q.trim().length < 3) return []
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=ru&q=' + encodeURIComponent(q))
  if (!r.ok) return []
  const j = await r.json()
  return j.map((x: any) => ({ label: x.display_name, lat: +x.lat, lng: +x.lon }))
}

async function reverse(lng: number, lat: number): Promise<string> {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=ru&lat=${lat}&lon=${lng}`)
    const j = await r.json()
    return j.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`
  }
}

async function geocode(q: string): Promise<Pt> {
  const coord = q.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/)
  if (coord) return { lat: +coord[1], lng: +coord[2], label: q }
  const s = await suggest(q)
  if (!s.length) throw new Error(tx('место не найдено: ', 'place not found: ') + q)
  return { lat: s[0].lat, lng: s[0].lng, label: s[0].label }
}

async function routeFor(mode: Mode, a: Pt, b: Pt): Promise<RouteOpt[]> {
  const u = `${OSRM[mode]}${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson&steps=true&alternatives=true`
  const r = await fetch(u)
  if (!r.ok) throw new Error(tx('сервис маршрутов недоступен', 'routing service unavailable'))
  const j = await r.json()
  if (j.code !== 'Ok') {
    throw new Error(
      j.code === 'NoRoute'
        ? tx('маршрут не найден (точки на разных островах или нет дорог для этого вида транспорта)', 'no route found (points on different islands or no roads for this mode)')
        : j.message || j.code
    )
  }
  return j.routes.slice(0, 3).map((rt: any) => ({
    line: rt.geometry.coordinates as [number, number][],
    km: rt.distance / 1000,
    sec: rt.duration,
    steps: (rt.legs[0].steps as any[]).slice(0, 60),
  }))
}

const fmtTime = (sec: number) => {
  const h = Math.floor(sec / 3600)
  const m = Math.round((sec % 3600) / 60)
  return h ? `${h} ч ${m} мин` : `${m} мин`
}

function stepIcon(s: any): string {
  const m = s.maneuver || {}
  const key = m.type === 'turn' ? `turn ${m.modifier}` : m.modifier ? m.modifier : m.type
  return ICON[key] || ICON[m.type] || '•'
}

function stepText(s: any): string {
  const m = s.maneuver || {}
  const act = MANEUVER[m.type] || m.type || ''
  const dir = MODIFIER[m.modifier] || ''
  const name = s.name ? ' · ' + s.name : ''
  const dist = s.distance >= 1000 ? (s.distance / 1000).toFixed(1) + ' км' : Math.round(s.distance) + ' м'
  return `${act} ${dir}${name}`.replace(/\s+/g, ' ').trim() + ` — ${dist}`
}

function Suggest({ value, onChange, onPick, placeholder }: {
  value: string
  onChange: (v: string) => void
  onPick: (s: Sug) => void
  placeholder: string
}) {
  const [list, setList] = useState<Sug[]>([])
  const timer = useRef<any>(null)
  return (
    <div className="navField">
      <input
        className="input"
        style={{ textTransform: 'none' }}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          const v = e.target.value
          onChange(v)
          clearTimeout(timer.current)
          timer.current = setTimeout(async () => setList(await suggest(v)), 350)
        }}
        onBlur={() => setTimeout(() => setList([]), 200)}
      />
      {list.length > 0 && (
        <div className="navSug">
          {list.map((s, i) => (
            <button key={i} type="button" className="navSugItem" onMouseDown={() => { onPick(s); setList([]) }}>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function NavPanel({ place, getBounds, onFly, onRoute, pick, onClearPick }: Props) {
  useLang()
  const [from, setFrom] = useState(place?.short || '')
  const [to, setTo] = useState('')
  const [fromPt, setFromPt] = useState<Pt | null>(null)
  const [toPt, setToPt] = useState<Pt | null>(null)
  const [mode, setMode] = useState<Mode>('car')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [routes, setRoutes] = useState<RouteOpt[]>([])
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (!routes.length) { onRoute(null, null, 0); return }
    onRoute(routes, fromPt && toPt ? [[fromPt.lng, fromPt.lat], [toPt.lng, toPt.lat]] : null, active)
  }, [routes, active, fromPt, toPt])

  async function run(a: Pt, b: Pt, m: Mode) {
    setBusy(true)
    setMsg(tx('Строим маршрут...', 'Building route...'))
    setRoutes([])
    try {
      const list = await routeFor(m, a, b)
      setRoutes(list)
      setActive(0)
      setMsg(m === 'car' ? tx('Время без учёта пробок. Пробки в реальном времени недоступны.', 'Time excludes traffic jams. Live traffic is not available.') : '')
      onFly((a.lng + b.lng) / 2, (a.lat + b.lat) / 2)
    } catch (e: any) {
      setMsg(tx('Ошибка маршрута: ', 'Route error: ') + e.message)
    } finally {
      setBusy(false)
    }
  }

  // Точки, выбранные кликом по карте: подставляем адреса и строим маршрут
  useEffect(() => {
    const f = pick.from
    const g = pick.to
    if (!f && !g) return
    let stop = false
    ;(async () => {
      const a = f ? { lat: f[1], lng: f[0], label: await reverse(f[0], f[1]) } : null
      const b = g ? { lat: g[1], lng: g[0], label: await reverse(g[0], g[1]) } : null
      if (stop) return
      if (a) { setFrom(a.label); setFromPt(a) } else { setFrom(''); setFromPt(null) }
      if (b) { setTo(b.label); setToPt(b) } else { setTo(''); setToPt(null); setRoutes([]) }
      if (a && b) await run(a, b, mode)
    })()
    return () => { stop = true }
  }, [pick.from?.[0], pick.from?.[1], pick.to?.[0], pick.to?.[1]])

  async function build() {
    if (!from.trim() || !to.trim()) {
      setMsg(tx('Введите начальную и конечную точку или выберите их кликом по карте.', 'Enter the start and the destination, or pick them on the map.'))
      return
    }
    try {
      const a = fromPt ?? (await geocode(from))
      const b = toPt ?? (await geocode(to))
      setFromPt(a)
      setToPt(b)
      await run(a, b, mode)
    } catch (e: any) {
      setMsg(tx('Ошибка маршрута: ', 'Route error: ') + e.message)
    }
  }

  function changeMode(m: Mode) {
    setMode(m)
    if (fromPt && toPt) run(fromPt, toPt, m)
  }

  function clearAll() {
    setRoutes([])
    setFromPt(null)
    setToPt(null)
    setFrom('')
    setTo('')
    setMsg('')
    onClearPick()
    onRoute(null, null, 0)
  }

  const cur = routes[active]

  return (
    <>
      <h2>{tx('НАВИГАТОР', 'NAVIGATOR')}</h2>
      <p className="dim">
        {tx(
          'Первый клик по карте — откуда, второй — куда. Или введите адреса в поля.',
          'First map click sets the start, second sets the destination. Or type addresses.'
        )}
      </p>

      <div className="modeRow">
        {([
          ['car', tx('Авто', 'Car')],
          ['foot', tx('Пешком', 'Walk')],
          ['bike', tx('Велосипед', 'Bike')],
        ] as [Mode, string][]).map(([m, label]) => (
          <button key={m} className={'chip' + (mode === m ? ' on' : '')} onClick={() => changeMode(m)}>
            {label}
          </button>
        ))}
      </div>

      <Suggest
        value={from}
        placeholder={tx('Откуда', 'From')}
        onChange={(v) => { setFrom(v); setFromPt(null) }}
        onPick={(s) => { setFrom(s.label); setFromPt({ lat: s.lat, lng: s.lng, label: s.label }) }}
      />
      <Suggest
        value={to}
        placeholder={tx('Куда', 'To')}
        onChange={(v) => { setTo(v); setToPt(null) }}
        onPick={(s) => { setTo(s.label); setToPt({ lat: s.lat, lng: s.lng, label: s.label }) }}
      />

      <div className="chips">
        <button className="chip on" disabled={busy} onClick={build}>{tx('Поехали', 'Go')}</button>
        <button className="chip" disabled={busy} onClick={clearAll}>{tx('Очистить', 'Clear')}</button>
      </div>

      {msg && <p className={msg.includes('Ошибка') || msg.includes('Route error') ? 'err' : 'dim'}>{msg}</p>}

      {routes.length > 1 && (
        <div className="chips">
          {routes.map((r, i) => (
            <button key={i} className={'routeOpt' + (i === active ? ' on' : '')} onClick={() => setActive(i)}>
              <b>{fmtTime(r.sec)}</b>
              <small>{r.km.toFixed(1)} км{i === 0 ? tx(' · быстрый', ' · fastest') : tx(' · альтернатива', ' · alternative')}</small>
            </button>
          ))}
        </div>
      )}

      {cur && (
        <>
          <div className="routeSummary">
            <div><b>{fmtTime(cur.sec)}</b><small>{tx('в пути', 'travel time')}</small></div>
            <div><b>{cur.km.toFixed(1)} км</b><small>{tx('расстояние', 'distance')}</small></div>
          </div>
          <h2>{tx('МАНЁВРЫ', 'STEPS')}</h2>
          {cur.steps.map((s, i) => (
            <div key={i} className="stepRow">
              <span className="stepIcon">{stepIcon(s)}</span>
              <span className="dim">{stepText(s)}</span>
            </div>
          ))}
        </>
      )}
    </>
  )
}
