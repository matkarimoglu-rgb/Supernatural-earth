import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import Icon from './icons'
import { LAYERS, runSource, describe, Result, Sel, Bounds, FC } from './sources'

const MODULES: [string, string][] = [
  ['COMMAND CENTER', 'Центр управления'],
  ['LIVE MAP', 'Живая карта'],
  ['AIR TRAFFIC', 'Авиа-режим'],
  ['TRAVELER', 'Режим путешественника'],
  ['MARITIME', 'Морской транспорт'],
  ['LAND TRANSPORT', 'Наземный транспорт'],
  ['WEATHER', 'Погода'],
  ['SATELLITE', 'Спутник'],
  ['NATURAL EVENTS', 'Природные события'],
  ['WORLD EVENTS', 'События мира'],
  ['CITY INTELLIGENCE', 'Города'],
  ['TIME MACHINE', 'Машина времени'],
  ['INVESTIGATION', 'Расследования'],
  ['DOSSIER', 'Досье'],
  ['WATCHLIST', 'Списки наблюдения'],
  ['DATA VAULT', 'Хранилище данных'],
  ['REPORTS', 'Отчёты'],
  ['AI ASSISTANT', 'ИИ-помощник'],
  ['SYSTEM SETTINGS', 'Настройки'],
]
const MAP_MODULES = ['COMMAND CENTER', 'LIVE MAP', 'AIR TRAFFIC', 'TRAVELER', 'NATURAL EVENTS']

const AIRPORTS: [string, string][] = [
  ['UTTT', 'Ташкент'], ['UUEE', 'Шереметьево'], ['LTFM', 'Стамбул'],
  ['OMDB', 'Дубай'], ['EGLL', 'Лондон'], ['KJFK', 'Нью-Йорк'],
]

const WX: [number, string][] = [
  [0, 'Ясно'], [1, 'Преимущественно ясно'], [2, 'Переменная облачность'], [3, 'Пасмурно'],
  [45, 'Туман'], [48, 'Туман'], [51, 'Морось'], [53, 'Морось'], [55, 'Морось'],
  [61, 'Дождь'], [63, 'Дождь'], [65, 'Сильный дождь'], [71, 'Снег'], [73, 'Снег'], [75, 'Сильный снег'],
  [80, 'Ливни'], [81, 'Ливни'], [82, 'Сильные ливни'], [85, 'Снегопад'], [86, 'Снегопад'],
  [95, 'Гроза'], [96, 'Гроза с градом'], [99, 'Гроза с градом'],
]
const wxText = (c: number) => WX.find((w) => w[0] === c)?.[1] ?? 'Код ' + c
const hm = (sec: number) => new Date(sec * 1000).toISOString().slice(11, 16)

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180
  const dLat = (bLat - aLat) * r
  const dLng = (bLng - aLng) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

type Place = { name: string; lat: number; lng: number }

export default function App() {
  const [active, setActive] = useState('COMMAND CENTER')
  const [now, setNow] = useState(new Date())
  const [globe, setGlobe] = useState(true)
  const [vis, setVis] = useState<Record<string, boolean>>({ quakes: true, events: true, planes: false })
  const [data, setData] = useState<Record<string, FC>>({})
  const [results, setResults] = useState<Result[]>([])
  const [lastUpdate, setLastUpdate] = useState('нет данных')
  const [selected, setSelected] = useState<Sel | null>(null)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const [query, setQuery] = useState('')
  const [searchMsg, setSearchMsg] = useState('')
  const [target, setTarget] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [place, setPlace] = useState<Place | null>(null)
  const [wx, setWx] = useState<any>(null)
  const [wxMsg, setWxMsg] = useState('')
  const [infoOpen, setInfoOpen] = useState(true)
  const [airport, setAirport] = useState('UTTT')
  const [flDir, setFlDir] = useState<'arrival' | 'departure'>('arrival')
  const [flights, setFlights] = useState<any[]>([])
  const [flMsg, setFlMsg] = useState('')
  const bounds = useRef<Bounds | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (active !== 'TRAVELER' || !place) return
    let stop = false
    setWx(null)
    setWxMsg('Загрузка погоды...')
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=' + place.lat + '&longitude=' + place.lng +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m' +
      '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
      '&timezone=auto&forecast_days=3&wind_speed_unit=kmh'
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        return r.json()
      })
      .then((j) => {
        if (!stop) { setWx(j); setWxMsg('') }
      })
      .catch((e) => {
        if (!stop) setWxMsg('Open-Meteo: ошибка (' + e.message + ')')
      })
    return () => { stop = true }
  }, [active, place])

  function openModule(m: string) {
    setActive(m)
    setSelected(null)
    if (m === 'AIR TRAFFIC') setVis({ quakes: false, events: false, planes: true })
    if (m === 'TRAVELER' || m === 'NATURAL EVENTS') setVis({ quakes: true, events: true, planes: false })
  }

  async function updateData() {
    const ids = LAYERS.map((l) => l.id).filter((id) => vis[id])
    if (!ids.length) return
    setLoading(true)
    const out = await Promise.all(ids.map((id) => runSource(id, bounds.current)))
    setData((d) => {
      const n = { ...d }
      out.forEach((o) => { if (o.data) n[o.result.id] = o.data })
      return n
    })
    setResults(out.map((o) => o.result))
    if (out.some((o) => o.result.ok)) setLastUpdate(new Date().toISOString().slice(11, 19) + ' UTC')
    setLoading(false)
  }

  async function loadFlights(dir: 'arrival' | 'departure', code?: string) {
    const ap = (code ?? airport).trim().toUpperCase()
    if (!/^[A-Z]{4}$/.test(ap)) {
      setFlMsg('Введите 4-буквенный код ICAO, например UTTT')
      return
    }
    setAirport(ap)
    setFlDir(dir)
    setFlights([])
    setFlMsg('Загрузка...')
    const end = Math.floor(Date.now() / 1000)
    const begin = end - 23 * 3600
    try {
      const r = await fetch(
        'https://opensky-network.org/api/flights/' + dir + '?airport=' + ap + '&begin=' + begin + '&end=' + end
      )
      if (r.status === 404) {
        setFlMsg('Рейсов не найдено (или такого кода аэропорта нет). Свежие рейсы могут появляться с задержкой.')
        return
      }
      if (!r.ok) throw new Error('HTTP ' + r.status + (r.status === 429 ? ' (лимит запросов)' : ''))
      const j: any[] = await r.json()
      j.sort((a, b) => (dir === 'arrival' ? b.lastSeen - a.lastSeen : b.firstSeen - a.firstSeen))
      setFlights(j.slice(0, 40))
      setFlMsg('Найдено рейсов: ' + j.length + (j.length > 40 ? ' (показаны 40)' : ''))
    } catch (e: any) {
      setFlMsg('OpenSky: ошибка (' + (e.message === 'Failed to fetch' ? 'сеть, CORS или нужен вход' : e.message) + ')')
    }
  }

  async function search() {
    const q = query.trim()
    if (!q) return
    setSearchMsg('Поиск...')
    const m = q.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/)
    if (m) {
      setTarget({ lat: +m[1], lng: +m[2], zoom: 8, n: Date.now() })
      setPlace({ name: 'Координаты ' + m[1] + ', ' + m[2], lat: +m[1], lng: +m[2] })
      setSearchMsg('Координаты: ' + m[1] + ', ' + m[2])
      return
    }
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q))
      const res = await r.json()
      if (!res.length) return setSearchMsg('Ничего не найдено')
      const bb = res[0].boundingbox
      const z = bb ? Math.max(3, Math.min(12, 9 - Math.log2(Math.abs(+bb[1] - +bb[0]) + 0.01))) : 8
      setTarget({ lat: +res[0].lat, lng: +res[0].lon, zoom: z, n: Date.now() })
      setPlace({ name: res[0].display_name, lat: +res[0].lat, lng: +res[0].lon })
      setSearchMsg(res[0].display_name)
    } catch {
      setSearchMsg('Ошибка поиска')
    }
  }

  function centerPlace() {
    const b = bounds.current
    if (!b) return
    const lat = (b.lamin + b.lamax) / 2
    const lng = (b.lomin + b.lomax) / 2
    setPlace({ name: 'Центр карты ' + lat.toFixed(2) + ', ' + lng.toFixed(2), lat, lng })
  }

  const okCount = results.filter((r) => r.ok).length

  const planes = (data.planes?.features ?? []) as any[]
  const flying = planes.filter((f) => !f.properties.ground)
  const topPlanes = flying
    .filter((f) => f.properties.alt != null)
    .sort((a, b) => b.properties.alt - a.properties.alt)
    .slice(0, 8)
  const maxSpeed = flying.reduce((m, f) => Math.max(m, f.properties.speed ?? 0), 0)

  const near: { text: string; d: number }[] = []
  if (place) {
    for (const f of (data.quakes?.features ?? []) as any[]) {
      const c = f.geometry.coordinates
      const d = km(place.lat, place.lng, c[1], c[0])
      if (d <= 500) near.push({ d, text: 'M' + f.properties.mag + ' ' + f.properties.place })
    }
    for (const f of (data.events?.features ?? []) as any[]) {
      const c = f.geometry.coordinates
      const d = km(place.lat, place.lng, c[1], c[0])
      if (d <= 500) near.push({ d, text: f.properties.category + ': ' + f.properties.title })
    }
    near.sort((a, b) => a.d - b.d)
  }

  return (
    <>
      <div className="mapbg">
        <MapView
          globe={globe}
          data={data}
          vis={vis}
          target={target}
          onSelect={setSelected}
          onCursor={(lng, lat) => setCursor([lng, lat])}
          onBounds={(b) => (bounds.current = b)}
        />
      </div>

      <div className={'app' + (infoOpen ? '' : ' closed')}>
        <header className="glass top">
          <div className="logo">OBSIDIAN</div>
          <input
            className="search"
            placeholder="Страна, город или координаты (41.3, 69.2) и Enter"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && search()}
          />
          <div className="utc">UTC {now.toISOString().slice(11, 19)}</div>
          <div className="utc">Источников: {okCount}</div>
          <button className="btn" onClick={updateData} disabled={loading}>
            {loading ? 'UPDATING...' : 'UPDATE DATA'}
          </button>
        </header>

        <nav className="glass side">
          {MODULES.map(([id, ru]) => (
            <button
              key={id}
              title={ru}
              className={'nav' + (id === active ? ' on' : '')}
              onClick={() => openModule(id)}
            >
              <Icon name={id} />
              <span>{id}</span>
            </button>
          ))}
        </nav>

        <main className="stage">
          <div className="ctrl">
            <button className={'chip' + (globe ? ' on' : '')} onClick={() => setGlobe(true)}>3D</button>
            <button className={'chip' + (!globe ? ' on' : '')} onClick={() => setGlobe(false)}>2D</button>
            {LAYERS.map((l) => (
              <button
                key={l.id}
                className={'chip' + (vis[l.id] ? ' on' : '')}
                onClick={() => setVis({ ...vis, [l.id]: !vis[l.id] })}
              >
                {l.label}
              </button>
            ))}
          </div>
          {!infoOpen && (
            <button className="chip infotoggle" onClick={() => setInfoOpen(true)}>ИНФОРМАЦИЯ</button>
          )}
          {!MAP_MODULES.includes(active) && <div className="badge">{active}: модуль в разработке</div>}
          {searchMsg && <div className="searchmsg">{searchMsg}</div>}
          <div className="coords">{cursor ? `${cursor[1].toFixed(4)}, ${cursor[0].toFixed(4)}` : '—'}</div>
        </main>

        {infoOpen && (
          <aside className="glass info">
            <div className="infohead">
              <span>ПАНЕЛЬ</span>
              <button className="chip" onClick={() => setInfoOpen(false)}>Свернуть</button>
            </div>

            {active === 'AIR TRAFFIC' && (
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
                    {topPlanes.map((f, i) => (
                      <button
                        key={i}
                        className="item"
                        onClick={() => {
                          const c = f.geometry.coordinates
                          setSelected(describe('planes', f.properties, c))
                          setTarget({ lng: c[0], lat: c[1], zoom: 7, n: Date.now() })
                        }}
                      >
                        {f.properties.callsign || f.properties.icao}
                        <small>{Math.round(f.properties.alt)} м · {f.properties.speed ?? 'н/д'} км/ч · {f.properties.country}</small>
                      </button>
                    ))}
                  </>
                )}

                <h2>РЕЙСЫ ПО АЭРОПОРТУ</h2>
                <div className="chips">
                  {AIRPORTS.map(([code, name]) => (
                    <button
                      key={code}
                      className={'chip' + (airport === code ? ' on' : '')}
                      title={name}
                      onClick={() => setAirport(code)}
                    >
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
                  <button className={'chip' + (flDir === 'arrival' ? ' on' : '')} onClick={() => loadFlights('arrival')}>Прибытия</button>
                  <button className={'chip' + (flDir === 'departure' ? ' on' : '')} onClick={() => loadFlights('departure')}>Вылеты</button>
                </div>
                {flMsg && <p className={flMsg.includes('ошибка') ? 'err' : 'dim'}>{flMsg}</p>}
                {flights.map((f, i) => (
                  <div key={i} className="item">
                    {(f.callsign || '').trim() || f.icao24}
                    <small>
                      {f.estDepartureAirport || 'н/д'} → {f.estArrivalAirport || 'н/д'}
                    </small>
                    <small>
                      вылет {hm(f.firstSeen)} · прибытие {hm(f.lastSeen)} UTC
                    </small>
                  </div>
                ))}
                {flights.length > 0 && (
                  <p className="dim">Источник: OpenSky Network. Время по сигналам самолётов, не расписание авиакомпаний.</p>
                )}
              </>
            )}

            {active === 'TRAVELER' && (
              <>
                <h2>РЕЖИМ ПУТЕШЕСТВЕННИКА</h2>
                {!place ? (
                  <p className="dim">Введите город или страну в поиске сверху и нажмите Enter. Либо используйте центр карты.</p>
                ) : (
                  <p><b>{place.name}</b></p>
                )}
                <button className="item" onClick={centerPlace}>Взять центр карты<small>показать погоду для текущего вида</small></button>
                {wxMsg && <p className={wxMsg.includes('ошибка') ? 'err' : 'dim'}>{wxMsg}</p>}
                {wx && (
                  <>
                    <h2>ПОГОДА СЕЙЧАС</h2>
                    <div className="row"><span>Состояние</span><b>{wxText(wx.current.weather_code)}</b></div>
                    <div className="row"><span>Температура</span><b>{wx.current.temperature_2m}° (ощущ. {wx.current.apparent_temperature}°)</b></div>
                    <div className="row"><span>Ветер</span><b>{wx.current.wind_speed_10m} км/ч</b></div>
                    <div className="row"><span>Влажность</span><b>{wx.current.relative_humidity_2m}%</b></div>
                    <div className="row"><span>Осадки</span><b>{wx.current.precipitation} мм</b></div>
                    <div className="row"><span>Местное время</span><b>{String(wx.current.time).replace('T', ' ')}</b></div>
                    <h2>ПРОГНОЗ</h2>
                    {wx.daily.time.map((d: string, i: number) => (
                      <div key={d} className="row">
                        <span>{d}</span>
                        <b>{wx.daily.temperature_2m_min[i]}…{wx.daily.temperature_2m_max[i]}° · дождь {wx.daily.precipitation_probability_max[i] ?? 0}%</b>
                      </div>
                    ))}
                    <p className="dim">Источник: Open-Meteo</p>
                  </>
                )}
                {place && (
                  <>
                    <h2>РЯДОМ (500 КМ)</h2>
                    {(data.quakes || data.events) ? (
                      near.length ? near.slice(0, 6).map((n, i) => (
                        <div key={i} className="row"><span>{n.text}</span><b>{Math.round(n.d)} км</b></div>
                      )) : <p className="dim">Событий не найдено среди загруженных данных.</p>
                    ) : (
                      <p className="dim">Нажмите UPDATE DATA, чтобы загрузить землетрясения и природные события.</p>
                    )}
                  </>
                )}
              </>
            )}

            {active !== 'AIR TRAFFIC' && active !== 'TRAVELER' && (
              <>
                <h2>ИНФОРМАЦИЯ</h2>
                {!selected && (
                  <p className="dim">Объект не выбран. Включите слои, нажмите UPDATE DATA и выберите точку на карте.</p>
                )}
              </>
            )}

            {selected && (
              <>
                <h2>ОБЪЕКТ</h2>
                <p><b>{selected.title}</b></p>
                {selected.rows.map(([k, v]) => (
                  <p key={k} className="dim">{k}: {v}</p>
                ))}
                {selected.url && (
                  <p className="dim"><a href={selected.url} target="_blank" rel="noreferrer">Источник события</a></p>
                )}
              </>
            )}

            <h2>ИСТОЧНИКИ</h2>
            <p className="dim">Последнее обновление: {lastUpdate}</p>
            {results.map((r) => (
              <p key={r.id} className={r.ok ? 'dim' : 'err'}>
                {r.name}: {r.message} ({r.ms} мс)
              </p>
            ))}
            <h2>ХРАНИЛИЩЕ</h2>
            <p className="dim">Облако не подключено. После обновления страницы данные сбрасываются. Это следующий шаг.</p>
          </aside>
        )}
      </div>
    </>
  )
}
