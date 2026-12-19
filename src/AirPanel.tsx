import { useState } from 'react'
import { AIRPORTS, hm } from './lib'

type Props = { planes: any[]; onPick: (f: any) => void }

export default function AirPanel({ planes, onPick }: Props) {
  const [airport, setAirport] = useState('UTTT')
  const [dir, setDir] = useState<'arrival' | 'departure'>('arrival')
  const [flights, setFlights] = useState<any[]>([])
  const [msg, setMsg] = useState('')

  const flying = planes.filter((f) => !f.properties.ground)
  const top = flying
    .filter((f) => f.properties.alt != null)
    .sort((a, b) => b.properties.alt - a.properties.alt)
    .slice(0, 8)
  const maxSpeed = flying.reduce((m, f) => Math.max(m, f.properties.speed ?? 0), 0)

  async function load(d: 'arrival' | 'departure') {
    const ap = airport.trim().toUpperCase()
    if (!/^[A-Z]{4}$/.test(ap)) {
      setMsg('Введите 4-буквенный код ICAO, например UTTT')
      return
    }
    setAirport(ap)
    setDir(d)
    setFlights([])
    setMsg('Загрузка...')
    const end = Math.floor(Date.now() / 1000)
    const begin = end - 23 * 3600
    try {
      const r = await fetch(
        'https://opensky-network.org/api/flights/' + d + '?airport=' + ap + '&begin=' + begin + '&end=' + end
      )
      if (r.status === 404) {
        setMsg('Рейсов не найдено (или такого кода аэропорта нет). Свежие рейсы могут появляться с задержкой.')
        return
      }
      if (!r.ok) throw new Error('HTTP ' + r.status + (r.status === 429 ? ' (лимит запросов)' : ''))
      const j: any[] = await r.json()
      j.sort((a, b) => (d === 'arrival' ? b.lastSeen - a.lastSeen : b.firstSeen - a.firstSeen))
      setFlights(j.slice(0, 40))
      setMsg('Найдено рейсов: ' + j.length + (j.length > 40 ? ' (показаны 40)' : ''))
    } catch (e: any) {
      setMsg('OpenSky: ошибка (' + (e.message === 'Failed to fetch' ? 'сеть, CORS или нужен вход' : e.message) + ')')
    }
  }

  return (
    <>
      <h2>АВИА-РЕЖИМ</h2>
      {planes.length === 0 ? (
        <p className="dim">Приблизьте нужный регион и нажмите UPDATE DATA. Запрос идёт по текущему виду карты (1–4 кредита из 400 в день).</p>
      ) : (
        <>
          <div className="stat">
            <div><b>{planes.length}</b>всего бортов</div>
            <div><b>{flying.length}</b>в воздухе</div>
            <div><b>{planes.length - flying.length}</b>на земле</div>
            <div><b>{maxSpeed}</b>макс. км/ч</div>
          </div>
          <h2>САМЫЕ ВЫСОКИЕ</h2>
          {top.map((f, i) => (
            <button key={i} className="item" onClick={() => onPick(f)}>
              {f.properties.callsign || f.properties.icao}
              <small>{Math.round(f.properties.alt)} м · {f.properties.speed ?? 'н/д'} км/ч · {f.properties.country}</small>
            </button>
          ))}
        </>
      )}

      <h2>РЕЙСЫ ПО АЭРОПОРТУ</h2>
      <div className="chips">
        {AIRPORTS.map(([code, name]) => (
          <button key={code} className={'chip' + (airport === code ? ' on' : '')} title={name} onClick={() => setAirport(code)}>
            {code}
          </button>
        ))}
      </div>
      <input
        className="input"
        maxLength={4}
        value={airport}
        placeholder="Код ICAO, например UTTT"
        onChange={(e) => setAirport(e.target.value)}
      />
      <div className="chips">
        <button className={'chip' + (dir === 'arrival' ? ' on' : '')} onClick={() => load('arrival')}>Прибытия</button>
        <button className={'chip' + (dir === 'departure' ? ' on' : '')} onClick={() => load('departure')}>Вылеты</button>
      </div>
      {msg && <p className={msg.includes('ошибка') ? 'err' : 'dim'}>{msg}</p>}
      {flights.map((f, i) => (
        <div key={i} className="item">
          {(f.callsign || '').trim() || f.icao24}
          <small>{f.estDepartureAirport || 'н/д'} → {f.estArrivalAirport || 'н/д'}</small>
          <small>вылет {hm(f.firstSeen)} · прибытие {hm(f.lastSeen)} UTC</small>
        </div>
      ))}
      {flights.length > 0 && (
        <p className="dim">Источник: OpenSky Network. Время по сигналам самолётов, не расписание авиакомпаний.</p>
      )}
    </>
  )
}
