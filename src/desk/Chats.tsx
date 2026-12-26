import { ArrowLeft, ArrowUp } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { desk } from '../data/desk.ts'
import { kindOf } from '../data/hotel.ts'
import { useLive } from '../lib/live.ts'
import { Key } from '../lib/marks.tsx'
import { glideTo, settle } from '../lib/motion.ts'
import { clockTime, money, party, span, stayLength } from '../lib/words.ts'
import type { Chat, Message } from '../data/types.ts'

const nameOf = (c: Chat) => c.name || 'Guest on the website'
const lastOf = (c: Chat) => c.messages[c.messages.length - 1]!
const lastLine = (c: Chat) => { const m = [...c.messages].reverse().find((x) => x.who !== 'desk') ?? lastOf(c); return (m.who === 'bot' ? 'Assistant: ' : m.who === 'person' ? 'You: ' : '') + m.text }
const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 6e4)); return m < 1 ? 'now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : clockTime(iso) }

export function Chats({ open }: { open: string | undefined }) {
  const { data: all, failed, again } = useLive(() => desk.chats(), [])
  if (!all) return failed ? <main className="none"><p>We can’t reach the hotel’s records. Check your connection.</p><button className="quiet" onClick={again}>Try again</button></main> : null
  const by = (f: (c: Chat) => boolean) => all.filter(f).sort((a, b) => lastOf(b).at.localeCompare(lastOf(a).at))
  const groups: [string, Chat[]][] = [['Waiting for a person', by((c) => c.waiting).reverse()], ['With you', by((c) => c.handler === 'person')], ['With the assistant', by((c) => !c.waiting && c.handler === 'bot')]]
  const chat = all.find((c) => c.id === open), wide = matchMedia('(min-width: 900px)').matches, shown = chat ?? (wide && !open ? groups.flatMap(([, l]) => l)[0] : undefined)
  return (
    <main className={'chats' + (chat ? ' inside' : '')}>
      <div className="list">{!chat && <h1 className="sr">Chats</h1>}
        {groups.map(([title, l]) => l.length > 0 && (
          <section key={title}><h2>{title}</h2><ul>
            <AnimatePresence initial={false}>{l.map((c) => (
              <motion.li key={c.id} layout="position" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={settle}>
                <a href={`#/chats/${c.id}`} aria-current={c === shown ? 'true' : undefined} className={c.waiting ? 'waits' : ''}><strong>{nameOf(c)}</strong><time className="n">{ago(lastOf(c).at)}</time><p>{lastLine(c)}</p></a>
              </motion.li>
            ))}</AnimatePresence>
          </ul></section>
        ))}
        {!all.length && <p className="empty">Nobody has written yet. New chats show up here on their own.</p>}
      </div>
      {shown ? <Talk key={shown.id} chat={shown} again={again} /> : <div className="talkless"><p>{open ? 'That chat isn’t here any more.' : 'Choose a chat.'}</p></div>}
    </main>
  )
}

const cardLine = (m: Message, c: Chat) => {
  const k = m.card
  if (k?.type === 'rooms') return `Showed ${k.offers.map((o) => `${kindOf(o.kind).name} ${money(o.total)}`).join(', ')}`
  if (k?.type === 'dates') return 'Showed the calendar'
  if (k?.type === 'stay') { const s = c.stays.find((x) => x.id === k.id); return s ? `Held room ${s.room}, ${kindOf(s.kind).name}, ${span(s)}` : null }
  return null
}
function Talk({ chat: c, again }: { chat: Chat; again(): void }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), log = useRef<HTMLDivElement>(null), box = useRef<HTMLInputElement>(null), first = useRef(true), mine = c.handler === 'person'
  useLayoutEffect(() => { const el = log.current!; if (first.current) el.scrollTop = el.scrollHeight; else glideTo(el, el.scrollHeight); first.current = false }, [c.messages.length])
  async function run(f: () => Promise<void>, then?: () => void) { setBusy(true); setError(''); try { await f(); then?.(); again() } catch { setError('That didn’t go through. Try again.') } setBusy(false) }
  const stays = c.stays.filter((s) => s.status !== 'cancelled' || s.because === 'guest')
  return (
    <>
      <section className="talk" aria-label={`Chat with ${nameOf(c)}`}>
        <header><a className="back" href="#/chats" aria-label="All chats"><ArrowLeft size={21} /></a><div><h1>{nameOf(c)}</h1><p>{mine ? 'You’re answering' : c.waiting ? 'Asked for a person' : 'The assistant is answering'}</p></div>
          {mine ? <button className="quiet" disabled={busy} onClick={() => void run(() => desk.handBack(c.id))}>Hand back</button> : <button className="go" disabled={busy} onClick={() => void run(() => desk.takeOver(c.id), () => setTimeout(() => box.current?.focus(), 60))}>Step in</button>}</header>
        <div className="lines" ref={log} tabIndex={0} role="log" aria-label="Messages">
          <AnimatePresence initial={false}>{c.messages.map((m) => { const line = cardLine(m, c); return (
            <motion.div key={m.id} className={'line by-' + m.who} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={settle}>
              {m.who === 'desk' ? <p className="notice">{m.text}</p> : <><p className="bubble">{m.text}</p>{line && <p className="showed">{line}</p>}<p className="by">{m.who === 'guest' ? nameOf(c).split(' ')[0] : m.who === 'bot' ? 'Assistant' : 'You'}, <time className="n">{clockTime(m.at)}</time></p></>}
            </motion.div>
          ) })}</AnimatePresence>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {mine ? (
          <form className="write" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void run(() => desk.reply(c.id, text), () => setText('')) }}>
            <input ref={box} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder={`Write to ${c.name ? c.name.split(' ')[0] : 'the guest'}`} aria-label="Write to the guest" /><button className="send" aria-label="Send" disabled={!text.trim() || busy}><ArrowUp size={21} strokeWidth={2.4} /></button>
          </form>
        ) : <p className="hint">Step in to write. The assistant stops as soon as you do.</p>}
      </section>
      <aside aria-label="Their stays">
        {stays.length ? stays.map((s) => (
          <motion.section key={s.id} className={'theirs ' + s.status} layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={settle}>
            <Key room={s.room} on={s.status === 'booked'} size={104} />
            <h2>{kindOf(s.kind).name}</h2><p className="is">{s.status === 'booked' ? `Booked, ${s.ref}` : s.status === 'held' ? 'Held, not booked yet' : 'Cancelled by the guest'}</p>
            <dl><div><dt>Nights</dt><dd>{span(s)}<br />{stayLength(s)}</dd></div><div><dt>Guests</dt><dd>{party(s.guests, s.dog).replace(' of you', '').replace(/^one person/, 'one').replace(/^./, (x) => x.toUpperCase())}</dd></div><div><dt>To pay</dt><dd className="n">{money(s.total)}</dd></div>{s.email && <div><dt>Contact</dt><dd>{s.phone}<br />{s.email}</dd></div>}</dl>
          </motion.section>
        )) : <p className="empty">No room held or booked in this chat.</p>}
      </aside>
    </>
  )
}
