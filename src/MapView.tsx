import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LAYERS, EMPTY, describe, Sel, Bounds, FC } from './sources'
import { addGeoLayers } from './geo'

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
const ICON: Record<string, string> = { planes: 'plane', ships: 'ship', trains: 'train' }
const COLOR: Record<string, string> = { plane: '#f2f4f6', ship: '#9fe3d6', train: '#ffd166' }

function makeIcon(kind: string): ImageData {
  const s = 48
  const cv = document.createElement('canvas')
  cv.width = s
  cv.height = s
  const c = cv.getContext('2d')!
  c.translate(s / 2, s / 2)
  c.fillStyle = COLOR[kind]
  c.strokeStyle = 'rgba(0,0,0,0.6)'
  c.lineWidth = 2
  c.lineJoin = 'round'
  c.beginPath()
  if (kind === 'plane') {
    const pts = [[0, -20], [4, -6], [20, 4], [20, 9], [4, 5], [3, 14], [9, 18], [9, 21], [0, 19], [-9, 21], [-9, 18], [-3, 14], [-4, 5], [-20, 9], [-20, 4], [-4, -6]]
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
  } else if (kind === 'ship') {
    c.moveTo(0, -21); c.lineTo(9, -6); c.lineTo(9, 18); c.lineTo(-9, 18); c.lineTo(-9, -6); c.closePath()
  } else {
    c.rect(-9, -15, 18, 30)
  }
  c.fill()
  c.stroke()
  if (kind === 'train') {
    c.fillStyle = 'rgba(0,0,0,0.55)'
    c.fillRect(-5, -10, 10, 7)
  }
  return c.getImageData(0, 0, s, s)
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
    for (const l of LAYERS) {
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
      map.addLayer({ id: 'rast', type: 'raster', source: 'rast', paint: { 'raster-opacity': 0.92 } }, LAYERS[0].id)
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
      for (const k of ['plane', 'ship', 'train']) {
        if (!map.hasImage(k)) map.addImage(k, makeIcon(k), { pixelRatio: 2 })
      }
      for (const l of LAYERS) {
        map.addSource(l.id, { type: 'geojson', data: EMPTY as any })
        const ic = ICON[l.id]
        if (ic) {
          map.addLayer({
            id: l.id,
            type: 'symbol',
            source: l.id,
            layout: {
              'icon-image': ic,
              'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.75, 8, 1.15],
              'icon-rotate': ['coalesce', ['get', 'track'], ['get', 'cog'], ['get', 'heading'], 0],
              'icon-rotation-alignment': 'map',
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
          p.current.onSelect(describe(l.id, f.properties, (f.geometry as any).coordinates))
        })
        map.on('mouseenter', l.id, () => (map.getCanvas().style.cursor = 'pointer'))
        map.on('mouseleave', l.id, () => (map.getCanvas().style.cursor = ''))
      }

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
      const ids = LAYERS.map((l) => l.id).filter((id) => map.getLayer(id))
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
