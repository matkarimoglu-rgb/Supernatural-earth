import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LAYERS, EMPTY, describe, Sel, Bounds, FC } from './sources'
import { addGeoLayers } from './geo'
import { addTerrain, addTimeLines, applyTheme } from './layers2'
import { drawIcon, ICON_IDS, EVENT_ICON } from './iconset'
import { satDescribe } from './satellites'
import { tx } from './lang'
import { openStreetViewer } from './streetViewer'

type PickState = { from: [number, number] | null; to: [number, number] | null }

type Props = {
  globe: boolean
  data: Record<string, FC>
  vis: Record<string, boolean>
  hist: FC | null
  histMode: boolean
  point: { lat: number; lng: number } | null
  target: { lng: number; lat: number; zoom: number; n: number } | null
  route: [number, number][] | null
  ends: [[number, number], [number, number]] | null
  navMode: boolean
  pick: PickState
  evCats: string[] | null
  quakeMode: 'all' | 'tsunami'
  lang: 'ru' | 'en'
  onSelect: (s: Sel | null) => void
  onCursor: (lng: number, lat: number) => void
  onBounds: (b: Bounds) => void
  onPoint: (lng: number, lat: number) => void
  onInfo: (s: any) => void
  onHist: (name: string) => void
}

const STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const ALL: any[] = [
  ...LAYERS,
  { id: 'sats', label: '', paint: {} },
  { id: 'cams', label: '', paint: {} },
]
const EVENT_MATCH: any = [
  'match', ['get', 'category'],
  ...Object.entries(EVENT_ICON).flatMap(([k, v]) => [k, v]),
  'ev-other',
]
const ICON: Record<string, any> = {
  quakes: ['step', ['get', 'mag'], 'q-low', 3, 'q-mid', 5, 'q-hi', 6, 'q-max'],
  events: EVENT_MATCH,
  planes: 'plane',
  ships: 'ship',
  trains: 'train',
  sats: 'sat',
  cams: 'cam',
}
const ELEV: Record<string, any> = {
  planes: ['coalesce', ['get', 'alt'], 0],
  sats: ['*', ['coalesce', ['get', 'alt'], 0], 1000],
}
const NAME_RU: any = ['coalesce', ['get', 'name:ru'], ['get', 'name:nonlatin'], ['get', 'name']]
const EMPTY_LINE: any = { type: 'FeatureCollection', features: [] }

function setLabels(map: maplibregl.Map, lang: 'ru' | 'en') {
  const expr: any = lang === 'en'
    ? ['coalesce', ['get', 'name:en'], ['get', 'name']]
    : [
        'format', NAME_RU, {},
        ['case', ['all', ['has', 'name:en'], ['!=', ['get', 'name:en'], NAME_RU]], ['concat', '\n', ['get', 'name:en']], ''],
        { 'font-scale': 0.8 },
      ]
  for (const l of map.getStyle().layers) {
    if (l.type === 'symbol' && (l.layout as any)?.['text-field']) {
      try { map.setLayoutProperty(l.id, 'text-field', expr) } catch {}
    }
  }
}

function scaleLabels(map: maplibregl.Map) {
  for (const l of map.getStyle().layers) {
    if (l.type !== 'symbol' || !(l.layout as any)?.['text-field']) continue
    const id = l.id
    const base = /country/i.test(id) ? 15
      : /state|province|region/i.test(id) ? 11
      : /place|city|town|village|capital/i.test(id) ? 12
      : 10
    try {
      map.setLayoutProperty(id, 'text-size', ['interpolate', ['linear'], ['zoom'], 1, base * 0.45, 5, base * 0.8, 9, base])
    } catch {}
  }
}

function centroid(g: any): [number, number] | null {
  let ring: number[][] | null = null
  if (g?.type === 'Polygon') ring = g.coordinates[0]
  else if (g?.type === 'MultiPolygon') {
    for (const poly of g.coordinates) {
      if (!ring || poly[0].length > ring.length) ring = poly[0]
    }
  }
  if (!ring || !ring.length) return null
  let x = 0
  let y = 0
  for (const [a, b] of ring) { x += a; y += b }
  return [x / ring.length, y / ring.length]
}

function labelsOf(fc: FC | null): FC {
  if (!fc) return EMPTY as FC
  const features: any[] = []
  for (const f of fc.features as any[]) {
    const name = f.properties?.NAME
    if (!name) continue
    const c = centroid(f.geometry)
    if (!c) continue
    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { name: String(name) } })
  }
  return { type: 'FeatureCollection', features } as FC
}

const origPaint = new WeakMap<maplibregl.Map, Record<string, any>>()
function setModernDim(map: maplibregl.Map, on: boolean) {
  let store = origPaint.get(map)
  if (!store) { store = {}; origPaint.set(map, store) }
  for (const l of map.getStyle().layers) {
    if (/^(hist|hill|tz|ctry|route)/.test(l.id)) continue
    try {
      if (l.type === 'fill') {
        const key = l.id + ':fo'
        if (!(key in store)) store[key] = map.getPaintProperty(l.id, 'fill-opacity')
        map.setPaintProperty(l.id, 'fill-opacity', on ? 0.22 : store[key] ?? 1)
      }
      if (l.type === 'symbol' && /country/i.test(l.id)) {
        const key = l.id + ':to'
        if (!(key in store)) store[key] = map.getPaintProperty(l.id, 'text-opacity')
        map.setPaintProperty(l.id, 'text-opacity', on ? 0.28 : store[key] ?? 1)
      }
    } catch {}
  }
}

const esc = (s: any) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c])
const dt = (v: any) => {
  const d = new Date(typeof v === 'number' ? v : Number(v) || v)
  return isNaN(+d) ? 'н/д' : d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
}

function tipHtml(layer: string, p: any, c: number[]): string {
  const r = (k: string, v: any) => `<div><span>${esc(k)}:</span> ${esc(v)}</div>`
  const ll = c[1].toFixed(3) + ', ' + c[0].toFixed(3)
  const C = tx('Координаты', 'Coordinates')
  const S = tx('Источник', 'Source')
  const SP = tx('Скорость', 'Speed')
  const AL = tx('Высота', 'Altitude')
  if (layer === 'quakes')
    return `<b>M${esc(p.mag)} ${esc(p.place)}</b>` +
      r(tx('Глубина', 'Depth'), c[2] + ' км') + r(tx('Время', 'Time'), dt(p.time)) + r(C, ll) +
      r(tx('Цунами', 'Tsunami'), p.tsunami ? tx('да', 'yes') : tx('нет', 'no')) +
      (p.felt ? r(tx('Ощутили', 'Felt by'), p.felt + ' ' + tx('чел.', 'people')) : '') + r(S, 'USGS')
  if (layer === 'events')
    return `<b>${esc(p.category)}</b><div>${esc(p.title)}</div>` +
      r(tx('Дата', 'Date'), String(p.date).slice(0, 16).replace('T', ' ')) + r(C, ll) + r(S, 'NASA EONET')
  if (layer === 'planes')
    return `<b>${esc(p.callsign || p.icao)}</b><div>${tx('Самолёт', 'Aircraft')}</div>` +
      r(AL, p.alt == null ? tx('н/д', 'n/a') : Math.round(p.alt) + ' м') +
      r(SP, p.speed == null ? tx('н/д', 'n/a') : p.speed + ' км/ч') +
      r(tx('Статус', 'Status'), p.ground ? tx('на земле', 'on ground') : tx('в полёте', 'in flight')) + r(C, ll)
  if (layer === 'ships')
    return `<b>${tx('Судно', 'Vessel')} MMSI ${esc(p.mmsi)}</b>` +
      r(SP, p.sog == null || p.sog >= 102 ? tx('н/д', 'n/a') : p.sog + ' уз') + r(C, ll)
  if (layer === 'trains')
    return `<b>${tx('Поезд', 'Train')} № ${esc(p.train)}</b>` + r(SP, (p.speed ?? tx('н/д', 'n/a')) + ' км/ч') + r(C, ll)
  if (layer === 'sats')
    return `<b>${esc(p.name)}</b><div>${tx('Спутник', 'Satellite')}</div>` +
      r(AL, p.alt + ' км') + r(SP, p.speed + ' км/ч') + r(C, ll)
  if (layer === 'cams')
    return `<b>${tx('Фото с улицы', 'Street photo')}</b>` + r(tx('Дата', 'Date'), dt(p.captured)) +
      r(tx('Автор', 'Author'), p.creator || tx('н/д', 'n/a'))
  return ''
}

function camDescribe(p: any): Sel {
  return {
    title: tx('Фото с улицы', 'Street photo'),
    rows: [
      [tx('Дата', 'Date'), dt(p.captured)],
      [tx('Автор', 'Author'), p.creator || tx('н/д', 'n/a')],
      [tx('Направление', 'Direction'), p.track == null ? tx('н/д', 'n/a') : Math.round(p.track) + '°'],
      [tx('Источник', 'Source'), 'Mapillary (CC BY-SA)'],
    ],
    url: 'https://www.mapillary.com/app/?pKey=' + p.id,
  }
}

export default function MapView(props: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markerRef = useRef<maplibregl.Marker | null>(null)
  const endMarkers = useRef<maplibregl.Marker[]>([])
  const pickMarkers = useRef<maplibregl.Marker[]>([])
  const viewerRef = useRef<{ remove: () => void } | null>(null)
  const readyRef = useRef(false)
  const frame = useRef<Record<string, FC | undefined>>({})
  const p = useRef(props)
  p.current = props

  // Просмотр улицы закрывается при клике на карту, перемещении и смене раздела
  const clearCam = () => {
    viewerRef.current?.remove()
    viewerRef.current = null
  }

  const showCam = (f: any) => {
    const el = box.current
    if (!el) return
    clearCam()
    viewerRef.current = openStreetViewer(el, f)
  }

  // Ближайшая камера к точке клика
  const camAt = (pt: maplibregl.Point) => {
    const map = mapRef.current
    if (!map || !map.getLayer('cams')) return null
    const feats = map.queryRenderedFeatures([[pt.x - 22, pt.y - 22], [pt.x + 22, pt.y + 22]], { layers: ['cams'] })
    let best: any = null
    let bd = Infinity
    for (const f of feats) {
      const q = map.project((f.geometry as any).coordinates as [number, number])
      const d = (q.x - pt.x) ** 2 + (q.y - pt.y) ** 2
      if (d < bd) { bd = d; best = f }
    }
    return best
  }

  const applyMode = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const g = p.current.globe
    const nav = p.current.navMode
    try { map.setProjection({ type: g ? 'globe' : 'mercator' }) } catch {}
    map.setMaxPitch(nav ? 60 : 0)
    if (nav) { map.dragRotate.enable(); map.touchPitch.enable() }
    else { map.dragRotate.disable(); map.touchPitch.disable() }
    map.dragPan.enable()
    map.touchZoomRotate.enable()
    map.touchZoomRotate.disableRotation()
    map.scrollZoom.enable()
    if (!nav && (map.getPitch() || map.getBearing())) map.easeTo({ pitch: 0, bearing: 0, duration: 400 })
    updateHud()
  }

  const updateHud = () => {
    const map = mapRef.current
    if (!map) return
    const z = map.getZoom()
    const lat = map.getCenter().lat
    const mpp = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * Math.pow(2, z))
    const km = ((box.current?.clientHeight ?? 0) * mpp) / 1000
    window.dispatchEvent(new CustomEvent('obs-hud', { detail: { z, km } }))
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

  const applyFilters = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const cats = p.current.evCats
    const ev: any = cats ? (cats.length ? ['match', ['get', 'category'], cats, true, false] : ['==', ['get', 'category'], '__none__']) : null
    try { if (map.getLayer('events')) map.setFilter('events', ev) } catch {}
    const q: any = p.current.quakeMode === 'tsunami' ? ['==', ['get', 'tsunami'], 1] : null
    try { if (map.getLayer('quakes')) map.setFilter('quakes', q) } catch {}
  }

  const applyHist = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    ;(map.getSource('hist') as maplibregl.GeoJSONSource | undefined)?.setData((p.current.hist ?? EMPTY) as any)
    ;(map.getSource('histlbl') as maplibregl.GeoJSONSource | undefined)?.setData(labelsOf(p.current.hist) as any)
  }

  const applyHistMode = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const on = p.current.histMode
    for (const id of ['hist-fill', 'hist-line', 'hist-lbl']) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none')
    }
    setModernDim(map, on)
  }

  const applyRoute = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const line = p.current.route
    const fc: any = line
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: {} }] }
      : EMPTY_LINE
    ;(map.getSource('route') as maplibregl.GeoJSONSource | undefined)?.setData(fc)
    for (const m of endMarkers.current) m.remove()
    endMarkers.current = []
    const ends = p.current.ends
    if (!ends) return
    ends.forEach(([lng, lat], i) => {
      const el = document.createElement('div')
      el.className = 'routeEnd'
      el.textContent = i === 0 ? 'A' : 'B'
      endMarkers.current.push(new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map))
    })
    const b = new maplibregl.LngLatBounds(ends[0], ends[1])
    if (line) for (const c of line) b.extend(c as [number, number])
    map.fitBounds(b, { padding: { top: 80, bottom: 80, left: 380, right: 80 }, duration: 900, maxZoom: 10, pitch: p.current.navMode ? 45 : 0 })
  }

  const applyPick = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    for (const m of pickMarkers.current) m.remove()
    pickMarkers.current = []
    const pk = p.current.pick
    if (!pk || p.current.ends) return
    const add = (c: [number, number] | null, label: string) => {
      if (!c) return
      const el = document.createElement('div')
      el.className = 'routeEnd'
      el.textContent = label
      pickMarkers.current.push(new maplibregl.Marker({ element: el }).setLngLat(c).addTo(map))
    }
    add(pk.from, 'A')
    add(pk.to, 'B')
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
      renderWorldCopies: false,
      minZoom: 1.3,
      maxZoom: 18,
      maxPitch: 0,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false, visualizePitch: true }), 'bottom-right')
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 140, unit: 'metric' }), 'bottom-left')

    const el = box.current!
    const tip = document.createElement('div')
    tip.className = 'obs-tip'
    el.appendChild(tip)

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
      const firstSymId = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
      const font = (map.getStyle().layers.find((l) => l.type === 'symbol') as any)?.layout?.['text-font']

      map.addSource('hist', { type: 'geojson', data: EMPTY as any })
      map.addLayer({
        id: 'hist-fill', type: 'fill', source: 'hist',
        paint: { 'fill-color': ['coalesce', ['get', 'color'], '#d9b26a'], 'fill-opacity': 0.5 },
        layout: { visibility: 'none' },
      }, firstSymId)
      map.addLayer({
        id: 'hist-line', type: 'line', source: 'hist',
        paint: { 'line-color': '#f5ebcf', 'line-width': 1.2, 'line-opacity': 0.85 },
        layout: { visibility: 'none' },
      }, firstSymId)
      map.on('click', 'hist-fill', (e) => {
        const f = e.features?.[0]
        if (f) p.current.onHist(String(f.properties?.NAME ?? ''))
      })

      map.addSource('histlbl', { type: 'geojson', data: EMPTY as any })
      map.addLayer({
        id: 'hist-lbl', type: 'symbol', source: 'histlbl',
        layout: {
          'text-field': ['get', 'name'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 4, 15, 7, 19],
          'text-allow-overlap': false,
          'text-padding': 6,
          visibility: 'none',
          ...(font ? { 'text-font': font } : {}),
        } as any,
        paint: { 'text-color': '#fff1cc', 'text-halo-color': 'rgba(10,10,12,0.85)', 'text-halo-width': 1.6 },
      })

      map.addSource('route', { type: 'geojson', data: EMPTY_LINE })
      map.addLayer({
        id: 'route-casing', type: 'line', source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': 'rgba(0,0,0,0.6)', 'line-width': 9 },
      }, firstSymId)
      map.addLayer({
        id: 'route-line', type: 'line', source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ff4d3d', 'line-width': 5, 'line-opacity': 0.95 },
      }, firstSymId)

      for (const l of ALL) {
        try {
          map.addSource(l.id, { type: 'geojson', data: EMPTY as any })
          map.addLayer({
            id: l.id,
            type: 'symbol',
            source: l.id,
            layout: {
              'icon-image': ICON[l.id],
              'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 8, 0.9],
              'icon-rotate': ['coalesce', ['get', 'track'], ['get', 'cog'], ['get', 'heading'], 0],
              'icon-rotation-alignment': 'map',
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
            },
          })
          try { map.setPaintProperty(l.id, 'symbol-z-offset', ELEV[l.id] ?? 0) } catch {}
        } catch (err) {
          console.warn('Слой не добавлен:', l.id, err)
        }
      }

      setLabels(map, p.current.lang)
      scaleLabels(map)
      addTerrain(map)
      addTimeLines(map)
      addGeoLayers(map, (s) => p.current.onInfo(s)).catch((err) => console.warn('Слои границ не загружены:', err))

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

      readyRef.current = true
      applyMode()
      apply()
      applyFilters()
      applyHist()
      applyHistMode()
      applyRoute()
      applyPick()
      applyTheme(map, localStorage.getItem('obsidian.theme') || 'spy')
      sendBounds(map)
    })

    const hitAt = (pt: maplibregl.Point) => {
      const ids = ALL.map((l) => l.id).filter((id) => map.getLayer(id))
      if (!ids.length) return undefined
      return map.queryRenderedFeatures([[pt.x - 14, pt.y - 14], [pt.x + 14, pt.y + 14]], { layers: ids })[0]
    }

    map.on('click', (e) => {
      const cam = camAt(e.point)
      if (cam) {
        showCam(cam)
        return
      }
      clearCam()
      const hit = hitAt(e.point)
      if (hit) {
        const id = hit.layer.id
        const c = (hit.geometry as any).coordinates
        p.current.onSelect(id === 'sats' ? satDescribe(hit.properties, c) : describe(id, hit.properties, c))
        return
      }
      p.current.onPoint(e.lngLat.lng, e.lngLat.lat)
    })

    map.on('movestart', clearCam)

    map.on('mousemove', (e) => {
      p.current.onCursor(e.lngLat.lng, e.lngLat.lat)
      const hit = readyRef.current ? hitAt(e.point) : undefined
      if (hit) {
        const c = (hit.geometry as any).coordinates
        tip.innerHTML = tipHtml(hit.layer.id, hit.properties, c)
        tip.style.display = 'block'
        const w = tip.offsetWidth || 260
        const x = e.point.x + 18 + w > el.clientWidth ? e.point.x - w - 12 : e.point.x + 18
        tip.style.left = Math.max(8, x) + 'px'
        tip.style.top = Math.max(8, e.point.y + 18) + 'px'
      } else {
        tip.style.display = 'none'
      }
    })

    map.on('zoom', updateHud)
    map.on('moveend', () => { sendBounds(map); updateHud() })

    return () => {
      window.removeEventListener('obs-frame', onFrame)
      window.removeEventListener('obs-theme', onTheme)
      readyRef.current = false
      markerRef.current = null
      for (const m of endMarkers.current) m.remove()
      for (const m of pickMarkers.current) m.remove()
      endMarkers.current = []
      pickMarkers.current = []
      clearCam()
      map.remove()
      tip.remove()
    }
  }, [])

  useEffect(() => {
    clearCam()
    frame.current.planes = undefined
    frame.current.ships = undefined
    apply()
  }, [props.data, props.vis])

  useEffect(() => { applyFilters() }, [JSON.stringify(props.evCats), props.quakeMode])
  useEffect(() => { applyHist() }, [props.hist])
  useEffect(() => { applyHistMode() }, [props.histMode])
  useEffect(() => { applyRoute(); applyPick() }, [JSON.stringify(props.route), JSON.stringify(props.ends)])
  useEffect(() => { applyPick() }, [JSON.stringify(props.pick)])
  useEffect(() => {
    const map = mapRef.current
    if (map && readyRef.current) setLabels(map, props.lang)
  }, [props.lang])
  useEffect(() => { applyMode() }, [props.globe, props.navMode])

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
      mapRef.current.flyTo({
        center: [props.target.lng, props.target.lat],
        zoom: props.target.zoom,
        pitch: p.current.navMode ? 55 : 0,
        duration: 1800,
      })
    }
  }, [props.target])

  return <div ref={box} className="mapview" />
}
