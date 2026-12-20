import { Bounds, FC, Result } from './sources'

const NM = 1.852

function radiusNm(b: Bounds) {
  const lat = (b.lamin + b.lamax) / 2
  const dLat = ((b.lamax - b.lamin) / 2) * 111.32
  const dLng = ((b.lomax - b.lomin) / 2) * 111.32 * Math.cos((lat * Math.PI) / 180)
  return Math.min(250, Math.max(5, Math.hypot(dLat, dLng) / NM))
}

export async function runPlanes(b: Bounds | null): Promise<{ result: Result; data?: FC }> {
  const t0 = performance.now()
  const lat = b ? (b.lamin + b.lamax) / 2 : 41.3
  const lng = b ? (b.lomin + b.lomax) / 2 : 64.5
  const r = b ? Math.round(radiusNm(b)) : 250
  const name = 'adsb.lol: самолёты'
  try {
    const url = `https://api.adsb.lol/v2/point/${lat.toFixed(3)}/${lng.toFixed(3)}/${r}`
    const res = await fetch(url)
    if (!res.ok) throw new Error('HTTP ' + res.status + (res.status === 429 ? ' (лимит)' : ''))
    const j: any = await res.json()
    const features: any[] = []
    for (const a of j.ac || []) {
      if (typeof a.lat !== 'number' || typeof a.lon !== 'number') continue
      const onGround = a.alt_baro === 'ground'
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
        properties: {
          icao: a.hex,
          callsign: (a.flight || '').trim(),
          country: '',
          alt: onGround ? 0 : typeof a.alt_baro === 'number' ? a.alt_baro * 0.3048 : null,
          ground: onGround,
          speed: typeof a.gs === 'number' ? Math.round(a.gs * NM) : null,
          track: typeof a.track === 'number' ? a.track : null,
          t: Date.now(),
        },
      })
    }
    const data: FC = { type: 'FeatureCollection', features }
    return {
      data,
      result: {
        id: 'planes', name, ok: true, count: features.length,
        message: 'получено ' + features.length + ' (радиус ' + r + ' нм)',
        ms: Math.round(performance.now() - t0),
      },
    }
  } catch (e: any) {
    return {
      result: {
        id: 'planes', name, ok: false, count: 0,
        message: 'ошибка: ' + (e?.message === 'Failed to fetch' ? 'сеть или CORS' : e?.message),
        ms: Math.round(performance.now() - t0),
      },
    }
  }
}
