import { setLang, useLang, getLang } from './i18n'
import { tx } from './lang'
import ThemeSwitch from './ThemeSwitch'
import SourceList from './SourceList'
import { Result } from './sources'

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
      <p className="dim">{tx('Язык меняет все разделы приложения целиком.', 'The language changes every section of the app.')}</p>

      <SourceList results={results} lastUpdate={lastUpdate} satMsg={satMsg} />

      <p className="dim">
        {tx('Вход по почте и паролю. Выход — кнопка внизу экрана.', 'Sign in with email and password. Sign out is at the bottom of the screen.')}
      </p>
    </>
  )
}
