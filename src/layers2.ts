import maplibregl from 'maplibre-gl'

export function constantLabels(map: maplibregl.Map) {
  for (const l of map.getStyle().layers) {
    if (l.type === 'symbol' && (l.layout as any)?.['text-field'] && /place|poi|label/i.test(l.id)) {
      try { map.setLayoutProperty(l.id, 'text-size', 12) } catch {}
    }
  }
}

export function addTerrain(map: maplibregl.Map) {
  try {
    map.addSource('dem', {
      type: 'raster-dem',
      tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'],
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 13,
      attribution: 'Terrain: Mapzen / AWS',
    })
    map.setTerrain({ source: 'dem', exaggeration: 1.2 })
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
    map.addLayer(
      {
        id: 'hill', type: 'hillshade', source: 'dem',
        paint: {
          'hillshade-exaggeration': 0.35,
          'hillshade-shadow-color': '#0b0d10',
          'hillshade-highlight-color': '#dfe5ec',
          'hillshade-accent-color': '#5b6470',
        },
      },
      firstSymbol
    )
  } catch (e) {
    console.warn('Рельеф не подключён:', e)
  }
}

export function addTimeLines(map: maplibregl.Map) {
  const lines: any[] = []
  const labels: any[] = []
  for (let h = -12; h <= 12; h++) {
    const lng = h * 15
    lines.push({
      type: 'Feature', properties: {},
      geometry: { type: 'LineString', coordinates: Array.from({ length: 181 }, (_, i) => [lng, -90 + i]) },
    })
    labels.push({
      type: 'Feature', properties: { label: 'UTC' + (h >= 0 ? '+' : '') + h },
      geometry: { type: 'Point', coordinates: [lng + 0.5, 0] },
    })
  }
  map.addSource('tzlines', { type: 'geojson', data: { type: 'FeatureCollection', features: lines } as any })
  map.addLayer({
    id: 'tzlines', type: 'line', source: 'tzlines',
    paint: { 'line-color': 'rgba(255,220,140,0.35)', 'line-width': 0.8, 'line-dasharray': [3, 3] },
  })
  map.addSource('tzlabels', { type: 'geojson', data: { type: 'FeatureCollection', features: labels } as any })
  map.addLayer({
    id: 'tzlabels', type: 'symbol', source: 'tzlabels',
    layout: { 'text-field': ['get', 'label'], 'text-size': 11, 'text-allow-overlap': true },
    paint: { 'text-color': '#ffe2a0', 'text-halo-color': 'rgba(0,0,0,0.6)', 'text-halo-width': 1 },
  })
}
