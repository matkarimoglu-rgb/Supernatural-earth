import { useEffect, useRef, useState } from 'react'
import { Place } from './lib'
import { t, useLang } from './i18n'

const fmtKm = (x: number) =>
  x >= 1000 ? Math.round(x).toLocaleString('ru-RU') + ' км' : x.toFixed(1) + ' км'

export default function TopInfo({ place }: { place: Place | null }) {
  useLang()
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
    <div className="hstats">
      <div className="hstat"><span>{t('SCALE')}</span><b>{hud.z.toFixed(1)}</b></div>
      <div className="hstat"><span>{t('HEIGHT')}</span><b>{fmtKm(hud.km)}</b></div>
      <div className="hstat hplace"><span>{t('PLACE')}</span><b>{place?.short || '—'}</b></div>
      <div className="hstat"><span>{t('COORDS')}</span><b>{c ? `${c[1].toFixed(4)}, ${c[0].toFixed(4)}` : '—'}</b></div>
    </div>
  )
}
