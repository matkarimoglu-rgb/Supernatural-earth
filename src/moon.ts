const SYNODIC = 29.530588853
const REF = Date.UTC(2000, 0, 6, 18, 14) // новолуние 6 января 2000

export function moonInfo(d: Date = new Date()) {
  const age = (((d.getTime() - REF) / 86400000) % SYNODIC + SYNODIC) % SYNODIC
  const phase = age / SYNODIC
  const names = ['Новолуние', 'Растущий серп', 'Первая четверть', 'Растущая луна', 'Полнолуние', 'Убывающая луна', 'Последняя четверть', 'Убывающий серп']
  const idx = Math.round(phase * 8) % 8
  const illum = Math.round((1 - Math.cos(2 * Math.PI * phase)) / 2 * 100)
  const nextFull = age < SYNODIC / 2 ? SYNODIC / 2 - age : SYNODIC * 1.5 - age
  return { name: names[idx], illum, age: age.toFixed(1), nextFull: Math.round(nextFull) }
}
