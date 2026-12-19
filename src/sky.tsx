import { useEffect, useRef } from 'react'

const CDN = 'https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/'
const R = Math.PI / 180

const RU: Record<string, string> = {
  Sirius: 'Сириус', Canopus: 'Канопус', Arcturus: 'Арктур', Vega: 'Вега', Capella: 'Капелла',
  Rigel: 'Ригель', Procyon: 'Процион', Betelgeuse: 'Бетельгейзе', Achernar: 'Ахернар',
  Altair: 'Альтаир', Aldebaran: 'Альдебаран', Antares: 'Антарес', Spica: 'Спика',
  Pollux: 'Поллукс', Fomalhaut: 'Фомальгаут', Deneb: 'Денеб', Regulus: 'Регул',
  Polaris: 'Полярная', Castor: 'Кастор', Bellatrix: 'Беллатрикс', Alnilam: 'Альнилам',
  Alnitak: 'Альнитак', Mintaka: 'Минтака', Saiph: 'Сайф', Dubhe: 'Дубхе', Merak: 'Мерак',
  Alioth: 'Алиот', Mizar: 'Мицар', Alkaid: 'Алькаид', Kochab: 'Кохаб', Algol: 'Алголь',
  Mirfak: 'Мирфак', Alphard: 'Альфард', Hamal: 'Хамаль', Rasalhague: 'Рас-Альхаге',
  Denebola: 'Денебола', Schedar: 'Шедар', Caph: 'Каф', Albireo: 'Альбирео', Sadr: 'Садр',
  Shaula: 'Шаула', Mirzam: 'Мирцам', Adhara: 'Адара', Wezen: 'Везен', Elnath: 'Эльнат',
  Alpheratz: 'Альферац', Mirach: 'Мирах', Almach: 'Аламак', Menkalinan: 'Менкалинан',
  Markab: 'Маркаб', Scheat: 'Шеат', Eltanin: 'Этамин', Alphecca: 'Гемма',
}

type Star = { ra: number; dec: number; mag: number; name: string }
type Cat = {
  stars: Star[]
  lines: [number, number][][]
  labels: { name: string; ra: number; dec: number }[]
}

let cache: Promise<Cat> | null = null

function loadCat(): Promise<Cat> {
  if (!cache) {
    const get = (f: string) =>
      fetch(CDN + f).then((r) => {
        if (!r.ok) throw new Error(f + ' HTTP ' + r.status)
        return r.json()
      })
    cache = Promise.all([
      get('stars.6.json'),
      get('starnames.json'),
      get('constellations.lines.json'),
      get('constellations.json'),
    ]).then(([s, n, l, c]) => ({
      stars: s.features.map((f: any) => {
        const nm = n[String(f.id)]?.name || ''
        return {
          ra: (f.geometry.coordinates[0] + 360) % 360,
          dec: f.geometry.coordinates[1],
          mag: f.properties.mag,
          name: RU[nm] || nm,
        }
      }),
      lines: l.features.flatMap((f: any) =>
        f.geometry.coordinates.map((ln: number[][]) =>
          ln.map(([lo, la]) => [(lo + 360) % 360, la] as [number, number])
        )
      ),
      labels: c.features.map((f: any) => ({
        name: f.properties.ru || f.properties.en,
        ra: (f.geometry.coordinates[0] + 360) % 360,
        dec: f.geometry.coordinates[1],
      })),
    }))
    cache.catch(() => {
      cache = null
    })
  }
  return cache
}

function lstDeg(lng: number, ms: number) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0
  const gmst = 280.46061837 + 360.98564736629 * d
  return (((gmst + lng) % 360) + 360) % 360
}

export default function Sky({ lat, lng }: { lat: number; lng: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const cat = useRef<Cat | null>(null)
  const pos = useRef({ lat, lng })
  const draw = useRef<() => void>(() => {})
  pos.current = { lat, lng }

  useEffect(() => {
    let alive = true
    loadCat()
      .then((c) => {
        if (!alive) return
        cat.current = c
        draw.current()
      })
      .catch((e) => console.warn('Каталог звёзд не загружен:', e))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!

    draw.current = () => {
      const dpr = window.devicePixelRatio || 1
      const W = window.innerWidth
      const H = window.innerHeight
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const c = cat.current
      if (!c) return

      const la = Math.max(-89, Math.min(89, pos.current.lat))
      const lst = lstDeg(pos.current.lng, Date.now())
      const phi = la * R
      const az0 = Math.PI
      const alt0 = 38 * R
      const sc = Math.max(W, H) * 0.42

      const proj = (ra: number, dec: number) => {
        const ha = (lst - ra) * R
        const d = dec * R
        const sinAlt = Math.sin(d) * Math.sin(phi) + Math.cos(d) * Math.cos(phi) * Math.cos(ha)
        const alt = Math.asin(sinAlt)
        const az = Math.atan2(
          -Math.sin(ha) * Math.cos(d),
          Math.sin(d) * Math.cos(phi) - Math.cos(d) * Math.sin(phi) * Math.cos(ha)
        )
        const dd = az - az0
        const cosc = Math.sin(alt0) * sinAlt + Math.cos(alt0) * Math.cos(alt) * Math.cos(dd)
        const k = 2 / (1 + cosc)
        return {
          x: W / 2 + k * Math.cos(alt) * Math.sin(dd) * sc,
          y: H / 2 - k * (Math.cos(alt0) * sinAlt - Math.sin(alt0) * Math.cos(alt) * Math.cos(dd)) * sc,
          alt,
        }
      }

      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(215,218,222,0.26)'
      ctx.beginPath()
      for (const ln of c.lines) {
        let pen = false
        for (const [ra, dec] of ln) {
          const p = proj(ra, dec)
          if (p.alt < 0) {
            pen = false
            continue
          }
          if (!pen) {
            ctx.moveTo(p.x, p.y)
            pen = true
          } else ctx.lineTo(p.x, p.y)
        }
      }
      ctx.stroke()

      ctx.font = '11px Inter, system-ui, sans-serif'
      ctx.textBaseline = 'middle'
      for (const s of c.stars) {
        const p = proj(s.ra, s.dec)
        if (p.alt < 0) continue
        const r = Math.max(0.5, 2.4 - 0.38 * s.mag)
        ctx.globalAlpha = Math.max(0.35, 1 - s.mag / 8)
        ctx.shadowColor = 'rgba(255,255,255,0.8)'
        ctx.shadowBlur = s.mag < 2 ? 8 : 0
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.globalAlpha = 1
        if (s.name && s.mag < 3.2) {
          ctx.fillStyle = 'rgba(205,210,216,0.72)'
          ctx.fillText(s.name, p.x + r + 5, p.y)
        }
      }

      ctx.font = '10px Inter, system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = 'rgba(190,196,203,0.45)'
      for (const l of c.labels) {
        const p = proj(l.ra, l.dec)
        if (p.alt > 0) ctx.fillText(String(l.name).toUpperCase(), p.x, p.y)
      }
      ctx.textAlign = 'start'
    }

    draw.current()
    const t = setInterval(() => draw.current(), 30000)
    const onResize = () => draw.current()
    window.addEventListener('resize', onResize)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  useEffect(() => {
    draw.current()
  }, [lat, lng])

  return <canvas ref={ref} className="sky" />
}
