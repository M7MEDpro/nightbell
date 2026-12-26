import { ArrowUp, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { desk } from '../data/desk.ts'
import { Refused, type Message } from '../data/types.ts'
import { useLive } from '../lib/live.ts'
import { Bell } from '../lib/marks.tsx'
import { glideTo, quick, settle, stopGlide } from '../lib/motion.ts'
import { Cards } from './Cards.tsx'

const ID = 'nightbell-chat', framed = parent !== window
const keep = (id: string) => { try { localStorage.setItem(ID, id) } catch { /* a private window: the chat lasts as long as the page */ } return id }
const mine = () => { let id: string | null = null; try { id = localStorage.getItem(ID) } catch { /* same */ } return id && /^[\w-]{36}$/.test(id) ? id : keep(crypto.randomUUID()) }
export const tell = (what: 'close' | 'ready' | 'booked') => { if (framed) parent.postMessage({ nightbell: what }, '*') }
const HELLO: Message = { id: 'hello', who: 'bot', at: '', text: 'Hello, and welcome to The Marram. I can show you which rooms are free, book one for you, and answer questions about the house.', card: { type: 'choices', options: ['See free rooms', 'Can we bring a dog?', 'Can we arrive late?'] } }

export function ChatWindow() {
  const [id, setId] = useState(mine), { data, failed, again } = useLive(() => desk.chat(id), [id])
  const chat = data?.id === id ? data : null
  // What was typed shows at once, and is replaced by the saved one when it arrives.
  const [sending, setSending] = useState<Message[]>([]), [text, setText] = useState(''), [trouble, setTrouble] = useState<{ text: string; again?: string } | null>(null)
  const log = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null), seen = useRef(0)
  const saved = chat?.messages ?? [], all = [HELLO, ...saved, ...sending.filter((s) => !saved.some((m) => m.id === s.id))]
  const last = all[all.length - 1]!, person = chat?.handler === 'person', thinking = last.who === 'guest' && !person && !trouble

  async function send(words: string) {
    const t = words.trim()
    if (!t) return
    if (/^ask a person$/i.test(t)) return void ask()
    const m: Message = { id: crypto.randomUUID(), who: 'guest', text: t, card: null, at: new Date().toISOString() }
    setSending((s) => [...s, m]); setText(''); setTrouble(null)
    try { await desk.say(id, m.id, t) } catch (e) {
      setSending((s) => s.filter((x) => x !== m))
      setTrouble(e instanceof Refused && e.refusal.why === 'many' ? { text: 'That is a lot of messages for one day. Ring the desk and we’ll carry on there.' } : { text: 'That didn’t send. Check your connection.', again: t })
    }
    again()
  }
  async function ask() { try { await desk.callPerson(id); again() } catch { setTrouble({ text: 'We couldn’t reach the desk. Check your connection.' }) } }

  useEffect(() => {
    const hear = (e: MessageEvent) => { const m = e.data as { nightbell?: string; text?: string } | null; if (m?.nightbell === 'ask' && typeof m.text === 'string') void send(m.text.slice(0, 200)); if (m?.nightbell === 'open' && !matchMedia('(pointer: coarse)').matches) box.current?.focus() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') tell('close') }
    addEventListener('message', hear); addEventListener('keydown', key); tell('ready')
    return () => { removeEventListener('message', hear); removeEventListener('keydown', key) }
  }, [id])

  // Follow the talk. When an answer is taller than the window, stop at its first line, not its last.
  useLayoutEffect(() => {
    const el = log.current
    if (!el) return
    const first = seen.current === 0
    seen.current = all.length
    const go = () => {
      const items = el.querySelectorAll<HTMLElement>('.turn'), end = items[items.length - 1]
      if (!end) return
      const top = Math.min(el.scrollHeight - el.clientHeight, end.offsetTop - 14)
      if (first) el.scrollTop = top; else glideTo(el, top)
    }
    const f = requestAnimationFrame(go)
    return () => cancelAnimationFrame(f)
  }, [all.length, thinking, trouble])
  // A card that opens or closes keeps its place at the bottom.
  useEffect(() => {
    const el = log.current!, inner = el.firstElementChild!
    let h = inner.clientHeight
    const o = new ResizeObserver(() => { const d = inner.clientHeight - h; h = inner.clientHeight; if (d > 0 && el.scrollHeight - el.clientHeight - el.scrollTop < d + 60) { const items = el.querySelectorAll<HTMLElement>('.turn'); glideTo(el, Math.min(el.scrollHeight, items[items.length - 1]!.offsetTop - 14)) } })
    o.observe(inner)
    return () => o.disconnect()
  }, [])
  useLayoutEffect(() => { const b = box.current!; b.style.height = 'auto'; b.style.height = Math.min(120, b.scrollHeight) + 'px' }, [text])

  const lastCard = (type: string) => { for (let i = all.length - 1; i >= 0; i--) if (all[i]!.card?.type === type) return all[i]!.id; return '' }
  const dates = lastCard('dates'), rooms = lastCard('rooms')
  return (
    <main className="chat">
      <header className="top">
        <span className="badge"><Bell size={28} dome="var(--sea)" /></span>
        <div><h1>The Marram</h1><AnimatePresence mode="wait" initial={false}><motion.p key={String(person)} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={quick}>{person ? <>A person<span className="wide-only"> from the desk</span></> : <>Assistant<span className="wide-only">, day and night</span></>}</motion.p></AnimatePresence></div>
        {!person && <button className="human" disabled={chat?.waiting} onClick={() => void ask()}>{chat?.waiting ? 'Desk told' : 'Ask a person'}</button>}
        {framed && <button className="shut" aria-label="Close the chat" onClick={() => tell('close')}><X size={22} /></button>}
      </header>
      <div className="log" ref={log} onWheel={stopGlide} onTouchStart={stopGlide} tabIndex={0} role="log" aria-label="Conversation" aria-live="polite">
        <div className="talk">
          {saved.length > 0 && <p className="again"><button className="link" onClick={() => { seen.current = 0; setSending([]); setTrouble(null); setId(keep(crypto.randomUUID())) }}>Start a new chat</button></p>}
          <AnimatePresence initial={false} mode="popLayout">
            {all.map((m, i) => (
              <motion.div key={m.id} className={`turn ${m.who}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0 } }} transition={settle}>
                {m.who === 'desk' ? <p className="notice">{m.text}</p> : <p className="bubble"><span className="sr">{m.who === 'guest' ? 'You: ' : m.who === 'person' ? 'The desk: ' : 'Assistant: '}</span>{m.text}</p>}
                {m.card && <Cards card={m.card} chat={chat} id={id} fresh={i === all.length - 1} newest={m.id === dates || (m.id === rooms && !all.slice(i).some((x) => x.card?.type === 'stay'))} say={send} again={again} person={() => void ask()} />}
              </motion.div>
            ))}
            {thinking && <motion.div key="dots" className="turn bot" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={settle}><p className="bubble dots" aria-label="Looking"><i /><i /><i /></p></motion.div>}
          </AnimatePresence>
          {(trouble || failed) && <p className="trouble" role="alert">{trouble?.text ?? 'We’ve lost the connection. Trying again.'}{trouble?.again && <button className="link" onClick={() => void send(trouble.again!)}>Send it again</button>}</p>}
        </div>
      </div>
      <form className="write" onSubmit={(e) => { e.preventDefault(); void send(text) }}>
        <textarea ref={box} rows={1} maxLength={1000} value={text} placeholder={person ? 'Write to the desk' : 'Write a message'} aria-label="Write a message" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text) } }} />
        <button className="send" aria-label="Send" disabled={!text.trim()}><ArrowUp size={21} strokeWidth={2.4} /></button>
      </form>
    </main>
  )
}
