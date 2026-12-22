import { download } from './dossierStore'
import { FC } from './sources'

// Экспорт выбранных слоёв: CSV (открывается в Excel) или GeoJSON (для GIS-программ)
export function exportData(ids: string[], data: Record<string, FC>, fmt: 'csv' | 'geojson') {
  const features = ids.flatMap((id) =>
    (data[id]?.features ?? [])
      .filter((f: any) => f.geometry?.type === 'Point')
      .map((f: any) => ({ type: 'Feature', geometry: f.geometry, properties: { ...f.properties, layer: id } }))
  )
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
  const base = `obsidian-${ids.join('-')}-${stamp}`

  if (fmt === 'geojson') {
    download(new Blob([JSON.stringify({ type: 'FeatureCollection', features })], { type: 'application/geo+json' }), base + '.geojson')
    return
  }

  const keys = new Set<string>(['layer', 'lng', 'lat'])
  const rows = features.map((f: any) => {
    const p = f.properties
    const row: Record<string, any> = { layer: p.layer, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }
    for (const k of Object.keys(p)) {
      const v = p[k]
      if (k !== 'layer' && v !== null && typeof v !== 'object') {
        row[k] = v
        keys.add(k)
      }
    }
    return row
  })
  const cols = Array.from(keys)
  const esc = (v: any) => {
    const s = v == null ? '' : String(v)
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const text = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
  download(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), base + '.csv')
}
