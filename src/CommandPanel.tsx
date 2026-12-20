import { useEffect, useState } from 'react'
import { Place, wxText } from './lib'
import { LAYERS } from './sources'

type Props = { place: Place | null; data: Record<string, any> }

export default function CommandPanel({ place, data }: Props) {
  const [wx, setWx] = useState<any>(null)
  const [news, setNews] = useState<any[]>([])
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!place) return
    let stop = false
    setWx(null)
    setNews([])
    setMsg('Загрузка...')
    const q = place.short || place.name.split(',')[0]
    const w = fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=' + place.lat + '&longitude=' + place.lng +
        '&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto'
    ).then((r) => r.json())
    const n = fetch('/api/news?src=google&lang=ru&q=' + encodeURIComponent(q)).then((r) => r.json())
    Promise.allSettled([w, n]).then(([a, b]) => {
      if (stop) return
      if (a.status === 'fulfilled' && a.value.current) setWx(a.value)
      if (b.status === 'fulfilled' && b.value.items) setNews(b.value.items.slice(0, 5))
      setMsg(a.status === 'rejected' && b.status === 'rejected' ? 'ошибка загрузки' : '')
    })
    return () => { stop = true }
  }, [place?.lat, place?.lng, place?.short])

  return (
    <>
      <h2>КОМАНДНЫЙ ЦЕНТР</h2>
      <p className="dim">Включены все слои. Нажмите UPDATE DATA или LIVE, затем выберите точку на карте.</p>
      <h2>ДАННЫЕ НА КАРТЕ</h2>
      {LAYERS.map((l) => (
        <div key={l.id} className="row">
          <span>{l.label}</span>
          <b>{data[l.id] ? data[l.id].features.length : 'нет'}</b>
        </div>
      ))}
      <h2>ВЫБРАННАЯ ТОЧКА</h2>
      {!place ? (
        <p className="dim">Нажмите на карту или найдите город в поиске.</p>
      ) : (
        <>
          <p><b>{place.short || place.name.split(',')[0]}</b></p>
          <p className="dim">{place.lat.toFixed(3)}, {place.lng.toFixed(3)}</p>
          {msg && <p className={msg.includes('ошибка') ? 'err' : 'dim'}>{msg}</p>}
          {wx && (
            <div className="row">
              <span>{wxText(wx.current.weather_code)}</span>
              <b>{wx.current.temperature_2m}° · {wx.current.wind_speed_10m} км/ч</b>
            </div>
          )}
          {news.map((a, i) => (
            <a key={i} className="item" href={a.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
              {a.title}
              <small>{a.source}</small>
            </a>
          ))}
        </>
      )}
    </>
  )
}
