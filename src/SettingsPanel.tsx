import { setLang, useLang, t } from './i18n'

export default function SettingsPanel() {
  const lang = useLang()
  return (
    <>
      <h2>{t('SETTINGS')}</h2>
      <h2>{t('SET_LANG')}</h2>
      <div className="chips">
        <button className={'chip' + (lang === 'ru' ? ' on' : '')} onClick={() => setLang('ru')}>Русский</button>
        <button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => setLang('en')}>English</button>
      </div>
      <p className="dim">{t('LANG_NOTE')}</p>
      <p className="dim">{t('LOGIN_NOTE')}</p>
    </>
  )
}
