export const MODULES: [string, string][] = [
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

export const MAP_MODULES = ['COMMAND CENTER', 'LIVE MAP', 'AIR TRAFFIC', 'TRAVELER', 'NATURAL EVENTS']

export const AIRPORTS: [string, string][] = [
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
export const wxText = (c: number) => WX.find((w) => w[0] === c)?.[1] ?? 'Код ' + c

export const hm = (sec: number) => new Date(sec * 1000).toISOString().slice(11, 16)

export function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180
  const dLat = (bLat - aLat) * r
  const dLng = (bLng - aLng) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

export type Place = { name: string; lat: number; lng: number }
