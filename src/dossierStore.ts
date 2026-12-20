export type Sec = { text: string; src: string }
export type Ev = { id: string; date: string; text: string; src: string }
export type Person = {
  id: string; created: string; updated: string
  surname: string; name: string; aliases: string; birth: string; city: string
  rel: string; cred: string
  photo: string; pw: number; ph: number
  sec: Record<string, Sec>
  ev: Ev[]
}

export const D_ID = 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9 9a2 2 0 1 0 0 4a2 2 0 1 0 0-4M14 10h4M14 14h4M6 17h6'
export const D_CHRONO = 'M6 4a2 2 0 1 0 0 4a2 2 0 1 0 0-4M6 16a2 2 0 1 0 0 4a2 2 0 1 0 0-4M6 8v8M12 6h8M12 18h8'

export const SECTIONS: { key: string; title: string; hint: string; d: string }[] = [
  { key: 'contacts', title: 'Контакты', hint: 'Телефоны, почта, соцсети, адреса: только то, что вам известно.', d: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z' },
  { key: 'bio', title: 'Биография и происхождение', hint: 'Место и дата рождения, детство, переезды.', d: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 7h7' },
  { key: 'family', title: 'Семья и близкое окружение', hint: 'Родные, супруг(а), дети, близкие друзья.', d: 'M9 5a3 3 0 1 0 0 6a3 3 0 1 0 0-6M17 6.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M3 20a6 6 0 0 1 12 0M15 20a5 5 0 0 1 6 0' },
  { key: 'edu', title: 'Образование и подготовка', hint: 'Учебные заведения, годы, дипломы, курсы.', d: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5' },
  { key: 'work', title: 'Работа и карьера', hint: 'Места работы, должности, даты.', d: 'M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 7V5h6v2M3 13h18' },
  { key: 'now', title: 'Текущее положение', hint: 'Где живёт и чем занят сейчас (только из ваших слов и документов).', d: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 8a2 2 0 1 0 0 4a2 2 0 1 0 0-4' },
  { key: 'money', title: 'Финансы и активы', hint: 'Только подтверждённые или названные вами сведения.', d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M14.5 9a3 3 0 0 0-5 1.5c0 3 5 1.5 5 4.5a3 3 0 0 1-5 1M12 6v2M12 16v2' },
  { key: 'circle', title: 'Социальный круг и связи', hint: 'Знакомые, коллеги, связи с другими досье.', d: 'M12 3a2 2 0 1 0 0 4a2 2 0 1 0 0-4M5 17a2 2 0 1 0 0 4a2 2 0 1 0 0-4M19 17a2 2 0 1 0 0 4a2 2 0 1 0 0-4M12 7v5M12 12l-6 5M12 12l6 5' },
  { key: 'hobby', title: 'Интересы, ценности, привычки', hint: 'Только повторяющиеся наблюдения. Ценности из религии или должности не выводите.', d: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z' },
  { key: 'rep', title: 'Репутация и публичный след', hint: 'Публичные сведения и ссылки.', d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18' },
  { key: 'legal', title: 'Правовой статус', hint: 'Только документы. Обвинение, подозрение и приговор записывайте отдельно, о вине не судите.', d: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z' },
  { key: 'episodes', title: 'Эпизоды и инциденты', hint: 'Что, когда, где, откуда известно. Выводов о характере по одному эпизоду не делайте.', d: 'M12 3 2 20h20zM12 10v5M12 18h.01' },
  { key: 'talks', title: 'Важные разговоры и встречи', hint: 'Дата, участники, что сказано.', d: 'M4 5h16v11H9l-5 4z' },
  { key: 'contra', title: 'Противоречия', hint: 'Покажите оба значения и пометьте «Требует уточнения». Сами не разрешайте.', d: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7' },
  { key: 'hypo', title: 'Гипотезы', hint: 'Формулировка, основание, что подтвердит, что опровергнет, статус.', d: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01' },
  { key: 'gaps', title: 'Пробелы и вопросы', hint: 'До 5 вопросов, что нужно выяснить, по важности.', d: 'M11 5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M20 20l-4.2-4.2' },
  { key: 'sens', title: 'Чувствительные сведения', hint: 'Здоровье, ориентация, религия, политические взгляды: только если вы сами это знаете и назвали. Диагнозы не ставьте.', d: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3' },
]

const KEY = 'obsidian.dossiers.v1'
const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

function fix(p: any): Person {
  const now = new Date().toISOString()
  return {
    id: p.id || uid(), created: p.created || now, updated: p.updated || now,
    surname: p.surname || '', name: p.name || '', aliases: p.aliases || '',
    birth: p.birth || '', city: p.city || '', rel: p.rel || '', cred: p.cred || '',
    photo: p.photo || '', pw: p.pw || 0, ph: p.ph || 0,
    sec: p.sec || {}, ev: Array.isArray(p.ev) ? p.ev : [],
  }
}

export const newPerson = (): Person => fix({})
export const fullName = (p: Person) => (p.surname + ' ' + p.name).trim() || 'Без имени'

export function loadPeople(): Person[] {
  try {
    const t = localStorage.getItem(KEY)
    return t ? JSON.parse(t).map(fix) : []
  } catch {
    return []
  }
}

export function savePeople(ps: Person[]): string | null {
  try {
    localStorage.setItem(KEY, JSON.stringify(ps))
    return null
  } catch {
    return 'Не удалось сохранить: память браузера заполнена. Скачайте резервную копию и уберите лишние фото.'
  }
}

export function completeness(p: Person) {
  const f = [p.surname, p.name, p.aliases, p.birth, p.city].filter((x) => x.trim()).length
  const s = SECTIONS.filter((x) => p.sec[x.key]?.text.trim()).length
  const e = p.ev.length ? 1 : 0
  const ratio = (f + s + e) / (5 + SECTIONS.length + 1)
  return { ratio, label: ratio < 0.3 ? 'низкая' : ratio < 0.65 ? 'средняя' : 'высокая' }
}

export function search(ps: Person[], q: string) {
  const k = q.trim().toLowerCase()
  if (!k) return ps
  return ps.filter((p) =>
    [p.surname, p.name, p.aliases, p.birth, p.city,
      ...Object.values(p.sec).flatMap((s) => [s.text, s.src]),
      ...p.ev.map((e) => e.date + ' ' + e.text + ' ' + e.src)]
      .join(' ').toLowerCase().includes(k)
  )
}

export function resizePhoto(file: File, max = 640): Promise<{ url: string; w: number; h: number }> {
  return new Promise((res, rej) => {
    const img = new Image()
    const u = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const w = Math.round(img.width * k)
      const h = Math.round(img.height * k)
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      cv.getContext('2d')!.drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(u)
      res({ url: cv.toDataURL('image/jpeg', 0.8), w, h })
    }
    img.onerror = () => rej(new Error('не удалось открыть изображение'))
    img.src = u
  })
}

export const backupJson = (ps: Person[]) => JSON.stringify({ v: 1, people: ps })

export function restoreJson(text: string, cur: Person[]): Person[] {
  const j = JSON.parse(text)
  const map = new Map(cur.map((p) => [p.id, p]))
  for (const raw of j.people || []) {
    const p = fix(raw)
    const o = map.get(p.id)
    if (!o || o.updated < p.updated) map.set(p.id, p)
  }
  return Array.from(map.values())
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
