import { useEffect, useState } from 'react'

const v = (x: any) => (x === undefined || x === null || x === '' ? 'н/д' : String(x))

export default function FlightCard({ icao, callsign }: { icao: string; callsign?: string }) {
  const [ac, setAc] = useState<any>(null)
  const [rt, setRt] = useState<any>(null)
  const [msg, setMsg] = useState('Загрузка данных о борте...')

  useEffect(() => {
    let stop = false
    setAc(null); setRt(null); setMsg('Загрузка данных о борте...')
    const a = fetch('https://api.adsbdb.com/v0/aircraft/' + icao)
      .then((r) => r.json()).then((j) => j.response?.aircraft ?? null).catch(() => null)
    const c = callsign
      ? fetch('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(callsign))
          .then((r) => r.json()).then((j) => j.response?.flightroute ?? null).catch(() => null)
      : Promise.resolve(null)
    Promise.all([a, c]).then(([x, y]) => {
      if (stop) return
      setAc(x); setRt(y)
      setMsg(x || y ? '' : 'В открытой базе нет данных об этом борте или рейсе.')
    })
    return () => { stop = true }
  }, [icao, callsign])

  return (
    <>
      <h2>ДАННЫЕ О САМОЛЁТЕ</h2>
      {msg && <p className="dim">{msg}</p>}
      {ac && (
        <>
          <div className="row"><span>Тип</span><b>{v(ac.type)}</b></div>
          <div className="row"><span>Производитель</span><b>{v(ac.manufacturer)}</b></div>
          <div className="row"><span>Регистрация</span><b>{v(ac.registration)}</b></div>
          <div className="row"><span>Владелец</span><b>{v(ac.registered_owner)}</b></div>
          <div className="row"><span>Страна регистрации</span><b>{v(ac.registered_owner_country_name)}</b></div>
        </>
      )}
      {rt && (
        <>
          <h2>РЕЙС {callsign}</h2>
          <div className="row"><span>Авиакомпания</span><b>{v(rt.airline?.name)}</b></div>
          <div className="row"><span>Вылет из</span><b>{v(rt.origin?.name)}</b></div>
          <div className="row"><span>Прибытие в</span><b>{v(rt.destination?.name)}</b></div>
        </>
      )}
      <p className="dim">Источник: adsbdb.com. Маршрут заполняется сообществом, расписания и статуса задержки здесь нет.</p>
    </>
  )
}
