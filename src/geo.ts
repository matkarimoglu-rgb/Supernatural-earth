import maplibregl from 'maplibre-gl'

const TZ = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_time_zones.geojson'
const CTRY = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson'

export async function addGeoLayers(
  map: maplibregl.Map,
  onInfo: (s: { title: string; rows: [string, string][] }) => void
) {
  const [tz, ct] = await Promise.all([
    fetch(TZ).then((r) => r.json()),
    fetch(CTRY).then((r) => r.json()),
  ])

  map.addSource('tz', { type: 'geojson', data: tz })
  map.addLayer({
    id: 'tz-fill', type: 'fill', source: 'tz',
    paint: { 'fill-color': '#8fa3b8', 'fill-opacity': 0.07 },
  })
  map.addLayer({
    id: 'tz-line', type: 'line', source: 'tz',
    paint: { 'line-color': 'rgba(200,215,230,0.35)', 'line-width': 0.7, 'line-dasharray': [2, 2] },
  })

  map.addSource('ctry', { type: 'geojson', data: ct })
  map.addLayer({
    id: 'ctry-line', type: 'line', source: 'ctry',
    paint: { 'line-color': 'rgba(255,255,255,0.35)', 'line-width': 0.6 },
  })
  map.addLayer({
    id: 'ctry-hi', type: 'fill', source: 'ctry',
    filter: ['==', ['get', 'ISO_A3'], ''],
    paint: { 'fill-color': '#e3e8ec', 'fill-opacity': 0.18 },
  })

  map.on('click', (e) => {
    const c = map.queryRenderedFeatures(e.point, { layers: ['ctry-line', 'ctry-hi'] })
    const z = map.queryRenderedFeatures(e.point, { layers: ['tz-fill'] })
    const f = c[0]
    if (f) {
      const p: any = f.properties
      map.setFilter('ctry-hi', ['==', ['get', 'ISO_A3'], p.ISO_A3])
      onInfo({
        title: p.NAME,
        rows: [
          ['Тип', 'страна'],
          ['Население (оценка)', p.POP_EST ? Math.round(p.POP_EST / 1e5) / 10 + ' млн' : 'н/д'],
          ['ВВП, млн $', p.GDP_MD ? String(p.GDP_MD) : 'н/д'],
          ['Группа дохода', p.INCOME_GRP || 'н/д'],
          ['Код', p.ISO_A2 || 'н/д'],
        ],
      })
    }
    if (z[0]) {
      const zone = z[0].properties.zone
      onInfo({
        title: 'Часовой пояс UTC' + (zone >= 0 ? '+' : '') + zone,
        rows: [['Тип', 'часовой пояс'], ['Смещение', 'UTC' + (zone >= 0 ? '+' : '') + zone]],
      })
    }
  })
}
