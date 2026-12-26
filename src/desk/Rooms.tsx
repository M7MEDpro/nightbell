import { ChevronLeft, ChevronRight, Dog } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { desk } from '../data/desk.ts'
import { KINDS, kindOf } from '../data/hotel.ts'
import { addDays, hotelNow, nights, weekday } from '../data/rules.ts'
import type { Stay } from '../data/types.ts'
import { useLive } from '../lib/live.ts'
import { Key } from '../lib/marks.tsx'
import { quick, settle } from '../lib/motion.ts'
import { money, month, num, party, span, wk, year } from '../lib/words.ts'

const DAYS = 14
export function Rooms() {
  const today = hotelNow().day, [from, setFrom] = useState(today), [pick, setPick] = useState<string | null>(null), to = addDays(from, DAYS)
  const { data: stays } = useLive(() => desk.stays(from, to), [from]), tonight = useLive(() => desk.stays(today, addDays(today, 1)), [today]).data
  const days = Array.from({ length: DAYS }, (_, i) => addDays(from, i)), chosen = stays?.find((s) => s.id === pick)
  const taken = tonight?.filter((s) => s.arrive <= today && s.leave > today) ?? [], arriving = taken.filter((s) => s.arrive === today).length
  return (
    <main className="rooms">
      <header><div><h1>{tonight ? `${taken.length} of 13 rooms taken tonight` : 'Rooms'}</h1><p>{arriving ? `${arriving} arriving today` : 'Nobody new today'}. Stays booked in the chat are coral.</p></div>
        <div className="moves"><button aria-label="Week before" onClick={() => setFrom(addDays(from, -7))}><ChevronLeft size={20} /></button><strong>{month(from)} {year(from)}</strong><button aria-label="Week after" onClick={() => setFrom(addDays(from, 7))}><ChevronRight size={20} /></button><button className="quiet" disabled={from === today} onClick={() => setFrom(today)}>Today</button></div></header>
      <div className="chart" tabIndex={0} role="group" aria-label="Who is in which room">
        <div className="grid" style={{ '--days': DAYS } as React.CSSProperties}>
          <div className="row head"><span />{days.map((d) => <span key={d} className={`n${d === today ? ' today' : ''}${[5, 6].includes(weekday(d)) ? ' we' : ''}`}>{wk(d)}<b>{num(d)}</b></span>)}</div>
          {KINDS.toSorted((a, b) => a.rooms[0]! - b.rooms[0]!).flatMap((k) => k.rooms.map((r) => { const home = !taken.some((s) => s.room === r); return (
            <div className="row" key={r}><span className="fob" data-out={!home}><b className="n">{r}</b>{k.name}</span>
              {days.map((d) => <i key={d} className={`${d === today ? 'today' : ''}${[5, 6].includes(weekday(d)) ? ' we' : ''}`} />)}
              <AnimatePresence>{stays?.filter((s) => s.room === r).map((s) => {
                const a = nights({ arrive: from, leave: s.arrive }), len = nights(s), start = Math.max(0, a), end = Math.min(DAYS, a + len), cutL = a < 0, cutR = a + len > DAYS
                return <motion.button key={s.id} className={`stay${s.chat ? ' chatted' : ''}${s.status === 'held' ? ' held' : ''}${cutL ? ' cutl' : ''}${cutR ? ' cutr' : ''}`} style={{ '--a': start + (cutL ? 0 : 0.5), '--b': end + (cutR ? 0 : 0.5) } as React.CSSProperties} aria-expanded={pick === s.id} onClick={() => setPick(pick === s.id ? null : s.id)}
                  initial={s.chat ? { clipPath: 'inset(0 100% 0 0 round 9px)' } : { opacity: 0 }} animate={s.chat ? { clipPath: 'inset(0 0% 0 0 round 9px)' } : { opacity: 1 }} exit={{ opacity: 0 }} transition={s.chat ? { duration: 0.6, ease: [0.22, 0.8, 0.24, 1] } : quick}><span>{s.name || 'Held'}</span></motion.button>
              })}</AnimatePresence></div>
          ) }))}
        </div>
      </div>
      <AnimatePresence mode="wait">{chosen && <Detail key={chosen.id} s={chosen} close={() => setPick(null)} />}</AnimatePresence>
    </main>
  )
}
const Detail = ({ s, close }: { s: Stay; close(): void }) => (
  <motion.section className="detail" aria-label="Stay" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14, transition: { duration: 0.14 } }} transition={settle}>
    <Key room={s.room} on={s.status === 'booked'} size={78} drop />
    <div><h2>{s.name || 'Held in the chat'}</h2><p>{kindOf(s.kind).name}, {span(s)}</p><p>{party(s.guests, s.dog).replace(' of you', ' guests').replace(/^./, (x) => x.toUpperCase())}{s.dog && <Dog size={17} aria-hidden />}</p></div>
    <div><p className="n"><b>{money(s.total)}</b>, pays on leaving</p><p>{s.phone}</p><p>{s.email}</p></div>
    <div className="end">{s.chat && <a className="go" href={`#/chats/${s.chat}`}>Read the chat</a>}<button className="quiet" onClick={close}>Close</button></div>
  </motion.section>
)
