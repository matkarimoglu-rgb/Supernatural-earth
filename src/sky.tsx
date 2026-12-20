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
    cache.catch(() => { cache = null })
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
  const last = useRef({ lat: 999, lng: 999, w: 0, h: 0, t: 0 })
  const raf = useRef(0)
  pos.current = { lat, lng }

  // Перерисовка не чаще кадра и только при заметном сдвиге карты или раз в 30 секунд
  const schedule = (force: boolean) => {
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = 0
      draw(force)
    })
  }

  const draw = (force: boolean) => {
    const cv = ref.current
    const c = cat.current
    if (!cv || !c) return
    const ctx = cv.getContext('2d')!
    const W = window.innerWidth
    const H = window.innerHeight
    const p = pos.current
    const L = last.current
    const moved = Math.abs(p.lat - L.lat) > 0.5 || Math.abs(p.lng - L.lng) > 0.5
    const resized = W !== L.w || H !== L.h
    if (!force && !moved && !resized && Date.now() - L.t < 30000) return
    last.current = { lat: p.lat, lng: p.lng, w: W, h: H, t: Date.now() }

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (cv.width !== W * dpr || cv.height !== H * dpr) {
      cv.width = W * dpr
      cv.height = H * dpr
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)

    const la = Math.max(-89, Math.min(89, p.lat))
    const phi = la * R
    const lst = lstDeg(p.lng, Date.now())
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

    // Линии созвездий одним путём
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(215,218,222,0.26)'
    ctx.beginPath()
    for (const ln of c.lines) {
      let pen = false
      for (const [ra, dec] of ln) {
        const q = proj(ra, dec)
        if (q.alt < 0) { pen = false; continue }
        if (!pen) { ctx.moveTo(q.x, q.y); pen = true } else ctx.lineTo(q.x, q.y)
      }
    }
    ctx.stroke()

    // Звёзды без теней: яркие получают мягкий ореол из второго круга
    ctx.font = '11px Inter, system-ui, sans-serif'
    ctx.textBaseline = 'middle'
    for (const s of c.stars) {
      const q = proj(s.ra, s.dec)
      if (q.alt < 0) continue
      const r = Math.max(0.5, 2.4 - 0.38 * s.mag)
      const a = Math.max(0.35, 1 - s.mag / 8)
      if (s.mag < 2) {
        ctx.globalAlpha = a * 0.25
        ctx.beginPath()
        ctx.arc(q.x, q.y, r * 2.6, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
      }
      ctx.globalAlpha = a
      ctx.beginPath()
      ctx.arc(q.x, q.y, r, 0, Math.PI * 2)
      ctx.fillStyle = '#fff'
      ctx.fill()
      ctx.globalAlpha = 1
      if (s.name && s.mag < 3.2) {
        ctx.fillStyle = 'rgba(205,210,216,0.72)'
        ctx.fillText(s.name, q.x + r + 5, q.y)
      }
    }

    ctx.font = '10px Inter, system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(190,196,203,0.45)'
    for (const l of c.labels) {
      const q = proj(l.ra, l.dec)
      if (q.alt > 0) ctx.fillText(String(l.name).toUpperCase(), q.x, q.y)
    }
    ctx.textAlign = 'start'
  }

  useEffect(() => {
    let alive = true
    loadCat()
      .then((c) => {
        if (!alive) return
        cat.current = c
        schedule(true)
      })
      .catch((e) => console.warn('Каталог звёзд не загружен:', e))
    const t = setInterval(() => schedule(true), 30000)
    const onResize = () => schedule(true)
    window.addEventListener('resize', onResize)
    return () => {
      alive = false
      clearInterval(t)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(raf.current)
    }
  }, [])

  useEffect(() => {
    schedule(false)
  }, [lat, lng])

  return <canvas ref={ref} className="sky" />
}
