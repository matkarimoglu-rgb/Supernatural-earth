import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

export type Selected = {
  title: string
  mag: number
  depth: number
  time: string
  lng: number
  lat: number
  url: string
}

type Props = {
  globe: boolean
  showQuakes: boolean
  quakes: any | null
  target: { lng: number; lat: number; zoom: number; n: number } | null
  onSelect: (s: Selected | null) => void
  onCursor: (lng: number, lat: number) => void
}

const STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
const EMPTY = { type: 'FeatureCollection', features: [] }

export default function MapView(props: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const readyRef = useRef(false)
  const p = useRef(props)
  p.current = props

  const apply = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    map.setProjection({ type: p.current.globe ? 'globe' : 'mercator' })
    const src = map.getSource('quakes') as maplibregl.GeoJSONSource | undefined
    src?.setData((p.current.quakes ?? EMPTY) as any)
    const vis = p.current.showQuakes ? 'visible' : 'none'
    if (map.getLayer('quakes')) map.setLayoutProperty('quakes', 'visibility', vis)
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
      map.addSource('quakes', { type: 'geojson', data: EMPTY as any })
      map.addLayer({
        id: 'quakes',
        type: 'circle',
        source: 'quakes',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['get', 'mag'], 0, 3, 3, 7, 6, 18],
          'circle-color': ['step', ['get', 'mag'], '#8fdcff', 3, '#ffd166', 5, '#ff8a3d', 6, '#ff4d4d'],
          'circle-opacity': 0.75,
          'circle-stroke-width': 1,
          'circle-stroke-color': '#ffffff',
        },
      })
      readyRef.current = true
      apply()
    })

    map.on('click', 'quakes', (e) => {
      const f = e.features?.[0]
      if (!f) return
      const pr: any = f.properties
      const c = (f.geometry as any).coordinates
      p.current.onSelect({
        title: pr.place,
        mag: pr.mag,
        depth: c[2],
        time: new Date(pr.time).toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
        lng: c[0],
        lat: c[1],
        url: pr.url,
      })
    })
    map.on('mouseenter', 'quakes', () => (map.getCanvas().style.cursor = 'pointer'))
    map.on('mouseleave', 'quakes', () => (map.getCanvas().style.cursor = ''))
    map.on('mousemove', (e) => p.current.onCursor(e.lngLat.lng, e.lngLat.lat))

    return () => {
      readyRef.current = false
      map.remove()
    }
  }, [])

  useEffect(apply, [props.globe, props.quakes, props.showQuakes])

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
