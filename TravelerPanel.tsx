import { useEffect, useState } from 'react'
import { km, wxText, Place } from './lib'

type Props = { place: Place | null; data: Record<string, any>; onCenter: () => void }

export default function TravelerPanel({ place, data, onCenter }: Props) {
  const [wx, setWx] = useState<any>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!place) return
    let stop = false
    setWx(null)
    setMsg('Загрузка погоды...')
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
        if (!stop) { setWx(j); setMsg('') }
      })
      .catch((e) => {
        if (!stop) setMsg('Open-Meteo: ошибка (' + e.message + ')')
      })
    return () => { stop = true }
  }, [place])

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
      <h2>РЕЖИМ ПУТЕШЕСТВЕННИКА</h2>
      {!place ? (
        <p className="dim">Введите город или страну в поиске сверху и нажмите Enter. Либо используйте центр карты.</p>
      ) : (
        <p><b>{place.name}</b></p>
      )}
      <button className="item" onClick={onCenter}>Взять центр карты<small>показать погоду для текущего вида</small></button>
      {msg && <p className={msg.includes('ошибка') ? 'err' : 'dim'}>{msg}</p>}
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
          {data.quakes || data.events ? (
            near.length ? near.slice(0, 6).map((n, i) => (
              <div key={i} className="row"><span>{n.text}</span><b>{Math.round(n.d)} км</b></div>
            )) : <p className="dim">Событий не найдено среди загруженных данных.</p>
          ) : (
            <p className="dim">Нажмите UPDATE DATA, чтобы загрузить землетрясения и природные события.</p>
          )}
        </>
      )}
    </>
  )
}
