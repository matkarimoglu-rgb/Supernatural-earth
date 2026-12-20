import { useEffect, useState } from 'react'

type Pt = [number, number]
const R = 6371
const rad = (d: number) => (d * Math.PI) / 180

// Расстояние по большому кругу, км
export function gcKm(a: Pt, b: Pt) {
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

const J = (u: string) =>
  fetch(u).then((r) => {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  })
const v = (x: any) => (x === undefined || x === null || x === '' ? 'н/д' : String(x))

type Props = { icao: string; callsign: string }

export default function FlightCard({ icao, callsign }: Props) {
  const [ac, setAc] = useState<any>(null)
  const [rt, setRt] = useState<any>(null)
  const [pos, setPos] = useState<any>(null)
  const [photo, setPhoto] = useState<any>(null)
  const [msg, setMsg] = useState('Загрузка данных...')

  // Справочные данные: тип, маршрут, фото. Загружаются один раз на борт.
  useEffect(() => {
    let stop = false
    setAc(null); setRt(null); setPhoto(null); setMsg('Загрузка данных...')
    const cs = callsign.trim()
    Promise.allSettled([
      J('https://api.adsbdb.com/v0/aircraft/' + icao).then((j) => j.response?.aircraft ?? null),
      cs.length > 2
        ? J('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(cs)).then((j) => j.response?.flightroute ?? null)
        : Promise.resolve(null),
      J('https://api.planespotters.net/pub/photos/hex/' + icao).then((j) => j.photos?.[0] ?? null),
    ]).then((res: any[]) => {
      if (stop) return
      setAc(res[0].status === 'fulfilled' ? res[0].value : null)
      setRt(res[1].status === 'fulfilled' ? res[1].value : null)
      setPhoto(res[2].status === 'fulfilled' ? res[2].value : null)
      setMsg('')
    })
    return () => { stop = true }
  }, [icao, callsign])

  // Текущая позиция, скорость и высота: обновляются каждые 30 секунд
  useEffect(() => {
    let stop = false
    const load = () =>
      J('https://api.adsb.lol/v2/icao/' + icao)
        .then((j) => { if (!stop) setPos(j.ac?.[0] ?? null) })
        .catch(() => {})
    load()
    const t = setInterval(load, 30000)
    return () => { stop = true; clearInterval(t) }
  }, [icao])

  const from: Pt | null = rt?.origin?.latitude != null ? [rt.origin.latitude, rt.origin.longitude] : null
  const to: Pt | null = rt?.destination?.latitude != null ? [rt.destination.latitude, rt.destination.longitude] : null
  const here: Pt | null = pos && pos.lat != null ? [pos.lat, pos.lon] : null

  let prog: number | null = null
  let done = 0
  let left = 0
  let eta = ''
  if (from && to && here) {
    done = gcKm(from, here)
    left = gcKm(here, to)
    prog = done + left > 0 ? done / (done + left) : null
    const kmh = pos.gs ? pos.gs * 1.852 : 0
    if (kmh > 50) {
      const h = left / kmh
      eta = Math.floor(h) + ' ч ' + String(Math.round((h % 1) * 60)).padStart(2, '0') + ' мин'
    }
  }

  const img = photo?.thumbnail_large?.src || photo?.thumbnail?.src

  return (
    <>
      <h2>БОРТ {callsign.trim() || icao.toUpperCase()}</h2>
      {img && (
        <a href={photo.link} target="_blank" rel="noreferrer" className="fphoto">
          <img
            src={img}
            alt={v(ac?.type)}
            referrerPolicy="no-referrer"
            onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
          />
          <span>© {v(photo.photographer)}</span>
        </a>
      )}
      {msg && <p className="dim">{msg}</p>}

      {(rt || from || to) && (
        <div className="froute">
          <div>
            <b>{v(rt?.origin?.iata_code || rt?.origin?.icao_code)}</b>
            <small>{v(rt?.origin?.municipality || rt?.origin?.name)}</small>
          </div>
          <span className="fplane">✈</span>
          <div className="fr">
            <b>{v(rt?.destination?.iata_code || rt?.destination?.icao_code)}</b>
            <small>{v(rt?.destination?.municipality || rt?.destination?.name)}</small>
          </div>
        </div>
      )}

      {prog !== null && (
        <>
          <div className="fbar"><i style={{ width: Math.round(prog * 100) + '%' }} /></div>
          <div className="row"><span>Пройдено</span><b>{Math.round(done)} км</b></div>
          <div className="row"><span>Осталось по прямой</span><b>{Math.round(left)} км</b></div>
          {eta && <div className="row"><span>Прибытие по текущей скорости</span><b>около {eta}</b></div>}
        </>
      )}

      {rt?.airline?.name && <div className="row"><span>Авиакомпания</span><b>{rt.airline.name}</b></div>}
      {(ac || pos) && (
        <>
          <div className="row"><span>Тип</span><b>{v(ac?.type || pos?.desc)}</b></div>
          <div className="row"><span>Производитель</span><b>{v(ac?.manufacturer)}</b></div>
          <div className="row"><span>Регистрация</span><b>{v(ac?.registration || pos?.r)}</b></div>
          <div className="row"><span>Владелец</span><b>{v(ac?.registered_owner)}</b></div>
          <div className="row"><span>Высота</span><b>{pos?.alt_baro === 'ground' ? 'на земле' : v(pos?.alt_baro) + ' фт'}</b></div>
          <div className="row"><span>Скорость</span><b>{v(pos?.gs)} уз</b></div>
          <div className="row"><span>Курс</span><b>{v(pos?.track != null ? Math.round(pos.track) : null)}°</b></div>
        </>
      )}
      <p className="dim">
        Плановое и фактическое время вылета и прибытия доступны только в платных API расписаний. Здесь время
        прибытия — оценка по текущей скорости. Фото: Planespotters, маршрут: adsbdb.
      </p>
    </>
  )
}
