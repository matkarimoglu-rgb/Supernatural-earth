import { useState, Dispatch, SetStateAction } from 'react'

// Состояние, которое сохраняется в браузере и возвращается после перезагрузки
export function usePersist<T>(key: string, init: T): [T, Dispatch<SetStateAction<T>>] {
  const [val, setVal] = useState<T>(() => {
    try {
      const raw = localStorage.getItem('obs.' + key)
      return raw == null ? init : (JSON.parse(raw) as T)
    } catch {
      return init
    }
  })
  const save = (v: T) => {
    try { localStorage.setItem('obs.' + key, JSON.stringify(v)) } catch {}
  }
  const set: Dispatch<SetStateAction<T>> = (next) => {
    setVal((prev) => {
      const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      save(v)
      return v
    })
  }
  return [val, set]
}
