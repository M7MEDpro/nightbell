import { useSyncExternalStore } from 'react'

const read = () => location.hash.replace(/^#\/?/, '')
const hear = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
export function useRoute() {
  const raw = useSyncExternalStore(hear, read)
  const [path = '', query = ''] = raw.split('?')
  return { path: path.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s) } catch { return s } }), query: new URLSearchParams(query) }
}
export const go = (to: string, replace = false) => {
  if (!replace) { location.hash = '/' + to; return }
  history.replaceState(null, '', '#/' + to)
  dispatchEvent(new HashChangeEvent('hashchange'))
}
