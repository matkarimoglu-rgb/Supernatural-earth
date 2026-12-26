import { useEffect, useState, ReactNode } from 'react'
import { supa } from './supa'
import Auth from './Auth'
import { tx } from './lang'
import { useLang } from './i18n'
import { initialSync, pushIfChanged } from './cloudSync'

// Пока нет входа и не подтянуты данные из облака, приложение не монтируется.
// Кнопка «Выйти» теперь в настройках, здесь её нет.
export default function AuthGate({ children }: { children: ReactNode }) {
  useLang()
  const [ready, setReady] = useState(false)
  const [signed, setSigned] = useState(false)
  const [synced, setSynced] = useState(false)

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
    initialSync()
      .catch((e) => console.warn('Облако недоступно, работаем локально:', e))
      .finally(() => { if (!stop) setSynced(true) })
    const t = setInterval(() => {
      pushIfChanged().catch((e) => console.warn('Ошибка сохранения в облако:', e))
    }, 15000)
    return () => { stop = true; clearInterval(t) }
  }, [signed])

  if (!ready) return <div className="authWait">{tx('Загрузка...', 'Loading...')}</div>
  if (!supa || !signed) return <Auth />
  if (!synced) return <div className="authWait">{tx('Синхронизация с облаком...', 'Syncing with cloud...')}</div>

  return <>{children}</>
}
