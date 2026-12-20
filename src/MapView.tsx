import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LAYERS, EMPTY, describe, Sel, Bounds, FC } from './sources'
import { addGeoLayers } from './geo'
import { constantLabels, addTerrain, addTimeLines, applyTheme } from './layers2'
import { drawIcon, ICON_IDS } from './iconset'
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
const ALL: any[] = [
  ...LAYERS,
  { id: 'sats', label: 'Спутники', paint: {} },
  { id: 'cams', label: 'Камеры', paint: {} },
]
const SYMBOL: Record<string, string> = { planes: 'plane', ships: 'ship', trains: 'train', sats: 'sat', cams: 'cam' }
const ELEV: Record<string, any> = {
  planes: ['coalesce', ['get', 'alt'], 0],
  sats: ['*', ['coalesce', ['get', 'alt'], 0], 1000],
}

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

const esc = (s: any) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c])
const row = (k: string, v: any) => `<div><span>${esc(k)}:</span> ${esc(v)}</div>`
const ll = (c: number[]) => c[1].toFixed(3) + ', ' + c[0].toFixed(3)
const kn = (v: any) => (v == null || v >= 102 ? 'н/д' : v + ' уз')
const dt = (v: any) => {
  const d = new Date(typeof v === 'number' ? v : Number(v) || v)
  return isNaN(+d) ? 'н/д' : d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
}

function camDescribe(p: any): Sel {
  return {
    title: 'Фото с улицы',
    rows: [
      ['Тип', 'уличное фото'],
      ['Дата', dt(p.captured)],
      ['Автор', p.creator || 'н/д'],
      ['Направление', p.track == null ? 'н/д' : Math.round(p.track) + '°'],
      ['Источник', 'Mapillary (CC BY-SA)'],
    ],
    url: 'https://www.mapillary.com/app/?pKey=' + p.id,
  }
}

function tipHtml(layer: string, p: any, c: number[]): string {
  if (layer === 'quakes') {
    const t = p.time ? new Date(p.time).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : 'н/д'
    return (
      `<b>Землетрясение M${esc(p.mag)}</b><div>${esc(p.place)}</div>` +
      row('Глубина', c[2] + ' км') +
      row('Время', t) +
      row('Координаты', ll(c)) +
      row('Цунами', p.tsunami ? 'да' : 'нет') +
      (p.alert ? row('Тревога USGS', p.alert) : '') +
      (p.felt ? row('Ощутили', p.felt + ' чел.') : '') +
      row('Источник', 'USGS')
    )
  }
  if (layer === 'events') {
    let host = ''
    try { host = new URL(p.url).hostname } catch {}
    return (
      `<b>${esc(p.category)}</b><div>${esc(p.title)}</div>` +
      row('Дата', String(p.date).replace('T', ' ').slice(0, 16) + ' UTC') +
      row('Координаты', ll(c)) +
      row('Источник', 'NASA EONET' + (host ? ' (' + host + ')' : ''))
    )
  }
  if (layer === 'planes') {
    return (
      `<b>${esc(p.callsign || p.icao)}</b><div>Самолёт</div>` +
      row('ICAO24', p.icao) +
      row('Высота', p.alt == null ? 'н/д' : Math.round(p.alt) + ' м') +
      row('Скорость', p.speed == null ? 'н/д' : p.speed + ' км/ч') +
      row('Курс', p.track == null ? 'н/д' : Math.round(p.track) + '°') +
      row('Статус', p.ground ? 'на земле' : 'в полёте') +
      row('Координаты', ll(c))
    )
  }
  if (layer === 'ships') {
    return (
      `<b>Судно MMSI ${esc(p.mmsi)}</b><div>Морской транспорт</div>` +
      row('Скорость', kn(p.sog)) +
      row('Курс', p.cog == null || p.cog >= 360 ? 'н/д' : Math.round(p.cog) + '°') +
      row('Координаты', ll(c))
    )
  }
  if (layer === 'trains') {
    return (
      `<b>Поезд № ${esc(p.train)}</b><div>Железная дорога</div>` +
      row('Скорость', (p.speed ?? 'н/д') + ' км/ч') +
      row('Отправление', p.date ?? 'н/д') +
      row('Координаты', ll(c))
    )
  }
  if (layer === 'sats') {
    return (
      `<b>${esc(p.name)}</b><div>Спутник</div>` +
      row('Высота', p.alt + ' км') +
      row('Скорость', p.speed + ' км/ч') +
      row('Координаты', ll(c)) +
      row('Расчёт', 'SGP4 по CelesTrak')
    )
  }
  if (layer === 'cams') {
    return (
      `<b>Фото с улицы</b><div>Mapillary</div>` +
      row('Дата', dt(p.captured)) +
      row('Автор', p.creator || 'н/д')
    )
  }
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
  const pointerId = useRef<number | null>(null)
  const moved = useRef(0)
  const p = useRef(props)
  p.current = props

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

    // Вращение глобуса пальцем и мышью: pointer-события работают и на планшете
    const down = (e: PointerEvent) => {
      if (!p.current.globe || pointerId.current !== null) return
      pointerId.current = e.pointerId
      drag.current = { x: e.clientX, y: e.clientY }
      moved.current = 0
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId.current) return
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
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId.current) return
      pointerId.current = null
      drag.current = null
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)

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
        [[pt.x - 14, pt.y - 14], [pt.x + 14, pt.y + 14]],
        { layers: ids }
      )[0]
    }

    map.on('click', (e) => {
      if (moved.current > 4) { moved.current = 0; return }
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
      const hit = readyRef.current && !drag.current ? hitAt(e.point) : undefined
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
    map.on('moveend', () => sendBounds(map))

    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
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

  return <div ref={box} className="mapview" />
}