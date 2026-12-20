import { useEffect, useState } from 'react'
import { moonInfo } from './moon'

export default function MoonPanel() {
  const [m, setM] = useState(moonInfo())
  useEffect(() => { const t = setInterval(() => setM(moonInfo()), 60000); return () => clearInterval(t) }, [])
  return (
    <>
      <h2>ФАЗА ЛУНЫ</h2>
      <p><b>{m.name}</b></p>
      <div className="row"><span>Освещённость</span><b>{m.illum}%</b></div>
      <div className="row"><span>Возраст луны</span><b>{m.age} сут.</b></div>
      <div className="row"><span>До полнолуния</span><b>около {m.nextFull} сут.</b></div>
      <p className="dim">Расчёт по формуле, без сервера. Для точных данных используйте астрономические таблицы.</p>
    </>
  )
}
