import { useEffect, useState } from 'react'

export type Lang = 'ru' | 'en'
const KEY = 'obsidian.lang'
const EV = 'obs-lang'

// [русский, english]
export const DICT: Record<string, [string, string]> = {
  'COMMAND CENTER': ['КОМАНДНЫЙ ЦЕНТР', 'COMMAND CENTER'],
  'AIR TRAFFIC': ['САМОЛЁТЫ И РЕЙСЫ', 'AIR TRAFFIC'],
  'MARITIME': ['КОРАБЛИ', 'MARITIME'],
  'LAND TRANSPORT': ['ПОЕЗДА', 'LAND TRANSPORT'],
  'WEATHER': ['ПОГОДА', 'WEATHER'],
  'STREET CAMS': ['КАМЕРЫ С УЛИЦ', 'STREET CAMS'],
  'NATURAL EVENTS': ['ПРИРОДНЫЕ СОБЫТИЯ', 'NATURAL EVENTS'],
  'WORLD EVENTS': ['НОВОСТИ И ВИДЕО', 'WORLD EVENTS'],
  'TIME MACHINE': ['МАШИНА ВРЕМЕНИ', 'TIME MACHINE'],
  'DOSSIER': ['ДОСЬЕ', 'DOSSIER'],
  'DATA VAULT': ['ХРАНИЛИЩЕ', 'DATA VAULT'],
  'SETTINGS': ['НАСТРОЙКИ', 'SETTINGS'],
  COLLAPSE: ['СВЕРНУТЬ', 'COLLAPSE'],
  EXPAND: ['РАЗВЕРНУТЬ', 'EXPAND'],
  SEARCH: ['Город, страна или координаты (41.3, 69.2) и Enter', 'City, country or coordinates (41.3, 69.2) and Enter'],
  TZ: ['Часовой пояс', 'Time zone'],
  SCALE: ['Масштаб', 'Scale'],
  HEIGHT: ['Высота экрана', 'Screen height'],
  PLACE: ['Место', 'Place'],
  COORDS: ['Координаты', 'Coordinates'],
  SOURCES: ['Источников', 'Sources'],
  UPDATE: ['UPDATE DATA', 'UPDATE DATA'],
  UPDATING: ['UPDATING...', 'UPDATING...'],
  INFO: ['ИНФОРМАЦИЯ', 'INFO'],
  PANEL: ['ПАНЕЛЬ', 'PANEL'],
  HIDE: ['Свернуть', 'Hide'],
  EQ: ['Землетрясения', 'Earthquakes'],
  PLANES: ['Самолёты', 'Planes'],
  SHIPS: ['Суда (FI)', 'Ships (FI)'],
  TRAINS: ['Поезда (FI)', 'Trains (FI)'],
  SATS: ['Спутники', 'Satellites'],
  EVERY: ['каждые', 'every'],
  SEC: ['с', 's'],
  LAYERS: ['СЛОИ', 'LAYERS'],
  ALL: ['Все', 'All'],
  TSUNAMI: ['Цунами', 'Tsunami'],
  FIRES: ['Лесные пожары', 'Wildfires'],
  VOLC: ['Вулканы', 'Volcanoes'],
  FLOODS: ['Наводнения', 'Floods'],
  STORMS: ['Штормы', 'Storms'],
  ICE: ['Лёд и снег', 'Ice and snow'],
  DUST: ['Пыль и дымка', 'Dust and haze'],
  LAND: ['Оползни', 'Landslides'],
  DROUGHT: ['Засуха', 'Drought'],
  TEMP: ['Температурные аномалии', 'Temperature extremes'],
  SOON_BADGE: ['в разработке', 'in development'],
  OBJECT: ['ОБЪЕКТ', 'OBJECT'],
  SOURCES_H: ['ИСТОЧНИКИ', 'SOURCES'],
  LAST_UPDATE: ['Последнее обновление', 'Last update'],
  OPEN: ['Открыть', 'Open'],
  LIVE_NOTE: [
    'LIVE: данные обновляются по таймеру, между обновлениями движение считается по скорости и курсу',
    'LIVE: data refreshes on a timer, movement between refreshes is estimated from speed and heading',
  ],
  SET_LANG: ['ЯЗЫК ИНТЕРФЕЙСА', 'INTERFACE LANGUAGE'],
  LANG_NOTE: [
    'Сейчас на выбранном языке: меню, верхняя панель, слои, подписи на карте и этот раздел. Тексты внутри остальных панелей будут переведены по разделам.',
    'Now in the chosen language: menu, top bar, layers, map labels and this section. Text inside the other panels will be translated section by section.',
  ],
  LOGIN_NOTE: [
    'Вход по логину и паролю добавим отдельным шагом вместе с облачным хранением.',
    'Login with username and password will be added as a separate step together with cloud storage.',
  ],
}

export function getLang(): Lang {
  const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
  return v === 'en' ? 'en' : 'ru'
}

let current: Lang = getLang()

export function setLang(l: Lang) {
  current = l
  localStorage.setItem(KEY, l)
  window.dispatchEvent(new CustomEvent(EV, { detail: l }))
}

export function t(key: string): string {
  const p = DICT[key]
  if (!p) return key
  return current === 'en' ? p[1] : p[0]
}

export function useLang(): Lang {
  const [l, setL] = useState<Lang>(current)
  useEffect(() => {
    const h = (e: any) => setL(e.detail)
    window.addEventListener(EV, h)
    return () => window.removeEventListener(EV, h)
  }, [])
  return l
}
