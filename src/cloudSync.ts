import { supa } from './supa'

const DOSS_KEY = 'obsidian.dossiers.v1'
const EXTRA = ['obsidian.theme', 'obsidian.lang']

let pushEnabled = false
let lastSnap = ''

function isSettingKey(k: string) {
  return k.startsWith('obs.') || EXTRA.includes(k)
}

function localSettings(): Record<string, string> {
  const out: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && isSettingKey(k)) out[k] = localStorage.getItem(k) ?? ''
  }
  return out
}

function localDossiers(): any[] {
  try {
    const t = localStorage.getItem(DOSS_KEY)
    const v = t ? JSON.parse(t) : []
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

async function userId(): Promise<string | null> {
  if (!supa) return null
  const { data } = await supa.auth.getSession()
  return data.session?.user.id ?? null
}

// Досье объединяются по id: побеждает запись, обновлённая позже
function mergeDossiers(a: any[], b: any[]): any[] {
  const m = new Map<string, any>()
  for (const p of [...a, ...b]) {
    if (!p || !p.id) continue
    const cur = m.get(p.id)
    if (!cur || String(p.updated || '') > String(cur.updated || '')) m.set(p.id, p)
  }
  return Array.from(m.values())
}

function snapshot(people: any[], settings: Record<string, string>) {
  return JSON.stringify([people, settings])
}

async function upsertBoth(uid: string, people: any[], settings: Record<string, string>) {
  const now = new Date().toISOString()
  const [d, s] = await Promise.all([
    supa!.from('dossiers').upsert({ owner: uid, data: { people }, updated_at: now }, { onConflict: 'owner' }),
    supa!.from('user_settings').upsert({ owner: uid, data: settings, updated_at: now }, { onConflict: 'owner' }),
  ])
  if (d.error) throw new Error('досье: ' + d.error.message)
  if (s.error) throw new Error('настройки: ' + s.error.message)
}

// Первая синхронизация после входа: берём облако и объединяем с локальными данными
export async function initialSync(): Promise<void> {
  if (!supa) return
  const uid = await userId()
  if (!uid) return
  const [d, s] = await Promise.all([
    supa.from('dossiers').select('data').eq('owner', uid).maybeSingle(),
    supa.from('user_settings').select('data').eq('owner', uid).maybeSingle(),
  ])
  if (d.error) throw new Error('досье: ' + d.error.message)
  if (s.error) throw new Error('настройки: ' + s.error.message)

  const cloudPeople: any[] = Array.isArray(d.data?.data?.people) ? d.data!.data.people : []
  const people = mergeDossiers(localDossiers(), cloudPeople)
  localStorage.setItem(DOSS_KEY, JSON.stringify(people))

  const cloudSettings: Record<string, string> =
    s.data?.data && typeof s.data.data === 'object' ? (s.data.data as Record<string, string>) : {}
  const settings = Object.keys(cloudSettings).length ? cloudSettings : localSettings()
  for (const [k, v] of Object.entries(settings)) localStorage.setItem(k, String(v))

  await upsertBoth(uid, people, settings)
  lastSnap = snapshot(people, settings)
  pushEnabled = true
}

// Периодическая отправка: только если что-то изменилось
export async function pushIfChanged(): Promise<void> {
  if (!supa || !pushEnabled) return
  const uid = await userId()
  if (!uid) return
  const people = localDossiers()
  const settings = localSettings()
  const snap = snapshot(people, settings)
  if (snap === lastSnap) return
  await upsertBoth(uid, people, settings)
  lastSnap = snap
}

// Выход: сначала отправляем последние изменения, потом очищаем это устройство
export async function signOutClean(): Promise<string | null> {
  if (!supa) return null
  try {
    await pushIfChanged()
  } catch (e: any) {
    return 'Не удалось сохранить изменения в облако, выход отменён: ' + (e.message || e)
  }
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && (k === DOSS_KEY || isSettingKey(k))) keys.push(k)
  }
  keys.forEach((k) => localStorage.removeItem(k))
  pushEnabled = false
  lastSnap = ''
  await supa.auth.signOut()
  return null
}
