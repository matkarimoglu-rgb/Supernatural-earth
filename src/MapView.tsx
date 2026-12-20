import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LAYERS, EMPTY, describe, Sel, Bounds, FC } from './sources'
import { addGeoLayers } from './geo'
import { constantLabels, addTerrain, addTimeLines, applyTheme } from './layers2'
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
const ELEV: Record<string, any> = {
  planes: ['coalesce', ['get', 'alt'], 0],
  sats: ['*', ['coalesce', ['get', 'alt'], 0], 1000],
}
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
    ['case', ['all', ['has', 'name:en'], ['!=', ['get', 'name:en'], ru]], ['concat', '\n', ['get', 'name:en']], ''],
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
  // Свежие позиции самолётов, судов и спутников; пишутся напрямую в карту
  const frame = useRef<Record<string, FC | undefined>>({})
  const p = useRef(props)
  p.current = props

  // 3D: вращение и наклон включены. 2D: выключены, наклон сбрасывается.
  const applyMode = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const g = p.current.globe
    try { map.setProjection({ type: g ? 'globe' : 'mercator' }) } catch {}
    if (g) {
      map.dragRotate.enable()
      map.touchPitch.enable()
    } else {
      map.dragRotate.disable()
      map.touchPitch.disable()
      if (map.getPitch() || map.getBearing()) map.easeTo({ pitch: 0, bearing: 0, duration: 400 })
    }
  }

  const apply = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    for (const l of ALL) {
      const fc = frame.current[l.id] ?? p.current.data[l.id] ?? EMPTY
      ;(map.getSource(l.id) as maplibregl.GeoJSONSource | undefined)?.setData(fc as any)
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

    // Позиции приходят событием, без перерисовки приложения
    const onFrame = (e: any) => {
      const d = e.detail as Record<string, FC>
      for (const id in d) {
        frame.current[id] = d[id]
        if (readyRef.current) (map.getSource(id) as maplibregl.GeoJSONSource | undefined)?.setData(d[id] as any)
      }
    }
    const onTheme = (e: any) => { if (readyRef.current) applyTheme(map, e.detail) }
    window.addEventListener('obs-frame', onFrame)
    window.addEventListener('obs-theme', onTheme)

    map.on('style.load', () => {
      for (const k of ICON_IDS) {
        if (!map.hasImage(k)) map.addImage(k, drawIcon(k), { pixelRatio: 2 })
      }
      // Каждый слой создаётся отдельно: ошибка в одном не убирает остальные
      for (const l of ALL) {
        try {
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
            try { map.setPaintProperty(l.id, 'symbol-z-offset', ELEV[l.id] ?? 0) } catch {}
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
        } catch (e) {
          console.warn('Слой не добавлен:', l.id, e)
        }
      }

      labelsRuEn(map)
      constantLabels(map)
      addTerrain(map)
      addTimeLines(map)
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
      applyMode()
      apply()
      applyRaster()
      applyTheme(map, localStorage.getItem('obsidian.theme') || 'glass')
      sendBounds(map)
    })

    // Один обработчик клика с областью 16×16 пикселей
    map.on('click', (e) => {
      const ids = ALL.map((l) => l.id).filter((id) => map.getLayer(id))
      const box: [[number, number], [number, number]] = [
        [e.point.x - 8, e.point.y - 8],
        [e.point.x + 8, e.point.y + 8],
      ]
      const hit = ids.length ? map.queryRenderedFeatures(box, { layers: ids })[0] : undefined
      if (hit) {
        const layer = hit.layer.id
        const c = (hit.geometry as any).coordinates
        p.current.onSelect(layer === 'sats' ? satDescribe(hit.properties, c) : describe(layer, hit.properties, c))
        return
      }
      p.current.onPoint(e.lngLat.lng, e.lngLat.lat)
    })
    map.on('moveend', () => sendBounds(map))
    map.on('mousemove', (e) => p.current.onCursor(e.lngLat.lng, e.lngLat.lat))

    return () => {
      window.removeEventListener('obs-frame', onFrame)
      window.removeEventListener('obs-theme', onTheme)
      readyRef.current = false
      markerRef.current = null
      map.remove()
    }
  }, [])

  // Данные и видимость слоёв. Самолёты и суда сбрасываем, их заново пришлёт следующий кадр.
  useEffect(() => {
    frame.current.planes = undefined
    frame.current.ships = undefined
    apply()
  }, [props.data, props.vis])

  useEffect(applyMode, [props.globe])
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
