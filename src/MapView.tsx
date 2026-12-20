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
const CURSOR =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><circle cx='16' cy='16' r='10' fill='none' stroke='white' stroke-opacity='.8'/><circle cx='16' cy='16' r='1.8' fill='white'/><path d='M16 2v8M16 22v8M2 16h8M22 16h8' stroke='white' stroke-opacity='.8'/></svg>\") 16 16, crosshair"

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

function tipText(layer: string, p: any): string {
  if (layer === 'sats') return p.name + (p.alt != null ? ' · ' + p.alt + ' км' : '')
  if (layer === 'planes') return (p.callsign || p.icao) + (p.alt != null ? ' · ' + Math.round(p.alt) + ' м' : '')
  if (layer === 'ships') return 'Судно MMSI ' + p.mmsi
  if (layer === 'trains') return 'Поезд № ' + p.train
  if (layer === 'events') return p.category + ': ' + p.title
  if (layer === 'quakes') return 'M' + p.mag + ' ' + p.place
  return ''
}

export default function MapView(props: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markerRef = useRef<maplibregl.Marker | null>(null)
  const readyRef = useRef(false)
  const rastUrl = useRef<string | null>(null)
  const frame = useRef<Record<string, FC | undefined>>({})
  const drag = useRef<{ x: number; y: number } | null>(null)
  const moved = useRef(0)
  const p = useRef(props)
  p.current = props

  // 3D: вращение колёсиком и перетаскивание двигают центр, шар остаётся в центре. 2D: обычная панорама.
  const applyMode = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const g = p.current.globe
    try { map.setProjection({ type: g ? 'globe' : 'mercator' }) } catch {}
    if (g) {
      map.dragPan.disable()
      map.dragRotate.disable()
      map.touchPitch.disable()
    } else {
      map.dragPan.enable()
      map.dragRotate.enable()
      map.touchPitch.enable()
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

    const el = box.current!
    const tip = document.createElement('div')
    tip.className = 'obs-tip'
    el.appendChild(tip)

    // Перетаскивание в 3D: сдвигаем центр карты по смещению мыши
    const down = (e: MouseEvent) => {
      moved.current = 0
      if (p.current.globe && e.button === 0) drag.current = { x: e.clientX, y: e.clientY }
    }
    const move = (e: MouseEvent) => {
      const d = drag.current
      if (!d || !mapRef.current) return
      const m = mapRef.current
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      drag.current = { x: e.clientX, y: e.clientY }
      moved.current += Math.abs(dx) + Math.abs(dy)
      const c = m.getCenter()
      const k = 360 / (512 * Math.pow(2, m.getZoom()))
      const cosLat = Math.max(0.2, Math.cos((c.lat * Math.PI) / 180))
      m.jumpTo({
        center: [c.lng - (dx * k) / cosLat, Math.max(-85, Math.min(85, c.lat + dy * k))],
      })
    }
    const up = () => { drag.current = null }
    el.addEventListener('mousedown', down)
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)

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
        } catch (err) {
          console.warn('Слой не добавлен:', l.id, err)
        }
      }

      labelsRuEn(map)
      constantLabels(map)
      addTerrain(map)
      addTimeLines(map)
      addGeoLayers(map, (s) => p.current.onInfo(s)).catch((err) => console.warn('Слои границ не загружены:', err))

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

    const hitAt = (pt: maplibregl.Point) => {
      const ids = ALL.map((l) => l.id).filter((id) => map.getLayer(id))
      if (!ids.length) return undefined
      return map.queryRenderedFeatures(
        [[pt.x - 8, pt.y - 8], [pt.x + 8, pt.y + 8]],
        { layers: ids }
      )[0]
    }

    map.on('click', (e) => {
      if (moved.current > 4) { moved.current = 0; return }
      const hit = hitAt(e.point)
      if (hit) {
        const c = (hit.geometry as any).coordinates
        p.current.onSelect(hit.layer.id === 'sats' ? satDescribe(hit.properties, c) : describe(hit.layer.id, hit.properties, c))
        return
      }
      p.current.onPoint(e.lngLat.lng, e.lngLat.lat)
    })

    map.on('mousemove', (e) => {
      p.current.onCursor(e.lngLat.lng, e.lngLat.lat)
      const hit = readyRef.current ? hitAt(e.point) : undefined
      if (hit && !drag.current) {
        tip.style.display = 'block'
        tip.style.left = e.point.x + 16 + 'px'
        tip.style.top = e.point.y + 16 + 'px'
        tip.textContent = tipText(hit.layer.id, hit.properties)
      } else {
        tip.style.display = 'none'
      }
    })
    map.on('moveend', () => sendBounds(map))

    return () => {
      el.removeEventListener('mousedown', down)
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      window.removeEventListener('obs-frame', onFrame)
      window.removeEventListener('obs-theme', onTheme)
      readyRef.current = false
      markerRef.current = null
      map.remove()
      tip.remove()
    }
  }, [])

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

  return <div ref={box} className="mapview" style={{ cursor: CURSOR }} />
}
