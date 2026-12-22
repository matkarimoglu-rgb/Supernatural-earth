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
    const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
    map.addLayer(
      {
        id: 'hill', type: 'hillshade', source: 'dem',
        paint: {
          'hillshade-exaggeration': 0.3,
          'hillshade-shadow-color': '#0b0d10',
          'hillshade-highlight-color': '#dfe5ec',
          'hillshade-accent-color': '#5b6470',
        },
      },
      firstSymbol
    )
  } catch (e) {
    console.warn('Затенение рельефа не подключено:', e)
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

type Pal = { bg: string; land: string; water: string; line: string; sky: string; horizon: string; fog: string }

const PALETTES: Record<string, Pal> = {
  graphite: { bg: '#1b1d21', land: '#2a2d33', water: '#101418', line: 'rgba(200,205,212,0.45)', sky: '#2a2d33', horizon: '#4a4f57', fog: '#33373e' },
  hud: { bg: '#06121c', land: '#0c2233', water: '#031018', line: 'rgba(120,220,255,0.5)', sky: '#0a2536', horizon: '#1d5e7a', fog: '#0b2a3d' },
  atlas: { bg: '#17181a', land: '#2b2d30', water: '#0d0e10', line: 'rgba(255,255,255,0.7)', sky: '#0b0c0d', horizon: '#2b2e33', fog: '#15171a' },
  spy: { bg: '#030506', land: '#081014', water: '#02060a', line: 'rgba(0,255,210,0.28)', sky: '#02080a', horizon: '#0b3a36', fog: '#03100f' },
  batcave: { bg: '#060607', land: '#111114', water: '#060709', line: 'rgba(255,200,61,0.35)', sky: '#0a0a0c', horizon: '#2a2208', fog: '#0c0c0e' },
  shield: { bg: '#020811', land: '#0a1a2e', water: '#02060e', line: 'rgba(79,227,255,0.35)', sky: '#03111f', horizon: '#0d4a66', fog: '#041423' },
}

const SKY_BASE: any = {
  'sky-horizon-blend': 0.5,
  'horizon-fog-blend': 0.5,
  'fog-ground-blend': 0.1,
  'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
}
const GLASS_SKY: any = { 'sky-color': '#8f9aa6', 'horizon-color': '#d7dde3', 'fog-color': '#c7ced6' }

function setSkyFor(map: maplibregl.Map, pal: Pal | null) {
  try {
    ;(map as any).setSky({
      ...SKY_BASE,
      ...(pal ? { 'sky-color': pal.sky, 'horizon-color': pal.horizon, 'fog-color': pal.fog } : GLASS_SKY),
    })
  } catch {}
}

const saved = new WeakMap<maplibregl.Map, Record<string, { k: string; v: any }>>()

// Перекрашивает карту и глобус под выбранную тему. «glass» возвращает исходные цвета.
export function applyTheme(map: maplibregl.Map, theme: string) {
  const style = map.getStyle()
  if (!style) return
  if (!saved.has(map)) {
    const o: Record<string, { k: string; v: any }> = {}
    for (const l of style.layers) {
      const k = l.type === 'background' ? 'background-color'
        : l.type === 'fill' ? 'fill-color'
        : l.type === 'line' ? 'line-color' : ''
      if (!k) continue
      try { o[l.id] = { k, v: map.getPaintProperty(l.id, k) } } catch {}
    }
    saved.set(map, o)
  }
  const o = saved.get(map)!
  const pal = PALETTES[theme]

  if (!pal) {
    for (const id in o) { try { map.setPaintProperty(id, o[id].k, o[id].v) } catch {} }
    setSkyFor(map, null)
    return
  }
  for (const l of style.layers) {
    try {
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', pal.bg)
      else if (l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', /water/i.test(l.id) ? pal.water : pal.land)
      else if (l.type === 'line' && /boundar|admin/i.test(l.id)) map.setPaintProperty(l.id, 'line-color', pal.line)
    } catch {}
  }
  setSkyFor(map, pal)
}
