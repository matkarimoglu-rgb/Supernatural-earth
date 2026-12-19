import { useEffect, useState } from 'react'

const MODULES = [
  'COMMAND CENTER', 'LIVE MAP', 'AIR TRAFFIC', 'MARITIME',
  'LAND TRANSPORT', 'WEATHER', 'SATELLITE', 'NATURAL EVENTS',
  'WORLD EVENTS', 'CITY INTELLIGENCE', 'TIME MACHINE',
  'INVESTIGATION', 'DOSSIER', 'WATCHLIST', 'DATA VAULT',
  'REPORTS', 'AI ASSISTANT', 'SYSTEM SETTINGS',
]

export default function App() {
  const [active, setActive] = useState(MODULES[0])
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="app">
      <header className="glass top">
        <div className="logo">OBSIDIAN</div>
        <input className="search" placeholder="Поиск: страна, город, координаты" />
        <div className="utc">UTC {now.toISOString().slice(11, 19)}</div>
        <button className="btn">UPDATE DATA</button>
      </header>

      <nav className="glass side">
        {MODULES.map((m) => (
          <button
            key={m}
            className={'nav' + (m === active ? ' on' : '')}
            onClick={() => setActive(m)}
          >
            {m}
          </button>
        ))}
      </nav>

      <main className="glass map">
        <div className="grid" />
        <div className="center">
          <h1>{active}</h1>
          <p>Модуль подготовлен. Источники данных ещё не подключены.</p>
        </div>
      </main>

      <aside className="glass info">
        <h2>Информация</h2>
        <p>Объект не выбран.</p>
        <p className="dim">Последнее обновление: нет данных</p>
      </aside>
    </div>
  )
}
