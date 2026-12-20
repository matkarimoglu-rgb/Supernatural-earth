import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Person, SECTIONS, D_ID, D_CHRONO, fullName, loadPeople, savePeople, newPerson,
  completeness, search, resizePhoto, backupJson, restoreJson, download,
} from './dossierStore'
import { exportDocx } from './dossierDocx'

const Ic = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
)

export default function DossierPage() {
  const [people, setPeople] = useState<Person[]>(loadPeople)
  const [cur, setCur] = useState<string | null>(() => loadPeople()[0]?.id ?? null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [evd, setEvd] = useState('')
  const [evt, setEvt] = useState('')
  const [evs, setEvs] = useState('')
  const photoRef = useRef<HTMLInputElement>(null)
  const restoreRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      const e = savePeople(people)
      if (e) setMsg(e)
    }, 400)
    return () => clearTimeout(t)
  }, [people])

  const p = people.find((x) => x.id === cur) || null
  const list = useMemo(() => search(people, q), [people, q])

  const update = (fn: (x: Person) => Person) =>
    setPeople((ps) => ps.map((x) => (x.id === cur ? { ...fn(x), updated: new Date().toISOString() } : x)))
  const setF = (k: keyof Person, v: string) => update((x) => ({ ...x, [k]: v }))
  const setS = (key: string, f: 'text' | 'src', v: string) =>
    update((x) => ({ ...x, sec: { ...x.sec, [key]: { ...(x.sec[key] || { text: '', src: '' }), [f]: v } } }))

  function add() {
    const n = newPerson()
    setPeople((ps) => [n, ...ps])
    setCur(n.id)
    setOpen(null)
    setMsg('')
  }

  function remove() {
    if (!p || !window.confirm('Удалить досье «' + fullName(p) + '»? Это нельзя отменить.')) return
    const rest = people.filter((x) => x.id !== p.id)
    setPeople(rest)
    setCur(rest[0]?.id ?? null)
  }

  async function onPhoto(f?: File | null) {
    if (!f) return
    try {
      const r = await resizePhoto(f)
      update((x) => ({ ...x, photo: r.url, pw: r.w, ph: r.h }))
    } catch (e: any) {
      setMsg('Фото: ошибка (' + e.message + ')')
    }
  }

  function addEv() {
    if (!evt.trim()) return
    update((x) => ({ ...x, ev: [...x.ev, { id: 'e' + Date.now(), date: evd, text: evt.trim(), src: evs.trim() }] }))
    setEvd('')
    setEvt('')
    setEvs('')
  }

  async function toDocx(all: boolean) {
    const items = all ? people : p ? [p] : []
    if (!items.length) return setMsg('Нет досье для выгрузки')
    try {
      await exportDocx(items, all ? 'OBSIDIAN-досье.docx' : 'Досье-' + fullName(p!).replace(/\s+/g, '_') + '.docx')
      setMsg('DOCX создан и скачан')
    } catch (e: any) {
      setMsg('DOCX: ошибка (' + e.message + ')')
    }
  }

  async function onRestore(f?: File | null) {
    if (!f) return
    try {
      const merged = restoreJson(await f.text(), people)
      setPeople(merged)
      setCur(merged[0]?.id ?? null)
      setMsg('Резервная копия загружена: досье ' + merged.length)
    } catch {
      setMsg('Не удалось прочитать файл копии')
    }
  }

  const comp = p ? completeness(p) : null

  return (
    <section className="glass dossier dos">
      <div className="dos-l">
        <h2>ЛЮДИ</h2>
        <input className="f-in" placeholder="Поиск: имя, город, текст" aria-label="Поиск людей" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="chip on" onClick={add}>Новое досье</button>
        {list.map((x) => (
          <button key={x.id} className={'pc' + (x.id === cur ? ' on' : '')} onClick={() => { setCur(x.id); setOpen(null) }}>
            <b>{fullName(x)}</b>
            <small>{x.city || '00000'} · полнота: {completeness(x).label}</small>
          </button>
        ))}
        {!list.length && <p className="dim">{people.length ? 'Ничего не найдено.' : 'Досье пока нет. Нажмите «Новое досье».'}</p>}
      </div>

      <div className="dos-c">
        {!p ? (
          <p className="dim">Выберите досье слева или создайте новое.</p>
        ) : (
          <>
            <h2>ДОСЬЕ: {fullName(p).toUpperCase()}</h2>
            <div className="acc on">
              <div className="acc-h static"><Ic d={D_ID} /><span className="acc-t">Идентификация</span></div>
              <div className="acc-b">
                <div className="fgrid">
                  <label className="f-lb">Фамилия<input className="f-in" placeholder="00000" value={p.surname} onChange={(e) => setF('surname', e.target.value)} /></label>
                  <label className="f-lb">Имя<input className="f-in" placeholder="00000" value={p.name} onChange={(e) => setF('name', e.target.value)} /></label>
                  <label className="f-lb">Другие написания<input className="f-in" placeholder="00000" value={p.aliases} onChange={(e) => setF('aliases', e.target.value)} /></label>
                  <label className="f-lb">Дата рождения<input className="f-in" placeholder="ГГГГ-ММ-ДД или 00000" value={p.birth} onChange={(e) => setF('birth', e.target.value)} /></label>
                  <label className="f-lb">Город<input className="f-in" placeholder="00000" value={p.city} onChange={(e) => setF('city', e.target.value)} /></label>
                  <div className="fgrid">
                    <label className="f-lb">Надёжность
                      <select className="f-in" value={p.rel} onChange={(e) => setF('rel', e.target.value)}>
                        <option value="">00000</option>
                        {['A', 'B', 'C', 'D', 'E'].map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </label>
                    <label className="f-lb">Достоверность
                      <select className="f-in" value={p.cred} onChange={(e) => setF('cred', e.target.value)}>
                        <option value="">00000</option>
                        {['1', '2', '3', '4', '5'].map((x) => <option key={x}>{x}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
                <p className="dim">Совпали имя и фамилия у двух людей? Добавьте дату рождения или город, чтобы различать досье.</p>
              </div>
            </div>

            {SECTIONS.map((s) => {
              const v = p.sec[s.key] || { text: '', src: '' }
              const on = open === s.key
              return (
                <div key={s.key} className={'acc' + (on ? ' on' : '')}>
                  <button className="acc-h" aria-expanded={on} onClick={() => setOpen(on ? null : s.key)}>
                    <Ic d={s.d} />
                    <span className="acc-t">{s.title}</span>
                    <span className="acc-p">{v.text.trim() ? v.text.trim().slice(0, 36) : '00000'}</span>
                  </button>
                  {on && (
                    <div className="acc-b">
                      <p className="dim">{s.hint}</p>
                      <textarea className="f-in" rows={5} placeholder="00000" value={v.text} onChange={(e) => setS(s.key, 'text', e.target.value)} />
                      <input className="f-in" placeholder="Источник и дата (документ, слова пользователя, ссылка)" value={v.src} onChange={(e) => setS(s.key, 'src', e.target.value)} />
                    </div>
                  )}
                </div>
              )
            })}

            <div className={'acc' + (open === 'ev' ? ' on' : '')}>
              <button className="acc-h" aria-expanded={open === 'ev'} onClick={() => setOpen(open === 'ev' ? null : 'ev')}>
                <Ic d={D_CHRONO} />
                <span className="acc-t">Хронология</span>
                <span className="acc-p">{p.ev.length ? 'событий: ' + p.ev.length : '00000'}</span>
              </button>
              {open === 'ev' && (
                <div className="acc-b">
                  {p.ev.slice().sort((a, b) => a.date.localeCompare(b.date)).map((e) => (
                    <div key={e.id} className="ev">
                      <span><b>{e.date || '00000'}</b> {e.text}{e.src ? ' (' + e.src + ')' : ''}</span>
                      <button className="chip" onClick={() => update((x) => ({ ...x, ev: x.ev.filter((y) => y.id !== e.id) }))}>Удалить</button>
                    </div>
                  ))}
                  <input className="f-in" placeholder="Дата (ГГГГ-ММ-ДД)" value={evd} onChange={(e) => setEvd(e.target.value)} />
                  <input className="f-in" placeholder="Что произошло" value={evt} onChange={(e) => setEvt(e.target.value)} />
                  <input className="f-in" placeholder="Источник" value={evs} onChange={(e) => setEvs(e.target.value)} />
                  <button className="chip on" onClick={addEv}>Добавить событие</button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div className="dos-r">
        <h2>ФОТО</h2>
        <input ref={photoRef} type="file" accept="image/*" hidden onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = '' }} />
        {p ? (
          <button className="ph-box" onClick={() => photoRef.current?.click()} aria-label="Загрузить фото">
            {p.photo ? <img src={p.photo} alt={fullName(p)} /> : <span>Нажмите, чтобы добавить фото</span>}
          </button>
        ) : <p className="dim">Сначала выберите досье.</p>}
        {p && comp && (
          <>
            <div className="row"><span>Полнота</span><b>{comp.label}</b></div>
            <div className="bar"><i style={{ width: Math.round(comp.ratio * 100) + '%' }} /></div>
            <div className="row"><span>Открыто</span><b>{new Date(p.created).toLocaleDateString('ru-RU')}</b></div>
            <div className="row"><span>Обновлено</span><b>{new Date(p.updated).toLocaleDateString('ru-RU')}</b></div>
            <button className="chip on" onClick={() => toDocx(false)}>Скачать DOCX (это досье)</button>
            <button className="chip" onClick={remove}>Удалить досье</button>
          </>
        )}
        <h2>ВСЕ ДОСЬЕ</h2>
        <button className="chip" onClick={() => toDocx(true)}>Скачать DOCX (все)</button>
        <button className="chip" onClick={() => download(new Blob([backupJson(people)], { type: 'application/json' }), 'obsidian-dossiers-backup.json')}>Резервная копия</button>
        <input ref={restoreRef} type="file" accept="application/json" hidden onChange={(e) => { onRestore(e.target.files?.[0]); e.target.value = '' }} />
        <button className="chip" onClick={() => restoreRef.current?.click()}>Загрузить копию</button>
        {msg && <p className={msg.includes('ошибка') || msg.includes('Не удалось') ? 'err' : 'dim'}>{msg}</p>}
        <p className="dim">Досье хранятся в этом браузере. Пока нет облака, делайте резервную копию.</p>
      </div>
    </section>
  )
}
