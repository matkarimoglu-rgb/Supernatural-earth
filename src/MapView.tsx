import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LAYERS, EMPTY, describe, Sel, Bounds, FC } from './sources'
import { addGeoLayers } from './geo'
import { addTerrain, addTimeLines, applyTheme } from './layers2'
import { drawIcon, ICON_IDS, EVENT_ICON } from './iconset'
import { satDescribe } from './satellites'
import { tx } from './lang'
import { CmpState, gibsUrl, CMP_MAXZOOM } from './compare'

const GLASS_RIM = true

type Raster = { url: string; maxzoom: number } | null

type Props = {
  globe: boolean
  data: Record<string, FC>
  vis: Record<string, boolean>
  hist: FC | null
  cmp: CmpState | null
  point: { lat: number; lng: number } | null
  target: { lng: number; lat: number; zoom: number; n: number } | null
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

function setLabels(map: maplibregl.Map, lang: 'ru' | 'en') {
  const expr: any = lang === 'en'
    ? ['coalesce', ['get', 'name:en'], ['get', 'name']]
    : [
        'format',
        NAME_RU, {},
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
  const readyRef = useRef(false)
  const frame = useRef<Record<string, FC | undefined>>({})
  const firstSym = useRef<string | undefined>(undefined)
  const cmpKey = useRef('')
  const p = useRef(props)
  p.current = props

  const applyMode = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const g = p.current.globe
    try { map.setProjection({ type: g ? 'globe' : 'mercator' }) } catch {}
    map.setMaxPitch(0)
    map.dragRotate.disable()
    map.touchPitch.disable()
    map.dragPan.enable()
    map.touchZoomRotate.enable()
    map.touchZoomRotate.disableRotation()
    map.scrollZoom.enable()
    if (!g && (map.getPitch() || map.getBearing())) map.easeTo({ pitch: 0, bearing: 0, duration: 400 })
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
  }

  // Сравнение: два снимка под точками; ползунок меняет непрозрачность
  const applyCompare = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const c = p.current.cmp
    const key = c ? gibsUrl(c.a) + '|' + gibsUrl(c.b) : ''
    if (key !== cmpKey.current) {
      for (const id of ['cmpA', 'cmpB']) {
        if (map.getLayer(id)) map.removeLayer(id)
        if (map.getSource(id)) map.removeSource(id)
      }
      cmpKey.current = key
      if (c) {
        const urls: [string, string][] = [['cmpA', gibsUrl(c.a)], ['cmpB', gibsUrl(c.b)]]
        for (const [id, url] of urls) {
          map.addSource(id, { type: 'raster', tiles: [url], tileSize: 256, maxzoom: CMP_MAXZOOM, attribution: 'NASA GIBS' })
          map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': 0 } }, firstSym.current)
        }
      }
    }
    if (c) {
      map.setPaintProperty('cmpA', 'raster-opacity', 1 - c.mix / 100)
      map.setPaintProperty('cmpB', 'raster-opacity', c.mix / 100)
    }
  }

  const applyRaster = () => {
    const map = mapRef.current
    if (!map || !readyRef.current) return
    const r = p.current.raster
    void r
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
    map.addControl(new maplibregl.NavigationControl({ showCompass: false, visualizePitch: false }), 'bottom-right')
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
      firstSym.current = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
      map.addSource('hist', { type: 'geojson', data: EMPTY as any })
      map.addLayer({ id: 'hist-fill', type: 'fill', source: 'hist', paint: { 'fill-color': '#d9b26a', 'fill-opacity': 0.3 } }, firstSym.current)
      map.addLayer({ id: 'hist-line', type: 'line', source: 'hist', paint: { 'line-color': '#f2e2b8', 'line-width': 1, 'line-opacity': 0.75 } }, firstSym.current)
      map.on('click', 'hist-fill', (e) => {
        const f = e.features?.[0]
        if (f) p.current.onHist(String(f.properties?.NAME ?? ''))
      })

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
      applyFilters()
      applyHist()
      applyCompare()
      applyTheme(map, localStorage.getItem('obsidian.theme') || 'glass')
      sendBounds(map)
    })

    const hitAt = (pt: maplibregl.Point) => {
      const ids = ALL.map((l) => l.id).filter((id) => map.getLayer(id))
      if (!ids.length) return undefined
      return map.queryRenderedFeatures([[pt.x - 14, pt.y - 14], [pt.x + 14, pt.y + 14]], { layers: ids })[0]
    }

    map.on('click', (e) => {
      const hit = hitAt(e.point)
      if (hit) {
        const id = hit.layer.id
        const c = (hit.geometry as any).coordinates
        if (id === 'cams') p.current.onSelect(camDescribe(hit.properties))
        else p.current.onSelect(id === 'sats' ? satDescribe(hit.properties, c) : describe(id, hit.properties, c))
        return
      }
      p.current.onPoint(e.lngLat.lng, e.lngLat.lat)
    })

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
      map.remove()
      tip.remove()
    }
  }, [])

  useEffect(() => {
    frame.current.planes = undefined
    frame.current.ships = undefined
    apply()
  }, [props.data, props.vis])

  useEffect(() => { applyFilters() }, [JSON.stringify(props.evCats), props.quakeMode])
  useEffect(() => { applyHist() }, [props.hist])
  useEffect(() => { applyCompare() }, [JSON.stringify(props.cmp)])
  useEffect(() => {
    const map = mapRef.current
    if (map && readyRef.current) setLabels(map, props.lang)
  }, [props.lang])
  useEffect(() => { applyMode() }, [props.globe])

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
