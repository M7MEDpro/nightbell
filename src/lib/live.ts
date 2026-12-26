import { useCallback, useEffect, useRef, useState } from 'react'
import { desk } from '../data/desk.ts'

/** Keeps what is on screen the same as what is saved. `failed` stays true until the next good answer. */
export function useLive<T>(get: () => Promise<T>, deps: unknown[]): { data: T | undefined; failed: boolean; again(): void } {
  const [data, set] = useState<T>(), [failed, setFailed] = useState(false), asked = useRef(0)
  const again = useCallback(() => {
    const n = ++asked.current
    get().then((d) => { if (n === asked.current) { set(d); setFailed(false) } }, () => { if (n === asked.current) setFailed(true) })
  }, deps)
  useEffect(() => { again(); return desk.hear(again) }, [again])
  return { data, failed, again }
}
/** Seconds left until a moment, counted on the page. */
export function useLeft(until: string | null) {
  const left = () => (until ? Math.max(0, Math.ceil((+new Date(until) - Date.now()) / 1000)) : 0)
  const [n, set] = useState(left)
  useEffect(() => { set(left()); if (!until) return; const t = setInterval(() => set(left()), 500); return () => clearInterval(t) }, [until])
  return n
}
