import { useEffect, useRef, useState, MutableRefObject } from 'react'
import { LAYERS, runSource, advance, Result, Bounds, FC } from './sources'
import { runPlanes } from './adsb'
import { loadSats, propagateAll, Sat } from './satellites'

const planeSpeed = (p: any) => (p.ground || p.speed == null ? null : p.speed)
const planeCourse = (p: any) => (p.track == null ? null : p.track)
const shipSpeed = (p: any) => (p.sog == null || p.sog >= 102 ? null : p.sog * 1.852)
const shipCourse = (p: any) =>
  p.cog != null && p.cog < 360 ? p.cog : p.heading != null && p.heading < 360 ? p.heading : null

export function useDataLoader(
  vis: Record<string, boolean>,
  bounds: MutableRefObject<Bounds | null>,
  setMsg: (s: string) => void
) {
  const [data, setData] = useState<Record<string, FC>>({})
  const [results, setResults] = useState<Result[]>([])
  const [lastUpdate, setLastUpdate] = useState('нет данных')
  const [loading, setLoading] = useState(false)
  const [live, setLive] = useState(false)
  const [liveSec, setLiveSec] = useState(60)
  const [satMsg, setSatMsg] = useState('')
  const busy = useRef(false)
  const base = useRef<Record<string, { fc: FC; at: number }>>({})

  const okCount = results.filter((r) => r.ok).length

  function setDataFor(id: string, f: FC) {
    setData((d) => ({ ...d, [id]: f }))
  }

  // Обновляет указанные слои; без списка — все слои
  async function updateIds(ids: string[]) {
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
    setResults((prev) => {
      const map = new Map(prev.map((r) => [r.id, r]))
      out.forEach((o) => map.set(o.result.id, o.result))
      return Array.from(map.values())
    })
    if (out.some((o) => o.result.ok)) setLastUpdate(new Date().toISOString().slice(11, 19) + ' UTC')
    if (out.some((o) => o.result.message.includes('429'))) {
      setLive(false)
      setMsg('LIVE остановлен: лимит запросов источника (429)')
    }
    busy.current = false
    setLoading(false)
  }

  // Кнопка UPDATE DATA: все источники разом
  async function updateData() {
    await updateIds(LAYERS.map((l) => l.id))
  }

  const upd = useRef(updateIds)
  upd.current = updateIds

  useEffect(() => {
    if (!live) return
    upd.current(LAYERS.map((l) => l.id).filter((id) => vis[id]))
    const t = setInterval(() => upd.current(LAYERS.map((l) => l.id).filter((id) => vis[id])), liveSec * 1000)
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

  const cycleLiveSec = () => setLiveSec((s) => (s === 30 ? 60 : s === 60 ? 120 : 30))

  return {
    data, results, lastUpdate, loading, live, setLive, liveSec, cycleLiveSec,
    satMsg, okCount, updateData, updateIds, setDataFor,
  }
}
