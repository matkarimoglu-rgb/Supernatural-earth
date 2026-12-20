import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LAYERS, EMPTY, describe, Sel, Bounds, FC } from './sources'
import { addGeoLayers } from './geo'
import { drawIcon, ICON_IDS, EVENT_ICON } from './iconset'
import { satDescribe } from './satellites'

const GLASS_RIM = true

type Raster = { url: string; maxzoom: number } | null

type Props = {
  globe: boolean
  data: Record<string, FC>
  vis: Record<string, boolean>
  raster: Raster
  point: { lat: number; lng: number } | null
  target: { lng: number; lat: number; zoom: number; n: number } | null
  onSelect: (s: Sel | null) => void
  onCursor: (lng: number, lat: number) => void
  onBounds: (b: Bounds) => void
  onPoint: (lng: number, lat: number) => void
  onInfo: (s: any) => void
}

const STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const ALL: any[] = [...LAYERS, { id: 'sats', label: 'Спутники', paint: {} }]
const SYMBOL: Record<string, string> = { planes: 'plane', ships: 'ship', trains: 'train', sats: 'sat' }
const EVENT_MATCH: any = [
  'match', ['get', 'category'],
  ...Object.entries(EVENT_ICON).flatMap(([k, v]) => [k, v]),
  'ev-other',
]

function labelsRuEn(map: maplibregl.Map) {
  const ru: any = ['coalesce', ['get', 'name:ru'], ['get', 'name:nonlatin'], ['get', 'name']]
  const expr: any = [
    'format',
    ru, {},
    ['case',
      ['all', ['has', 'name:en'], ['!=', ['get', 'name:en'], ru]],
      ['concat', '\n', ['get', 'name:en']],
      ''],
    { 'font-scale': 0.8 },
  ]
  for (const l of map.getStyle().layers) {
    if (l.type === 'symbol' && (l.layout as any)?.['text-field']) {
      try { map.setLayoutProperty(l.id, 'text-field', expr) } catch {}
    }
  }
}

export default function MapView(props: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markerRef = useRef<maplibregl.Marker | null>(null)
  const readyRef = useRef(false)
  const rastUrl = useRef<string | null>(null)
  const p = useRef(props)
  p.current = props

  const apply = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    map.setProjection({ type: p.current.globe ? 'globe' : 'mercator' })
    for (const l of ALL) {
      const src = map.getSource(l.id) as maplibregl.GeoJSONSource | undefined
      src?.setData((p.current.data[l.id] ?? EMPTY) as any)
      if (map.getLayer(l.id))
        map.setLayoutProperty(l.id, 'visibility', p.current.vis[l.id] ? 'visible' : 'none')
    }
  }

  const applyRaster = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const r = p.current.raster
    const url = r ? r.url : null
    if (url === rastUrl.current) return
    if (map.getLayer('rast')) map.removeLayer('rast')
    if (map.getSource('rast')) map.removeSource('rast')
    rastUrl.current = url
    if (r) {
      map.addSource('rast', { type: 'raster', tiles: [r.url], tileSize: 256, maxzoom: r.maxzoom, attribution: 'NASA GIBS' })
      map.addLayer({ id: 'rast', type: 'raster', source: 'rast', paint: { 'raster-opacity': 0.92 } }, ALL[0].id)
    }
  }

  const sendBounds = (map: maplibregl.Map) => {
    const b = map.getBounds()
    p.current.onBounds({ lamin: b.getSouth(), lamax: b.getNorth(), lomin: b.getWest(), lomax: b.getEast() })
  }

  useEffect(() => {
    const map = new maplibregl.Map({ container: box.current!, style: STYLE, center: [64.5, 41.3], zoom: 2 })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right')

    map.on('style.load', () => {
      for (const k of ICON_IDS) {
        if (!map.hasImage(k)) map.addImage(k, drawIcon(k), { pixelRatio: 2 })
      }
      for (const l of ALL) {
        map.addSource(l.id, { type: 'geojson', data: EMPTY as any })
        if (SYMBOL[l.id]) {
          map.addLayer({
            id: l.id, type: 'symbol', source: l.id,
            layout: {
              'icon-image': SYMBOL[l.id],
              'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 8, 0.8],
              'icon-rotate': ['coalesce', ['get', 'track'], ['get', 'cog'], ['get', 'heading'], 0],
              'icon-rotation-alignment': 'map',
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
          })
        } else if (l.id === 'events') {
          map.addLayer({
            id: l.id, type: 'symbol', source: l.id,
            layout: {
              'icon-image': EVENT_MATCH,
              'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.45, 8, 0.75],
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
          })
        } else {
          map.addLayer({ id: l.id, type: 'circle', source: l.id, paint: l.paint })
        }
        map.on('click', l.id, (e) => {
          const f = e.features?.[0]
          if (!f) return
          const c = (f.geometry as any).coordinates
          p.current.onSelect(l.id === 'sats' ? satDescribe(f.properties, c) : describe(l.id, f.properties, c))
        })
        map.on('mouseenter', l.id, () => (map.getCanvas().style.cursor = 'pointer'))
        map.on('mouseleave', l.id, () => (map.getCanvas().style.cursor = ''))
      }

      labelsRuEn(map)
      addGeoLayers(map, (s) => p.current.onInfo(s)).catch((e) => console.warn('Слои границ не загружены:', e))

      if (GLASS_RIM) {
        try {
          ;(map as any).setSky({
            'sky-color': '#8f9aa6',
            'horizon-color': '#d7dde3',
            'fog-color': '#c7ced6',
            'sky-horizon-blend': 0.5,
            'horizon-fog-blend': 0.5,
            'fog-ground-blend': 0.1,
            'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
          })
        } catch {}
      }
      readyRef.current = true
      apply()
      applyRaster()
      sendBounds(map)
    })

    map.on('click', (e) => {
      const ids = ALL.map((l) => l.id).filter((id) => map.getLayer(id))
      if (ids.length && map.queryRenderedFeatures(e.point, { layers: ids }).length) return
      p.current.onPoint(e.lngLat.lng, e.lngLat.lat)
    })
    map.on('moveend', () => sendBounds(map))
    map.on('mousemove', (e) => p.current.onCursor(e.lngLat.lng, e.lngLat.lat))

    return () => {
      readyRef.current = false
      markerRef.current = null
      map.remove()
    }
  }, [])

  useEffect(apply, [props.globe, props.data, props.vis])
  useEffect(applyRaster, [props.raster])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const pt = props.point
    if (!pt) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    if (!markerRef.current) {
      const el = document.createElement('div')
      el.className = 'pin'
      markerRef.current = new maplibregl.Marker({ element: el }).setLngLat([pt.lng, pt.lat]).addTo(map)
    } else {
      markerRef.current.setLngLat([pt.lng, pt.lat])
    }
  }, [props.point?.lat, props.point?.lng])

  useEffect(() => {
    if (props.target && mapRef.current) {
      mapRef.current.flyTo({ center: [props.target.lng, props.target.lat], zoom: props.target.zoom, duration: 1800 })
    }
  }, [props.target])

  return <div ref={box} className="mapview" />
}
