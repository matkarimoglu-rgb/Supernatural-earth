import { useEffect, useState } from 'react'
import { setLang, useLang, getLang } from './i18n'
import { tx } from './lang'
import ThemeSwitch from './ThemeSwitch'
import SourceList from './SourceList'
import { Result } from './sources'
import { supa } from './supa'
import { signOutClean } from './cloudSync'

const TZS = [
  'UTC', 'Asia/Tashkent', 'Europe/Moscow', 'Europe/London', 'Europe/Berlin', 'Europe/Istanbul',
  'Asia/Dubai', 'Asia/Almaty', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo',
  'Australia/Sydney', 'America/New_York', 'America/Chicago', 'America/Los_Angeles',
]

type Props = {
  tz: string
  setTz: (s: string) => void
  results: Result[]
  lastUpdate: string
  satMsg: string
}

export default function SettingsPanel({ tz, setTz, results, lastUpdate, satMsg }: Props) {
  useLang()
  const lang = getLang()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!supa) return
    supa.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''))
  }, [])

  async function logout() {
    setBusy(true)
    setErr('')
    const e = await signOutClean()
    setBusy(false)
    if (e) setErr(e)
  }

  return (
    <>
      <h2>{tx('НАСТРОЙКИ', 'SETTINGS')}</h2>

      <h2>{tx('ВНЕШНИЙ ВИД', 'APPEARANCE')}</h2>
      <div className="setRow">
        <span>{tx('Дизайн', 'Design')}</span>
        <ThemeSwitch />
      </div>

      <h2>{tx('РЕГИОН', 'REGION')}</h2>
      <div className="setRow">
        <span>{tx('Часовой пояс', 'Time zone')}</span>
        <select className="search tz" aria-label={tx('Часовой пояс', 'Time zone')} value={tz} onChange={(e) => setTz(e.target.value)}>
          {TZS.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
      </div>

      <h2>{tx('ЯЗЫК ИНТЕРФЕЙСА', 'INTERFACE LANGUAGE')}</h2>
      <div className="chips">
        <button className={'chip' + (lang === 'ru' ? ' on' : '')} onClick={() => setLang('ru')}>Русский</button>
        <button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => setLang('en')}>English</button>
      </div>

      <SourceList results={results} lastUpdate={lastUpdate} satMsg={satMsg} />

      <h2>{tx('АККАУНТ', 'ACCOUNT')}</h2>
      <div className="setRow">
        <span className="dim">{email || tx('не выполнен вход', 'not signed in')}</span>
        <button className="chip" disabled={busy || !supa} onClick={logout}>
          {busy ? tx('СОХРАНЕНИЕ...', 'SAVING...') : tx('Выйти', 'Sign out')}
        </button>
      </div>
      {err && <p className="err">{err}</p>}
      <p className="dim">
        {tx('Перед выходом изменения сохраняются в облако, данные с этого устройства удаляются.', 'Changes are saved to the cloud before sign-out, and local data is removed from this device.')}
      </p>
    </>
  )
}
