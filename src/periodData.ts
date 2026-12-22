import { FC } from './sources'

const iso = (d: Date) => d.toISOString().slice(0, 10)

// Землетрясения за период (USGS, магнитуда от 2.5) и события NASA EONET за период
export async function loadPeriod(days: number): Promise<{ quakes: FC; events: FC }> {
  const end = new Date()
  const start = new Date(end.getTime() - days * 86400000)

  const qr = await fetch(
    'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=2.5' +
      '&starttime=' + iso(start) + '&endtime=' + iso(end)
  )
  if (!qr.ok) throw new Error('USGS HTTP ' + qr.status)
  const qj = await qr.json()
  const quakes: FC = { type: 'FeatureCollection', features: qj.features || [] }

  const er = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=300&days=' + days)
  if (!er.ok) throw new Error('EONET HTTP ' + er.status)
  const ej = await er.json()
  const features: any[] = []
  for (const ev of ej.events || []) {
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
  return { quakes, events: { type: 'FeatureCollection', features } }
}
