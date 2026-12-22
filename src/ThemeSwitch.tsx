import { useEffect, useState } from 'react'

const THEMES: [string, string][] = [
  ['glass', 'Стекло RAL 9023'],
  ['graphite', 'Графит'],
  ['hud', 'HUD синий'],
  ['atlas', 'Атлас (чёрный)'],
  ['spy', 'Шпионская'],
  ['batcave', 'Бэтпещера'],
  ['shield', 'S.H.I.E.L.D.'],
]

export default function ThemeSwitch() {
  const [t, setT] = useState(() => localStorage.getItem('obsidian.theme') || 'glass')
  useEffect(() => {
    document.body.className = 'theme-' + t
    localStorage.setItem('obsidian.theme', t)
    window.dispatchEvent(new CustomEvent('obs-theme', { detail: t }))
  }, [t])
  return (
    <select className="search tz" aria-label="Дизайн" value={t} onChange={(e) => setT(e.target.value)}>
      {THEMES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  )
}
