import { useEffect, useState } from 'react'
import { Place } from './lib'

export default function CityPanel({ place }: { place: Place | null }) {
  const [info, setInfo] = useState<any>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!place) return
    const title = place.name.split(',')[0].trim()
    let stop = false
    setInfo(null)
    setMsg('Загрузка...')
    const get = async (lang: string) => {
      const r = await fetch(
        'https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title)
      )
      if (!r.ok) throw new Error('HTTP ' + r.status)
      return r.json()
    }
    get('ru')
      .catch(() => get('en'))
      .then((j) => {
        if (stop) return
        setInfo(j)
        setMsg('')
      })
      .catch(() => {
        if (!stop) setMsg('Статья не найдена для «' + title + '». Найдите город по названию в поиске сверху.')
      })
    return () => { stop = true }
  }, [place])

  return (
    <>
      <h2>ГОРОД</h2>
      {!place && <p className="dim">Введите город в поиске сверху и нажмите Enter.</p>}
      {place && (
        <>
          <p className="dim">Координаты: {place.lat.toFixed(3)}, {place.lng.toFixed(3)}</p>
          {msg && <p className="dim">{msg}</p>}
          {info && (
            <>
              <p><b>{info.title}</b></p>
              {info.description && <p className="dim">{info.description}</p>}
              <p>{String(info.extract || '').slice(0, 600)}{String(info.extract || '').length > 600 ? '…' : ''}</p>
              {info.content_urls?.desktop?.page && (
                <p className="dim"><a href={info.content_urls.desktop.page} target="_blank" rel="noreferrer">Статья целиком</a></p>
              )}
              <p className="dim">Источник: Википедия (CC BY-SA).</p>
            </>
          )}
        </>
      )}
    </>
  )
}
