import { useEffect, useState, ReactNode } from 'react'
import { supa } from './supa'
import Auth from './Auth'
import { tx } from './lang'
import { useLang } from './i18n'
import { initialSync, pushIfChanged, signOutClean } from './cloudSync'

// Пока нет входа и не подтянуты данные из облака, приложение не монтируется
export default function AuthGate({ children }: { children: ReactNode }) {
  useLang()
  const [ready, setReady] = useState(false)
  const [signed, setSigned] = useState(false)
  const [synced, setSynced] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supa) { setReady(true); return }
    supa.auth.getSession().then(({ data }) => {
      setSigned(!!data.session)
      setReady(true)
    })
    const { data } = supa.auth.onAuthStateChange((_e, session) => setSigned(!!session))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!signed) { setSynced(false); return }
    let stop = false
    setSynced(false)
    setNote(tx('Синхронизация с облаком...', 'Syncing with cloud...'))
    initialSync()
      .then(() => {
        if (stop) return
        setSynced(true)
        setNote(tx('Облако: синхронизировано', 'Cloud: synced'))
      })
      .catch((e) => {
        if (stop) return
        setSynced(true)
        setNote(tx('Облако недоступно, работаем локально: ', 'Cloud unavailable, working locally: ') + (e.message || e))
      })
    const t = setInterval(() => {
      pushIfChanged().catch((e) => {
        if (!stop) setNote(tx('Ошибка сохранения: ', 'Save error: ') + (e.message || e))
      })
    }, 15000)
    return () => { stop = true; clearInterval(t) }
  }, [signed])

  async function logout() {
    setBusy(true)
    const err = await signOutClean()
    setBusy(false)
    if (err) setNote(err)
  }

  if (!ready) return <div className="authWait">{tx('Загрузка...', 'Loading...')}</div>
  if (!supa || !signed) return <Auth />
  if (!synced) return <div className="authWait">{tx('Синхронизация с облаком...', 'Syncing with cloud...')}</div>

  return (
    <>
      {children}
      <div className="syncBar">
        <span>{note}</span>
        <button className="authOut" disabled={busy} onClick={logout}>
          {tx('Выйти', 'Sign out')}
        </button>
      </div>
    </>
  )
}
