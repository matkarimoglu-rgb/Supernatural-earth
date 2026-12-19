import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LAYERS, EMPTY, describe, Sel, Bounds, FC } from './sources'

const GLASS_RIM = true

type Raster = { url: string; maxzoom: number } | null

type Props = {
  globe: boolean
  data: Record<string, FC>
  vis: Record<string, boolean>
  raster: Raster
  target: { lng: number; lat: number; zoom: number; n: number } | null
  onSelect: (s: Sel | null) => void
  onCursor: (lng: number, lat: number) => void
  onBounds: (b: Bounds) => void
}

const STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'

export default function MapView(props: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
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
      map.addSource('rast', {
        type: 'raster',
        tiles: [r.url],
        tileSize: 256,
        maxzoom: r.maxzoom,
        attribution: 'NASA GIBS',
      })
      map.addLayer({ id: 'rast', type: 'raster', source: 'rast', paint: { 'raster-opacity': 0.92 } }, LAYERS[0].id)
    }
  }

  const sendBounds = (map: maplibregl.Map) => {
    const b = map.getBounds()
    p.current.onBounds({ lamin: b.getSouth(), lamax: b.getNorth(), lomin: b.getWest(), lomax: b.getEast() })
  }

  useEffect(() => {
    const map = new maplibregl.Map({
      container: box.current!,
      style: STYLE,
      center: [64.5, 41.3],
      zoom: 2,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right')

    map.on('style.load', () => {
      for (const l of LAYERS) {
        map.addSource(l.id, { type: 'geojson', data: EMPTY as any })
        map.addLayer({ id: l.id, type: 'circle', source: l.id, paint: l.paint })
        map.on('click', l.id, (e) => {
          const f = e.features?.[0]
          if (!f) return
          p.current.onSelect(describe(l.id, f.properties, (f.geometry as any).coordinates))
        })
        map.on('mouseenter', l.id, () => (map.getCanvas().style.cursor = 'pointer'))
        map.on('mouseleave', l.id, () => (map.getCanvas().style.cursor = ''))
      }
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

    map.on('moveend', () => sendBounds(map))
    map.on('mousemove', (e) => p.current.onCursor(e.lngLat.lng, e.lngLat.lat))

    return () => {
      readyRef.current = false
      map.remove()
    }
  }, [])

  useEffect(apply, [props.globe, props.data, props.vis])
  useEffect(applyRaster, [props.raster])

  useEffect(() => {
    if (props.target && mapRef.current) {
      mapRef.current.flyTo({
        center: [props.target.lng, props.target.lat],
        zoom: props.target.zoom,
        duration: 1800,
      })
    }
  }, [props.target])

  return <div ref={box} className="mapview" />
}
