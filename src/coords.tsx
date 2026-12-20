import { useEffect, useState } from 'react'

export default function Coords() {
  const [c, setC] = useState<[number, number] | null>(null)
  useEffect(() => {
    let raf = 0
    let last: [number, number] | null = null
    const h = (e: any) => {
      last = e.detail
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; setC(last) })
    }
    window.addEventListener('obs-cursor', h)
    return () => { window.removeEventListener('obs-cursor', h); cancelAnimationFrame(raf) }
  }, [])
  return <div className="coords">{c ? `${c[1].toFixed(4)}, ${c[0].toFixed(4)}` : '—'}</div>
}
