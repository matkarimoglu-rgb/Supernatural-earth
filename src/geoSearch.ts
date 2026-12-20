import { Place } from './lib'

export async function choosePointFn(
  lng: number,
  lat: number,
  setPlace: (p: Place) => void,
  setMsg: (s: string) => void
) {
  const fb = lat.toFixed(3) + ', ' + lng.toFixed(3)
  setPlace({ name: 'Точка ' + fb, lat, lng })
  setMsg('Точка: ' + fb)
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=ru&lat=' + lat + '&lon=' + lng
    )
    const j = await r.json()
    if (!j || j.error) return
    const a = j.address || {}
    const short = j.name || a.city || a.town || a.village || a.county || a.state || a.country
    setPlace({ name: j.display_name, lat, lng, short })
    setMsg(j.display_name)
  } catch {}
}

export async function searchFn(
  q: string,
  setTarget: (t: any) => void,
  setPlace: (p: Place) => void,
  setMsg: (s: string) => void,
  choose: (lng: number, lat: number) => Promise<void>
) {
  setMsg('Поиск...')
  const m = q.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/)
  if (m) {
    setTarget({ lat: +m[1], lng: +m[2], zoom: 8, n: Date.now() })
    await choose(+m[2], +m[1])
    return
  }
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ru&q=' + encodeURIComponent(q))
    const res = await r.json()
    if (!res.length) return setMsg('Ничего не найдено')
    const bb = res[0].boundingbox
    const z = bb ? Math.max(3, Math.min(12, 9 - Math.log2(Math.abs(+bb[1] - +bb[0]) + 0.01))) : 8
    setTarget({ lat: +res[0].lat, lng: +res[0].lon, zoom: z, n: Date.now() })
    setPlace({
      name: res[0].display_name, lat: +res[0].lat, lng: +res[0].lon,
      short: res[0].name || String(res[0].display_name).split(',')[0],
    })
    setMsg(res[0].display_name)
  } catch {
    setMsg('Ошибка поиска')
  }
}
