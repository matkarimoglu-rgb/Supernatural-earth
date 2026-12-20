import * as satellite from 'satellite.js'
import { Sel, FC } from './sources'

export type Sat = { name: string; rec: any }

const URLS = [
  'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
  'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle',
]

function parseTle(text: string): Sat[] {
  const L = text.split('\n').map((s) => s.replace(/\r$/, '').trim()).filter(Boolean)
  const out: Sat[] = []
  for (let i = 0; i + 2 < L.length; i++) {
    if (L[i + 1].startsWith('1 ') && L[i + 2].startsWith('2 ')) {
      out.push({ name: L[i], rec: satellite.twoline2satrec(L[i + 1], L[i + 2]) })
      i += 2
    }
  }
  return out
}

let cache: Promise<Sat[]> | null = null

export function loadSats(): Promise<Sat[]> {
  if (!cache) {
    cache = Promise.all(
      URLS.map((u) =>
        fetch(u).then((r) => {
          if (!r.ok) throw new Error('HTTP ' + r.status)
          return r.text()
        })
      )
    ).then((parts) => {
      const m = new Map<string, Sat>()
      for (const p of parts) for (const s of parseTle(p)) m.set(s.name, s)
      if (!m.size) throw new Error('TLE пустой')
      return Array.from(m.values())
    })
    cache.catch(() => { cache = null })
  }
  return cache
}

export function propagateAll(sats: Sat[], date: Date): FC {
  const gmst = satellite.gstime(date)
  const features: any[] = []
  for (const s of sats) {
    const pv: any = satellite.propagate(s.rec, date)
    if (!pv || !pv.position || typeof pv.position === 'boolean') continue
    const g: any = satellite.eciToGeodetic(pv.position, gmst)
    const v = pv.velocity
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [satellite.degreesLong(g.longitude), satellite.degreesLat(g.latitude)],
      },
      properties: {
        name: s.name,
        alt: Math.round(g.height),
        speed: v ? Math.round(Math.hypot(v.x, v.y, v.z) * 3600) : null,
      },
    })
  }
  return { type: 'FeatureCollection', features }
}

export function satDescribe(p: any, c: number[]): Sel {
  return {
    title: p.name,
    rows: [
      ['Тип', 'спутник'],
      ['Высота', p.alt + ' км'],
      ['Скорость', p.speed + ' км/ч'],
      ['Координаты', c[1].toFixed(3) + ', ' + c[0].toFixed(3)],
      ['Источник', 'CelesTrak (TLE), расчёт SGP4'],
    ],
  }
}
