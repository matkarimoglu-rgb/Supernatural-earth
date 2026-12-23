import { useState } from 'react'
import { Bounds, FC } from './sources'

export function CamIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM15 11l6-3v8l-6-3" />
    </svg>
  )
}

type Props = { getBounds: () => Bounds | null; onCams: (f: FC) => void }

export default function StreetPanel({ getBounds, onCams }: Props) {
  const [msg, setMsg] = useState('Нажмите «Загрузить камеры», чтобы получить фото с улиц в видимой области.')
  const [busy, setBusy] = useState(false)

  async function load() {
    const b = getBounds()
    if (!b) return
    const area = (b.lomax - b.lomin) * (b.lamax - b.lamin)
    if (area > 0.25) {
      setMsg('Приблизьте карту: область слишком большая. Подойдёт масштаб города или района.')
      return
    }
    setBusy(true)
    setMsg('Загрузка...')
    try {
      const bbox = [b.lomin, b.lamin, b.lomax, b.lamax].join(',')
      const r = await fetch(`/api/mapillary?bbox=${bbox}&pano=1`)
      const j = await r.json()
      if (!r.ok || j.error) throw new Error(j.error || 'HTTP ' + r.status)
      onCams({ type: 'FeatureCollection', features: j.features })
      setMsg(
        j.features.length
          ? 'Найдено фото: ' + j.features.length + ' (Mapillary, CC BY-SA)'
          : 'В этой области фото с улиц нет. Попробуйте другой город.'
      )
    } catch (e: any) {
      setMsg('Камеры: ошибка (' + e.message + ')')
    } finally {
      setBusy(false)
    }
  }

// КОНЕЦ ЧАСТИ 1
    return (
    <>
      <h2>КАМЕРЫ С УЛИЦ</h2>
      <p className="dim">
        Фото с уличных камер и автомобилей сообщества (Mapillary). Это не видео в реальном времени: каждое фото снято в свою дату.
      </p>
      <div className="chips">
        <button className="chip on" disabled={busy} onClick={load}>
          {busy ? 'ЗАГРУЗКА...' : 'ЗАГРУЗИТЬ КАМЕРЫ'}
        </button>
      </div>
      <p className={msg.includes('ошибка') ? 'err' : 'dim'}>{msg}</p>
      <p className="dim">Нажмите на точку на карте, чтобы увидеть дату, автора и открыть фото.</p>
    </>
  )
}
