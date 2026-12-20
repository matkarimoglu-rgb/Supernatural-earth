import { useEffect, useRef, useState } from 'react'
import { Place } from './lib'

const fmtKm = (x: number) =>
  x >= 1000 ? Math.round(x).toLocaleString('ru-RU') + ' км' : x.toFixed(1) + ' км'

export default function TopInfo({ place }: { place: Place | null }) {
  const [hud, setHud] = useState<{ z: number; km: number }>({ z: 2, km: 0 })
  const [c, setC] = useState<[number, number] | null>(null)
  const raf = useRef(0)
  const last = useRef<[number, number] | null>(null)

  useEffect(() => {
    const h = (e: any) => setHud(e.detail)
    const m = (e: any) => {
      last.current = e.detail
      if (!raf.current) {
        raf.current = requestAnimationFrame(() => {
          raf.current = 0
          setC(last.current)
        })
      }
    }
    window.addEventListener('obs-hud', h)
    window.addEventListener('obs-cursor', m)
    return () => {
      window.removeEventListener('obs-hud', h)
      window.removeEventListener('obs-cursor', m)
      cancelAnimationFrame(raf.current)
    }
  }, [])

  return (
    <div className="topinfo">
      <div><span>Масштаб</span><b>{hud.z.toFixed(1)}</b></div>
      <div><span>Высота экрана</span><b>{fmtKm(hud.km)}</b></div>
      <div><span>Место</span><b>{place?.short || '—'}</b></div>
      <div><span>Координаты</span><b>{c ? `${c[1].toFixed(4)}, ${c[0].toFixed(4)}` : '—'}</b></div>
    </div>
  )
}
