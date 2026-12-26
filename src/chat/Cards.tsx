import { CalendarPlus, ChevronLeft, ChevronRight, Dog, Minus, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { desk } from '../data/desk.ts'
import { DOG, kindOf } from '../data/hotel.ts'
import { addDays, AHEAD, canCancel, goodEmail, goodPhone, hotelNow, LONGEST, nights, weekday } from '../data/rules.ts'
import { Refused, type Ask, type Card, type Chat, type KindId, type Stay } from '../data/types.ts'
import { useLeft } from '../lib/live.ts'
import { Key } from '../lib/marks.tsx'
import { quick, settle } from '../lib/motion.ts'
import { long, money, month, num, party, span, stayLength, things, year } from '../lib/words.ts'
import { tell } from './ChatWindow.tsx'

interface Props { card: Card; chat: Chat | null; id: string; fresh: boolean; newest: boolean; say(t: string): Promise<void>; again(): void; person(): void }
export function Cards(p: Props) {
  const { card } = p
  if (card.type === 'choices') return p.fresh ? <motion.div className="chips" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12, duration: 0.25 }}>{card.options.map((o) => <button key={o} onClick={() => void p.say(o)}>{o}</button>)}</motion.div> : null
  if (card.type === 'dates') return p.newest && p.fresh ? <Dates {...p} card={card} /> : null
  if (card.type === 'rooms') return <Rooms {...p} card={card} />
  const stay = p.chat?.stays.find((s) => s.id === card.id)
  return stay ? <StayCard stay={stay} {...p} /> : null
}
/** A number or word that turns over when it changes. */
const Roll = ({ value }: { value: string }) => <span className="roll"><AnimatePresence mode="popLayout" initial={false}><motion.span key={value} initial={{ y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-60%', opacity: 0 }} transition={quick}>{value}</motion.span></AnimatePresence></span>

function Dates({ card, id, again }: Props & { card: Extract<Card, { type: 'dates' }> }) {
  const today = hotelNow().day, first = (d: string) => d.slice(0, 8) + '01'
  const [page, setPage] = useState(first(today)), [from, setFrom] = useState(''), [to, setTo] = useState(''), [guests, setGuests] = useState(card.guests), [dog, setDog] = useState(card.dog), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const lead = (weekday(page) + 6) % 7, next = first(addDays(page, 32)), days = Array.from({ length: nights({ arrive: page, leave: next }) }, (_, i) => addDays(page, i)), last = addDays(today, AHEAD)
  function press(d: string) {
    setError('')
    if (!from || to || d <= from) { setFrom(d); setTo('') }
    else if (nights({ arrive: from, leave: d }) > LONGEST) setError(`We book up to ${LONGEST} nights here. Ask a person for longer.`)
    else setTo(d)
  }
  async function look() { setBusy(true); try { await desk.look(id, { arrive: from, leave: to, guests, dog }); again() } catch (e) { setError(e instanceof Refused ? 'Those nights can’t be booked. Pick others.' : 'We couldn’t look just now. Try again.'); setBusy(false) } }
  return (
    <section className="card dates" aria-label="Pick your nights">
      <div className="monthbar"><button aria-label="Earlier month" disabled={page <= today} onClick={() => setPage(first(addDays(page, -2)))}><ChevronLeft size={20} /></button><strong aria-live="polite"><Roll value={`${month(page)} ${year(page)}`} /></strong><button aria-label="Later month" disabled={next > last} onClick={() => setPage(next)}><ChevronRight size={20} /></button></div>
      <div className="days n">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d} aria-hidden>{d}</span>)}
        {days.map((d, i) => { const edge = d === from || d === to, mid = to && d > from && d < to; return <button key={d} style={i ? undefined : { gridColumn: lead + 1 }} className={`${edge ? 'edge' : ''}${mid ? ' mid' : ''}${to && d === from ? ' start' : ''}${d === to ? ' end' : ''}`} disabled={d < today || d > last} aria-pressed={!!(edge || mid)} aria-label={long(d)} onClick={() => press(d)}>{num(d)}</button> })}
      </div>
      <div className="who">
        <div className="step" role="group" aria-label="Guests"><button aria-label="One guest fewer" disabled={guests <= 1} onClick={() => setGuests(guests - 1)}><Minus size={18} /></button><span className="n" aria-live="polite"><Roll value={things(guests, 'guest')} /></span><button aria-label="One guest more" disabled={guests >= 4} onClick={() => setGuests(guests + 1)}><Plus size={18} /></button></div>
        <button className="dog" aria-pressed={dog} onClick={() => setDog(!dog)}><Dog size={19} aria-hidden />{dog ? 'With a dog' : 'No dog'}</button>
      </div>
      <p className="picked" aria-live="polite">{error ? <span className="error">{error}</span> : to ? `${span({ arrive: from, leave: to })}, ${stayLength({ arrive: from, leave: to })}` : from ? 'Now the morning you leave' : 'Pick the night you arrive'}</p>
      <button className="go wide" disabled={!to || busy} onClick={() => void look()}>{busy ? 'Looking' : 'See free rooms'}</button>
    </section>
  )
}

function Rooms({ card, id, again, newest, person }: Props & { card: Extract<Card, { type: 'rooms' }> }) {
  const [busy, setBusy] = useState<KindId | null>(null), [gone, setGone] = useState<KindId[]>([]), [error, setError] = useState('')
  async function take(kind: KindId) {
    setBusy(kind); setError('')
    try { await desk.hold(id, kind, card.ask); again() } catch (e) {
      if (e instanceof Refused && e.refusal.why === 'gone') { setGone((g) => [...g, kind]); setError(`Someone has just taken the last ${kindOf(kind).name}.`) } else setError(e instanceof Refused ? 'Those nights have passed. Ask me for new ones.' : 'We couldn’t hold it. Check your connection and press again.')
    }
    setBusy(null)
  }
  return (
    <div className={'offers' + (newest ? '' : ' past')}>
      {card.offers.map((o, i) => { const k = kindOf(o.kind), off = gone.includes(o.kind); return (
        <motion.article key={o.kind} className="offer" data-off={off} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...settle, delay: 0.06 + i * 0.07 }}>
          <img src={`./photos/${k.id}-s.webp`} alt="" width="300" height="300" />
          <div><header><h2>{k.name}</h2><b className="n">{money(o.total)}</b></header><p>{k.line}</p><p>{stayLength(card.ask)}{card.ask.dog ? `, dog ${money(DOG * nights(card.ask))} included` : ', breakfast included'}{o.left === 1 && !off && <em> Last one.</em>}</p>
            <button className="go" disabled={!!busy || off} onClick={() => void take(o.kind)}>{off ? 'Gone' : busy === o.kind ? 'Holding it' : 'Take this room'}</button></div>
        </motion.article>
      ) })}
      {error && <p className="error" role="alert">{error} {gone.length === card.offers.length && <button className="link" onClick={person}>Ask a person</button>}</p>}
    </div>
  )
}

const Input = ({ label, error, ...rest }: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) => { const id = useId(); return <label className="field"><span>{label}</span><input aria-invalid={!!error} aria-describedby={error ? id : undefined} {...rest} />{error && <span className="error" id={id}>{error}</span>}</label> }
/** Grows and shrinks to what is in it, so nothing on the page jumps. */
function Fit({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null), [h, set] = useState<number | 'auto'>('auto')
  useEffect(() => { const o = new ResizeObserver(() => inner.current && set(inner.current.offsetHeight)); o.observe(inner.current!); return () => o.disconnect() }, [])
  return <motion.div initial={false} animate={{ height: h }} transition={settle} style={{ overflow: 'clip', overflowClipMargin: 6 }}><div ref={inner}>{children}</div></motion.div>
}

function StayCard({ stay: s, id, again, person }: Props & { stay: Stay }) {
  const k = kindOf(s.kind), left = useLeft(s.until), lapsed = (s.status === 'held' && left === 0) || (s.status === 'cancelled' && s.because === 'lapsed'), state = lapsed ? 'lapsed' : s.status
  const [form, setForm] = useState({ name: '', email: '', phone: '' }), [bad, setBad] = useState<Partial<typeof form>>({}), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sure, setSure] = useState(false)
  const started = useRef(s.status), box = useRef<HTMLFormElement>(null)
  useEffect(() => { if (started.current !== 'booked' && s.status === 'booked') tell('booked'); started.current = s.status }, [s.status])
  const ask: Ask = { arrive: s.arrive, leave: s.leave, guests: s.guests, dog: s.dog }
  const set = (key: keyof typeof form) => ({ value: form[key], error: bad[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [key]: e.target.value }); setBad({ ...bad, [key]: undefined }) } })
  async function book(e: FormEvent) {
    e.preventDefault()
    const wrong = { ...(form.name.trim() ? {} : { name: 'Who is the room for?' }), ...(goodEmail(form.email) ? {} : { email: 'This email looks unfinished.' }), ...(goodPhone(form.phone) ? {} : { phone: 'This number looks too short.' }) }
    setBad(wrong); setError('')
    if (Object.keys(wrong).length) { requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()); return }
    setBusy(true)
    try { await desk.book(s.id, form) } catch (e) { setError(e instanceof Refused ? (e.refusal.why === 'details' ? 'One of these doesn’t look right. Check them and press again.' : '') : 'That didn’t go through, and nothing was booked. Press again.') }
    setBusy(false); again()
  }
  async function cancel() { setBusy(true); setError(''); try { await desk.cancel(s.ref, s.email) } catch (e) { setError(e instanceof Refused && e.refusal.why === 'late' ? 'It’s past 2 pm the day before, so this can’t be cancelled here. Ask a person.' : 'That didn’t go through. The stay is still booked. Press again.') } setBusy(false); setSure(false); again() }
  async function look() { setBusy(true); try { await desk.look(id, ask); again() } catch { setError('We couldn’t look just now. Try again.') } setBusy(false) }
  return (
    <section className={`card stay ${state}`} aria-label={`Room ${s.room}`}>
      <div className="board">
        <Key room={s.room} on={state === 'booked'} drop />
        <div><h2>{k.name}</h2><p>{span(s)}</p><p>{party(s.guests, s.dog).replace(' of you', ' guests').replace(/^./, (c) => c.toUpperCase())}</p>
          <p className="state"><AnimatePresence mode="wait" initial={false}><motion.span key={state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={quick}>{state === 'held' ? <>Held for you, <b className="n">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b> left</> : state === 'booked' ? <>Booked. <b>{s.ref}</b></> : state === 'lapsed' ? 'The ten minutes ran out' : s.because === 'swap' ? 'Given back for another room' : 'Cancelled'}</motion.span></AnimatePresence></p></div>
      </div>
      <Fit>
        {state === 'held' && (
          <form ref={box} onSubmit={(e) => void book(e)} noValidate>
            <Input label="Name" name="name" autoComplete="name" {...set('name')} /><Input label="Email" name="email" type="email" inputMode="email" autoComplete="email" {...set('email')} /><Input label="Phone" name="tel" type="tel" inputMode="tel" autoComplete="tel" {...set('phone')} />
            {error && <p className="error" role="alert">{error}</p>}
            <button className="go wide" disabled={busy}>{busy ? 'Booking' : `Book it for ${money(s.total)}`}</button>
            <p className="small">You pay when you leave. No card needed now.</p>
          </form>
        )}
        {state === 'booked' && (
          <div className="after">
            <dl><div><dt>Whole stay</dt><dd className="n">{money(s.total)}, pay when you leave</dd></div><div><dt>Booked by</dt><dd>{s.name}</dd></div></dl>
            {sure ? <div className="sure"><p>Cancel this stay? The room goes back straight away.</p><div><button className="quiet" onClick={() => setSure(false)}>Keep it</button><button className="quiet bad" disabled={busy} onClick={() => void cancel()}>{busy ? 'Cancelling' : 'Cancel the stay'}</button></div></div>
              : <div className="acts"><a className="quiet" download={`${s.ref}.ics`} href={ics(s)}><CalendarPlus size={18} aria-hidden />Add to calendar</a>{canCancel(s) && <button className="link" onClick={() => setSure(true)}>Cancel</button>}</div>}
            {error && <p className="error" role="alert">{error} <button className="link" onClick={person}>Ask a person</button></p>}
          </div>
        )}
        {state === 'lapsed' && <div className="after"><p>The room went back, but it may still be free.</p><button className="go wide" disabled={busy} onClick={() => void look()}>{busy ? 'Looking' : 'Look again'}</button>{error && <p className="error" role="alert">{error}</p>}</div>}
      </Fit>
    </section>
  )
}
function ics(s: Stay) {
  const d = (x: string) => x.replaceAll('-', '')
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nightbell//EN', 'BEGIN:VEVENT', `UID:${s.ref}@nightbell`, `DTSTAMP:${d(s.arrive)}T000000Z`, `DTSTART;VALUE=DATE:${d(s.arrive)}`, `DTEND;VALUE=DATE:${d(s.leave)}`, `SUMMARY:The Marram\\, room ${s.room}`, `DESCRIPTION:Reference ${s.ref}. Check-in from 3 pm\\, check-out by 11 am.`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'))
}
