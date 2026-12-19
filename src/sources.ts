export type FC = { type: 'FeatureCollection'; features: any[] }
export type Bounds = { lamin: number; lamax: number; lomin: number; lomax: number }
export type Sel = { title: string; rows: [string, string][]; url?: string }
export type Result = { id: string; name: string; ok: boolean; count: number; message: string; ms: number }

const EMPTY: FC = { type: 'FeatureCollection', features: [] }
const utc = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'

async function getJson(url: string) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 25000)
  try {
    const r = await fetch(url, { signal: ctl.signal })
    if (!r.ok) throw new Error('HTTP ' + r.status + (r.status === 429 ? ' (лимит запросов исчерпан)' : ''))
    return { json: await r.json(), credits: r.headers.get('x-rate-limit-remaining') }
  } finally {
    clearTimeout(t)
  }
}

type Run = (b: Bounds | null) => Promise<{ data: FC; note?: string }>

export const SOURCES: { id: string; name: string; run: Run }[] = [
  {
    id: 'quakes',
    name: 'USGS: землетрясения (24 ч)',
    run: async () => {
      const { json } = await getJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson')
      return { data: json as FC }
    },
  },
  {
    id: 'events',
    name: 'NASA EONET: природные события',
    run: async () => {
      const { json } = await getJson('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=200')
      const features: any[] = []
      for (const ev of json.events || []) {
        const g = (ev.geometry || [])[ev.geometry.length - 1]
        if (!g) continue
        let c = g.coordinates
        if (g.type === 'Polygon') c = c[0][0]
        if (!Array.isArray(c) || typeof c[0] !== 'number') continue
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [c[0], c[1]] },
          properties: {
            title: ev.title,
            category: ev.categories?.[0]?.title || 'н/д',
            date: g.date,
            url: ev.sources?.[0]?.url || ev.link || '',
          },
        })
      }
      return { data: { type: 'FeatureCollection', features } }
    },
  },
  {
    id: 'planes',
    name: 'OpenSky: самолёты (вид карты)',
    run: async (b) => {
      let q = ''
      if (b) {
        const cl = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v))
        q =
          `?lamin=${cl(b.lamin, -90, 90).toFixed(3)}&lamax=${cl(b.lamax, -90, 90).toFixed(3)}` +
          `&lomin=${cl(b.lomin, -180, 180).toFixed(3)}&lomax=${cl(b.lomax, -180, 180).toFixed(3)}`
      }
      const { json, credits } = await getJson('https://opensky-network.org/api/states/all' + q)
      const features: any[] = []
      for (const s of json.states || []) {
        if (s[5] == null || s[6] == null) continue
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [s[5], s[6]] },
          properties: {
            icao: s[0],
            callsign: (s[1] || '').trim(),
            country: s[2],
            alt: s[7],
            ground: s[8],
            speed: s[9] == null ? null : Math.round(s[9] * 3.6),
            track: s[10],
            t: s[4] * 1000,
          },
        })
      }
      return { data: { type: 'FeatureCollection', features }, note: credits ? 'кредитов осталось: ' + credits : '' }
    },
  },
  {
    id: 'ships',
    name: 'Digitraffic: суда (Финляндия, Балтика)',
    run: async () => {
      const { json } = await getJson('https://meri.digitraffic.fi/api/ais/v1/locations')
      const features = (json.features || [])
        .filter((f: any) => f.geometry && Array.isArray(f.geometry.coordinates))
        .map((f: any) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: f.geometry.coordinates },
          properties: {
            mmsi: f.mmsi ?? f.properties?.mmsi,
            sog: f.properties?.sog,
            cog: f.properties?.cog,
            heading: f.properties?.heading,
            t: f.properties?.timestampExternal,
          },
        }))
      return { data: { type: 'FeatureCollection', features } }
    },
  },
  {
    id: 'trains',
    name: 'Digitraffic: поезда (Финляндия)',
    run: async () => {
      const { json } = await getJson('https://rata.digitraffic.fi/api/v1/train-locations/latest/')
      const features = (Array.isArray(json) ? json : [])
        .filter((t: any) => t.location && Array.isArray(t.location.coordinates))
        .map((t: any) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: t.location.coordinates },
          properties: {
            train: t.trainNumber,
            date: t.departureDate,
            speed: t.speed,
            t: Date.parse(t.timestamp),
          },
        }))
      return { data: { type: 'FeatureCollection', features } }
    },
  },
]

export async function runSource(id: string, b: Bounds | null): Promise<{ result: Result; data?: FC }> {
  const src = SOURCES.find((s) => s.id === id)!
  const t0 = performance.now()
  try {
    const { data, note } = await src.run(b)
    return {
      data,
      result: {
        id, name: src.name, ok: true, count: data.features.length,
        message: 'получено ' + data.features.length + (note ? ', ' + note : ''),
        ms: Math.round(performance.now() - t0),
      },
    }
  } catch (e: any) {
    const m = e?.name === 'AbortError' ? 'таймаут' : e?.message === 'Failed to fetch' ? 'сеть или CORS' : e?.message
    return { result: { id, name: src.name, ok: false, count: 0, message: 'ошибка: ' + m, ms: Math.round(performance.now() - t0) } }
  }
}

export function advance(
  fc: FC,
  base: number,
  now: number,
  spd: (p: any) => number | null,
  crs: (p: any) => number | null
): FC {
  const dt = Math.min(180, Math.max(0, (now - base) / 1000))
  const R = 6371000
  const r = Math.PI / 180
  return {
    type: 'FeatureCollection',
    features: fc.features.map((f) => {
      const v = spd(f.properties)
      const c = crs(f.properties)
      if (v == null || c == null || v <= 0) return f
      const d = ((v / 3.6) * dt) / R
      const [lng, lat] = f.geometry.coordinates
      const la = lat * r
      const th = c * r
      const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(th))
      const lo2 = lng * r + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2))
      return { ...f, geometry: { type: 'Point', coordinates: [((lo2 / r + 540) % 360) - 180, la2 / r] } }
    }),
  }
}

export const LAYERS: { id: string; label: string; paint: any }[] = [
  {
    id: 'quakes',
    label: 'Землетрясения',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 0, 3, 3, 7, 6, 18],
      'circle-color': ['step', ['get', 'mag'], '#8fdcff', 3, '#ffd166', 5, '#ff8a3d', 6, '#ff4d4d'],
      'circle-opacity': 0.75,
      'circle-stroke-width': 1,
      'circle-stroke-color': '#ffffff',
    },
  },
  {
    id: 'events',
    label: 'События NASA',
    paint: {
      'circle-radius': 6,
      'circle-color': '#ff8a3d',
      'circle-opacity': 0.85,
      'circle-stroke-width': 1,
      'circle-stroke-color': '#ffffff',
    },
  },
  {
    id: 'planes',
    label: 'Самолёты',
    paint: {
      'circle-radius': 3.5,
      'circle-color': ['step', ['coalesce', ['get', 'alt'], 0], '#8fdcff', 3000, '#c8d0da', 9000, '#ffffff'],
      'circle-opacity': 0.95,
    },
  },
  {
    id: 'ships',
    label: 'Суда (FI)',
    paint: { 'circle-radius': 3, 'circle-color': '#9fe3d6', 'circle-opacity': 0.9 },
  },
  {
    id: 'trains',
    label: 'Поезда (FI)',
    paint: {
      'circle-radius': 4.5,
      'circle-color': '#ffd166',
      'circle-opacity': 0.95,
      'circle-stroke-width': 1,
      'circle-stroke-color': '#ffffff',
    },
  },
]

export function describe(layer: string, p: any, c: number[]): Sel {
  const pos = c[1].toFixed(3) + ', ' + c[0].toFixed(3)
  if (layer === 'quakes')
    return {
      title: p.place,
      url: p.url,
      rows: [['Тип', 'землетрясение'], ['Магнитуда', String(p.mag)], ['Глубина', c[2] + ' км'],
        ['Время', utc(p.time)], ['Координаты', pos], ['Источник', 'USGS']],
    }
  if (layer === 'events')
    return {
      title: p.title,
      url: p.url,
      rows: [['Тип', p.category], ['Дата', String(p.date).replace('T', ' ').slice(0, 16) + ' UTC'],
        ['Координаты', pos], ['Источник', 'NASA EONET']],
    }
  if (layer === 'ships') {
    const kn = p.sog == null || p.sog >= 102 ? null : p.sog
    return {
      title: 'Судно MMSI ' + p.mmsi,
      rows: [['Тип', 'судно'], ['MMSI', String(p.mmsi)],
        ['Скорость', kn == null ? 'н/д' : kn + ' уз'],
        ['Курс', p.cog == null || p.cog >= 360 ? 'н/д' : Math.round(p.cog) + '°'],
        ['Координаты', pos], ['Данные от', p.t ? utc(p.t) : 'н/д'], ['Источник', 'Fintraffic Digitraffic']],
    }
  }
  if (layer === 'trains')
    return {
      title: 'Поезд № ' + p.train,
      rows: [['Тип', 'поезд'], ['Скорость', (p.speed ?? 'н/д') + ' км/ч'],
        ['Дата отправления', String(p.date)], ['Координаты', pos],
        ['Данные от', p.t ? utc(p.t) : 'н/д'], ['Источник', 'Fintraffic Digitraffic']],
    }
  return {
    title: p.callsign || p.icao,
    rows: [['Тип', 'самолёт'], ['ICAO24', p.icao], ['Страна регистрации', p.country],
      ['Высота', p.alt == null || p.alt === 'null' ? 'н/д' : Math.round(p.alt) + ' м'],
      ['Скорость', p.speed == null || p.speed === 'null' ? 'н/д' : p.speed + ' км/ч'],
      ['Курс', p.track == null || p.track === 'null' ? 'н/д' : Math.round(p.track) + '°'],
      ['На земле', p.ground ? 'да' : 'нет'], ['Данные от', utc(p.t)], ['Источник', 'OpenSky Network']],
  }
}

export { EMPTY }
