import { useEffect, useRef } from 'react'
import { STARS, CONSTELLATIONS } from './stars'

const R = Math.PI / 180

function lstDeg(lng: number, ms: number) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0
  const gmst = 280.46061837 + 360.98564736629 * d
  return (((gmst + lng) % 360) + 360) % 360
}

function altaz(raH: number, decD: number, lat: number, lst: number) {
  const ha = (lst - raH * 15) * R
  const dec = decD * R
  const phi = lat * R
  const alt = Math.asin(Math.sin(dec) * Math.sin(phi) + Math.cos(dec) * Math.cos(phi) * Math.cos(ha))
  const az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(ha))
  return { alt, az: (az + 2 * Math.PI) % (2 * Math.PI) }
}

export default function Sky({ lat, lng }: { lat: number; lng: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!

    const draw = () => {
      const dpr = window.devicePixelRatio || 1
      const W = window.innerWidth
      const H = window.innerHeight
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)

      const la = Math.max(-89, Math.min(89, lat))
      const lst = lstDeg(lng, Date.now())
      const az0 = 180 * R
      const alt0 = 38 * R
      const sc = Math.max(W, H) * 0.42
      const pts = new Map<string, { x: number; y: number }>()

      for (const s of STARS) {
        const { alt, az } = altaz(s.ra, s.dec, la, lst)
        if (alt < 0) continue
        const d = az - az0
        const cosc = Math.sin(alt0) * Math.sin(alt) + Math.cos(alt0) * Math.cos(alt) * Math.cos(d)
        const k = 2 / (1 + cosc)
        const x = k * Math.cos(alt) * Math.sin(d)
        const y = k * (Math.cos(alt0) * Math.sin(alt) - Math.sin(alt0) * Math.cos(alt) * Math.cos(d))
        pts.set(s.id, { x: W / 2 + x * sc, y: H / 2 - y * sc })
      }

      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(215,218,222,0.28)'
      for (const c of CONSTELLATIONS) {
        for (const [a, b] of c.lines) {
          const p = pts.get(a)
          const q = pts.get(b)
          if (!p || !q) continue
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(q.x, q.y)
          ctx.stroke()
        }
      }

      ctx.font = '11px Inter, system-ui, sans-serif'
      ctx.textBaseline = 'middle'
      for (const s of STARS) {
        const p = pts.get(s.id)
        if (!p) continue
        const r = Math.max(0.9, 2.6 - 0.45 * s.mag)
        ctx.shadowColor = 'rgba(255,255,255,0.8)'
        ctx.shadowBlur = s.mag < 1.5 ? 8 : 3
        ctx.fillStyle = 'rgba(255,255,255,0.95)'
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
        if (s.name) {
          ctx.fillStyle = 'rgba(205,210,216,0.7)'
          ctx.fillText(s.name, p.x + r + 5, p.y)
        }
      }

      ctx.font = '10px Inter, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = 'rgba(190,196,203,0.42)'
      for (const c of CONSTELLATIONS) {
        const ids = c.ids ?? Array.from(new Set(c.lines.flat()))
        const vis = ids.map((i) => pts.get(i)).filter(Boolean) as { x: number; y: number }[]
        if (!vis.length) continue
        const mx = vis.reduce((a, p) => a + p.x, 0) / vis.length
        const my = vis.reduce((a, p) => a + p.y, 0) / vis.length
        ctx.fillText(c.name, mx, my + (c.lines.length ? 0 : 16))
      }
      ctx.textAlign = 'start'
    }

    draw()
    const t = setInterval(draw, 30000)
    window.addEventListener('resize', draw)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', draw)
    }
  }, [lat, lng])

  return <canvas ref={ref} className="sky" />
}
