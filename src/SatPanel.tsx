import { useEffect, useState } from 'react'
import { FC } from './sources'

export type Raster = { url: string; maxzoom: number } | null
type Props = { mode: string; onRaster: (r: Raster) => void; onQuakes: (f: FC) => void }

// fixed — дата для слоя, который не меняется по дням (без пропусков)
const LAYERS = [
  { id: 'BlueMarble_NextGeneration', name: 'Земля (без пропусков)', z: 8, ext: 'jpg', fixed: '2005-01-01' },
  { id: 'MODIS_Terra_CorrectedReflectance_TrueColor', name: 'Снимок за день (MODIS)', z: 9, ext: 'jpg' },
  { id: 'VIIRS_SNPP_DayNightBand_ENCC', name: 'Ночные огни (VIIRS)', z: 8, ext: 'png' },
  { id: 'MODIS_Terra_Thermal_Anomalies_All', name: 'Пожары и тепловые аномалии', z: 9, ext: 'png' },
]

const iso = (d: Date) => d.toISOString().slice(0, 10)
const shift = (s: string, n: number) => {
  const d = new Date(s + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}

export default function SatPanel({ mode, onRaster, onQuakes }: Props) {
  const today = iso(new Date())
  const [layer, setLayer] = useState(0)
  const [date, setDate] = useState(shift(today, -1))
  const [msg, setMsg] = useState('')
  const L = LAYERS[layer]
  const t = L.fixed ?? date

  useEffect(() => {
    onRaster({
      url:
        'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/' + L.id + '/default/' + t +
        '/GoogleMapsCompatible_Level' + L.z + '/{z}/{y}/{x}.' + L.ext,
      maxzoom: L.z,
    })
  }, [layer, date])

  useEffect(() => () => onRaster(null), [])

  useEffect(() => {
    if (mode !== 'TIME MACHINE') return
    let stop = false
    setMsg('Загрузка землетрясений за ' + date + '...')
    fetch(
      'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minmagnitude=4.5&starttime=' +
        date + '&endtime=' + shift(date, 1)
    )
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        return r.json()
      })
      .then((j) => {
        if (stop) return
        onQuakes(j)
        setMsg('USGS: землетрясений M4.5+ за этот день: ' + j.features.length)
      })
      .catch((e) => {
        if (!stop) setMsg('USGS: ошибка (' + e.message + ')')
      })
    return () => { stop = true }
  }, [date, mode])

  return (
    <>
      <h2>{mode === 'TIME MACHINE' ? 'МАШИНА ВРЕМЕНИ' : 'СПУТНИКОВЫЕ СНИМКИ'}</h2>
      <div className="chips">
        {LAYERS.map((l, i) => (
          <button key={l.id} className={'chip' + (i === layer ? ' on' : '')} onClick={() => setLayer(i)}>
            {l.name}
          </button>
        ))}
      </div>
      {!L.fixed && (
        <>
          <input
            className="input"
            type="date"
            max={today}
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
          <div className="chips">
            <button className="chip" onClick={() => setDate(shift(date, -1))}>День назад</button>
            <button className="chip" onClick={() => date < today && setDate(shift(date, 1))}>День вперёд</button>
            <button className="chip" onClick={() => setDate(shift(today, -1))}>Вчера</button>
          </div>
        </>
      )}
      {msg && <p className={msg.includes('ошибка') ? 'err' : 'dim'}>{msg}</p>}
      <p className="dim">
        «Земля (без пропусков)» — фоновый снимок Земли. Дневные снимки со спутника имеют чёрные полосы: это
        участки, которые спутник в этот день не снял. Выберите другой день или фон.
      </p>
    </>
  )
}
