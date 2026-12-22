import { useState, FormEvent } from 'react'
import { supa } from './supa'
import { tx } from './lang'
import { useLang } from './i18n'
import Logo from './Logo'

export default function Auth() {
  useLang()
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState(false)

  const fail = (text: string) => { setMsg(text); setErr(true) }
  const ok = (text: string) => { setMsg(text); setErr(false) }

  async function login(e: FormEvent) {
    e.preventDefault()
    if (!supa) return fail(tx('Не задан адрес или ключ Supabase в настройках Vercel.', 'Supabase URL or key is not set in Vercel.'))
    setBusy(true)
    setMsg('')
    const { error } = await supa.auth.signInWithPassword({ email: email.trim(), password: pass })
    setBusy(false)
    if (error) {
      fail(error.message.toLowerCase().includes('invalid')
        ? tx('Неверный логин или пароль.', 'Wrong login or password.')
        : error.message)
    }
  }

  async function forgot() {
    if (!supa) return fail(tx('Не задан адрес или ключ Supabase.', 'Supabase URL or key is not set.'))
    if (!email.trim()) return fail(tx('Введите почту, на которую создан аккаунт.', 'Enter the email the account was created with.'))
    setBusy(true)
    const { error } = await supa.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
    setBusy(false)
    if (error) fail(error.message)
    else ok(tx('Письмо для сброса пароля отправлено на почту.', 'Password reset email has been sent.'))
  }

  return (
    <div className="authWrap">
      <form className="glass authCard" onSubmit={login}>
        <div className="authLogoBox">
          <Logo size={180} withText />
        </div>
        <p className="dim">{tx('Вход по почте (логину) и паролю.', 'Sign in with your email (login) and password.')}</p>
        <input
          className="input"
          type="email"
          autoComplete="username"
          placeholder={tx('Почта (логин)', 'Email (login)')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className="input"
          type="password"
          autoComplete="current-password"
          placeholder={tx('Пароль', 'Password')}
          value={pass}
          onChange={(e) => setPass(e.target.value)}
        />
        <button className="glow" type="submit" disabled={busy}>
          {busy ? tx('ПОДОЖДИТЕ...', 'PLEASE WAIT...') : tx('ВОЙТИ', 'SIGN IN')}
        </button>
        <button className="chip" type="button" disabled={busy} onClick={forgot}>
          {tx('Забыли пароль?', 'Forgot password?')}
        </button>
        {msg && <p className={err ? 'err' : 'dim'}>{msg}</p>}
        <p className="dim">
          {tx('Регистрация по приглашению: учётную запись создаёт администратор.', 'Invite only: an administrator creates the account.')}
        </p>
      </form>
    </div>
  )
}
