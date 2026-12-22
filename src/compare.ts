// Слой для сравнения: дневной снимок MODIS (True Color) за выбранную дату
export const CMP_LAYER = 'MODIS_Terra_CorrectedReflectance_TrueColor'
export const CMP_MAXZOOM = 9

const iso = (d: Date) => d.toISOString().slice(0, 10)

export function gibsUrl(date: string) {
  return (
    'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/' + CMP_LAYER + '/default/' + date +
    '/GoogleMapsCompatible_Level' + CMP_MAXZOOM + '/{z}/{y}/{x}.jpg'
  )
}

// Даты по умолчанию: вчера и месяц назад (больше разница — заметнее изменения)
export function defaultCmp(): { a: string; b: string; mix: number } {
  const now = Date.now()
  return { a: iso(new Date(now - 30 * 864e5)), b: iso(new Date(now - 864e5)), mix: 0 }
}

export type CmpState = { a: string; b: string; mix: number }
