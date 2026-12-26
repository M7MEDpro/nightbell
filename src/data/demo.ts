import { count, long, span } from '../lib/words.ts'
import { rooms, safe, think, type Tools } from './brain.ts'
import { FACTS, KINDS, kindOf } from './hotel.ts'
import { addDays, awake, canCancel, freeRooms, goodAsk, goodEmail, goodPhone, HOLD_MINUTES, hotelNow, priceOf } from './rules.ts'
import { Refused, type Ask, type Card, type Chat, type Desk, type Fact, type Gap, type Guest, type KindId, type Message, type Stay } from './types.ts'

const KEY = 'nightbell-demo', DAY = 864e5
type Talk = Omit<Chat, 'stays'> & { linked: string[] }
interface Saved { chats: Talk[]; stays: Stay[]; facts: Fact[]; gaps: Gap[] }
const NAMES = ['Rosa Lindqvist', 'Oliver Reed', 'Priya Nair', 'Jonas Weber', 'Maeve Doyle', 'Sam Okafor', 'Hannah Moss', 'Tom Ashworth', 'Elena Costa', 'Ravi Menon', 'Grace Bell', 'Ewan Muir', 'Nadia Karim', 'Will Tranter', 'Isla Grant', 'Marco Bianchi', 'Lucy Fenn', 'Dev Anand', 'Freya Lund', 'Peter Shaw', 'Amara Osei', 'Kit Lawson']
const mix = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0 }
const LETTERS = 'ACDEFHJKLMNPQRTUVWXY34679'
const refOf = (n: number) => 'MAR-' + [0, 1, 2, 3].map((i) => LETTERS[Math.floor(n / LETTERS.length ** i) % LETTERS.length]).join('')

/** Everyone else's stays. Worked out from the date, so the book is part full on any day you open it. Each room is dealt out four nights at a time, so two never meet. */
export function others(from: string, to: string): Stay[] {
  const out: Stay[] = [], block = (d: string) => Math.floor(+new Date(d + 'T12:00Z') / DAY / 4)
  for (const k of KINDS) for (const room of k.rooms) for (let b = block(from) - 1; b <= block(to); b++) {
    const n = mix(`${room}/${b}`)
    if (n % 100 > 68) continue
    const start = (n >>> 7) % 3, long = 1 + ((n >>> 11) % (4 - start)), arrive = new Date((b * 4 + start) * DAY + DAY / 2).toISOString().slice(0, 10), leave = addDays(arrive, long)
    if (leave <= from || arrive >= to) continue
    const name = NAMES[(n >>> 13) % NAMES.length]!, guests = Math.min(k.sleeps, 1 + ((n >>> 5) % k.sleeps)), dog = k.dogs && n % 4 === 0, a = { arrive, leave, guests, dog }
    out.push({ id: `o-${room}-${b}`, ref: refOf(n), kind: k.id, room, ...a, total: priceOf(k.id, a), status: 'booked', until: null, because: null, name, email: name.toLowerCase().replace(' ', '.') + '@example.com', phone: '07700 900' + String(n % 1000).padStart(3, '0'), chat: null })
  }
  return out
}

/** Conversations from earlier today, so the desk has something on it. */
function earlier(now: Date): Pick<Saved, 'chats' | 'gaps'> {
  const at = (min: number) => new Date(+now - min * 6e4).toISOString()
  const talk = (id: string, name: string, waiting: boolean, lines: [Message['who'], string, number, Card?][]): Talk => ({ id, name, handler: 'bot', waiting, turn: 1, linked: [], messages: lines.map(([who, text, min, card], i) => ({ id: `${id}-${i}`, who, text, card: card ?? null, at: at(min) })) })
  const fact = (id: string) => FACTS.find((f) => f.id === id)!.answer
  return {
    chats: [
      talk('t-cake', 'Hannah Moss', true, [['guest', 'It’s my mum’s 70th while we’re with you. Could the kitchen do a cake?', 14], ['bot', 'I don’t know that, and I won’t guess. I have passed your question to the team, who will answer here.', 14], ['guest', 'Thank you. She likes lemon', 12], ['bot', 'I have added that for the team.', 12]]),
      talk('t-late', 'Ravi Menon', false, [['guest', 'Our train gets in at 11.40 pm. Is that too late?', 48], ['bot', fact('late'), 48], ['guest', 'Brilliant, thanks', 47], ['bot', 'You’re welcome. I’m here all night if anything else comes up.', 47]]),
      talk('t-step', 'Grace Bell', false, [['guest', 'My dad uses a wheelchair. Do you have a room without steps?', 133], ['bot', fact('access'), 133]]),
    ],
    gaps: [
      { id: 'g-cake', question: 'Could the kitchen do a birthday cake?', chat: 't-cake', at: at(14) },
      { id: 'g-bike', question: 'Is there somewhere dry to lock two bikes?', chat: 't-late', at: at(320) },
    ],
  }
}

type Box = Pick<Storage, 'getItem' | 'setItem'>
/** Some private windows refuse storage. The chat then lasts as long as the page. */
function storage(): Box {
  try { localStorage.setItem(KEY + '-try', '1'); localStorage.removeItem(KEY + '-try'); return localStorage } catch { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) } } }
}

export class DemoDesk implements Desk {
  readonly demo = true
  private readonly ears = new Set<() => void>()
  private readonly busy = new Set<string>()
  private readonly box: Box
  private readonly now: () => Date
  private readonly wait: number
  constructor(box: Box = storage(), now = () => new Date(), wait = 1100) {
    this.box = box; this.now = now; this.wait = wait
    // The guest's page and the desk can be open side by side: each hears what the other saved.
    if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) this.ring() })
  }
  hear(f: () => void) { this.ears.add(f); return () => { this.ears.delete(f) } }
  private ring() { this.ears.forEach((f) => f()) }

  private read(): Saved {
    let s: Saved | null = null
    try { const x = JSON.parse(this.box.getItem(KEY) ?? '') as Saved; if (Array.isArray(x.chats) && Array.isArray(x.stays) && Array.isArray(x.facts) && Array.isArray(x.gaps)) s = x } catch { /* start again */ }
    s ??= { ...earlier(this.now()), stays: [], facts: FACTS }
    const t = this.now().toISOString()
    for (const x of s.stays) if (x.status === 'held' && x.until! <= t) Object.assign(x, { status: 'cancelled', because: 'lapsed', until: null })
    return s
  }
  private write(s: Saved) { this.box.setItem(KEY, JSON.stringify(s)); this.ring() }
  private pause(ms = this.wait / 3) { return new Promise((r) => setTimeout(r, ms)) }
  private today() { return hotelNow(this.now()).day }
  private full(s: Saved, c: Talk): Chat { const { linked, ...rest } = c; return { ...rest, stays: s.stays.filter((x) => x.chat === c.id || linked.includes(x.id)) } }
  private add(c: Talk, who: Message['who'], text: string, card: Card | null = null, id: string = crypto.randomUUID()) { c.messages.push({ id, who, text, card, at: this.now().toISOString() }) }
  private find(s: Saved, id: string) { const c = s.chats.find((x) => x.id === id); if (!c) throw new Refused({ why: 'missing' }); return c }
  private open(s: Saved, id: string): Talk {
    let c = s.chats.find((x) => x.id === id)
    if (!c) s.chats.push(c = { id, name: '', handler: 'bot', waiting: false, turn: 0, messages: [], linked: [] })
    return c
  }
  private tools(s: Saved, c: Talk): Tools {
    return {
      today: this.today(), awake: awake(this.now()), facts: s.facts, stays: this.full(s, c).stays,
      free: (a) => freeRooms([...s.stays, ...others(a.arrive, a.leave)], a),
      findStay: (ref, email) => { const x = s.stays.find((y) => y.ref === ref && y.email === email.toLowerCase()) ?? null; if (x && !c.linked.includes(x.id)) c.linked.push(x.id); return x },
    }
  }

  async chat(id: string) {
    const s = this.read(), c = s.chats.find((x) => x.id === id)
    if (!c) return null
    // The page was closed before the answer came. Answer now.
    if (c.handler === 'bot' && c.messages[c.messages.length - 1]?.who === 'guest') void this.answer(id, c.turn)
    return this.full(s, c)
  }
  async say(chat: string, id: string, text: string) {
    const s = this.read(), c = this.open(s, chat), words = text.trim().slice(0, 1000)
    if (!words || c.messages.some((m) => m.id === id)) return
    this.add(c, 'guest', words, null, id); c.turn++
    this.write(s)
    if (c.handler === 'bot') await this.answer(chat, c.turn)
  }
  /** Reads the conversation again after the wait, because a person may have stepped in while the assistant was thinking. */
  private async answer(id: string, turn: number) {
    const key = `${id}/${turn}`
    if (this.busy.has(key)) return
    this.busy.add(key)
    await this.pause(this.wait)
    this.busy.delete(key)
    const s = this.read(), c = s.chats.find((x) => x.id === id)
    if (!c || c.turn !== turn || c.handler !== 'bot' || c.messages[c.messages.length - 1]?.who !== 'guest') return
    const t = this.tools(s, c), a = think(c.messages, t)
    this.add(c, 'bot', safe(a, t) ? a.text : 'I’d rather not guess at that. I have asked the team to answer you here.', a.card)
    if (a.person || !safe(a, t)) c.waiting = true
    if (a.gap) s.gaps.unshift({ id: crypto.randomUUID(), question: a.gap, chat: id, at: this.now().toISOString() })
    this.write(s)
  }
  async look(chat: string, ask: Ask) {
    if (!goodAsk(ask, this.today())) throw new Refused({ why: 'dates' })
    const s = this.read(), c = this.open(s, chat)
    this.add(c, 'guest', `${span(ask)}, ${ask.guests === 1 ? 'just me' : `${count(ask.guests)} of us`}${ask.dog ? ' and a dog' : ''}`); c.turn++
    const a = rooms(ask, this.tools(s, c))
    this.write(s)
    await this.pause()
    const s2 = this.read(), c2 = this.find(s2, chat)
    this.add(c2, 'bot', a.text, a.card); this.write(s2)
  }
  async hold(chat: string, kind: KindId, ask: Ask) {
    await this.pause()
    if (!goodAsk(ask, this.today())) throw new Refused({ why: 'dates' })
    const s = this.read(), c = this.open(s, chat), k = kindOf(kind)
    // One room held at a time: taking another gives the first one back.
    for (const x of s.stays) if (x.chat === chat && x.status === 'held') { if (x.kind === kind && x.arrive === ask.arrive && x.leave === ask.leave && x.guests === ask.guests && x.dog === ask.dog) return x; Object.assign(x, { status: 'cancelled', because: 'swap', until: null }) }
    const all = [...s.stays, ...others(ask.arrive, ask.leave)], room = k.rooms.find((r) => !all.some((x) => x.room === r && x.status !== 'cancelled' && x.arrive < ask.leave && ask.arrive < x.leave))
    if (!room || k.sleeps < ask.guests || (ask.dog && !k.dogs)) throw new Refused({ why: 'gone' })
    const id = crypto.randomUUID()
    const stay: Stay = { id, ref: refOf(mix(id)), kind, room, arrive: ask.arrive, leave: ask.leave, guests: ask.guests, dog: ask.dog, total: priceOf(kind, ask), status: 'held', until: new Date(+this.now() + HOLD_MINUTES * 6e4).toISOString(), because: null, name: '', email: '', phone: '', chat }
    s.stays.push(stay); c.turn++
    this.add(c, 'guest', `${k.name}, please`)
    this.add(c, 'bot', `Room ${room} is held for you for ten minutes. Who is it for?`, { type: 'stay', id })
    this.write(s)
    return stay
  }
  async book(id: string, g: Guest) {
    await this.pause()
    const s = this.read(), x = s.stays.find((y) => y.id === id)
    if (!x) throw new Refused({ why: 'missing' })
    if (x.status === 'booked') return x
    if (x.status === 'cancelled') { this.write(s); throw new Refused({ why: 'lapsed' }) }
    if (!g.name.trim() || !goodEmail(g.email) || !goodPhone(g.phone)) throw new Refused({ why: 'details' })
    Object.assign(x, { status: 'booked', until: null, name: g.name.trim(), email: g.email.trim().toLowerCase(), phone: g.phone.trim() })
    const c = s.chats.find((y) => y.id === x.chat)
    if (c) { c.name = x.name; this.add(c, 'bot', `That’s everything, ${x.name.split(' ')[0]}. We’ll see you on ${long(x.arrive)}, any time from 3 pm.`) }
    this.write(s)
    return x
  }
  async cancel(ref: string, email: string) {
    await this.pause()
    const s = this.read(), x = s.stays.find((y) => y.ref === ref && y.email === email.trim().toLowerCase())
    if (!x) throw new Refused({ why: 'missing' })
    if (x.status === 'cancelled') return x
    if (!canCancel(x, this.now())) throw new Refused({ why: 'late' })
    Object.assign(x, { status: 'cancelled', because: 'guest' })
    this.write(s)
    return x
  }
  async callPerson(chat: string) {
    const s = this.read(), c = this.open(s, chat)
    if (c.waiting || c.handler === 'person') return
    c.waiting = true; c.turn++
    this.add(c, 'desk', awake(this.now()) ? 'You asked for a person. Someone at the desk will answer here.' : 'You asked for a person. The desk opens at 7 am and will answer here.')
    this.write(s)
  }

  async chats() { const s = this.read(); return s.chats.filter((c) => c.messages.length).map((c) => this.full(s, c)) }
  async takeOver(chat: string) { const s = this.read(), c = this.find(s, chat); if (c.handler === 'person') return; Object.assign(c, { handler: 'person', waiting: false, turn: c.turn + 1 }); this.add(c, 'desk', 'Ruth from the desk is here now.'); this.write(s) }
  async handBack(chat: string) { const s = this.read(), c = this.find(s, chat); if (c.handler === 'bot') return; Object.assign(c, { handler: 'bot', waiting: false, turn: c.turn + 1 }); this.add(c, 'desk', 'Ruth has gone. The assistant is back.'); this.write(s) }
  async reply(chat: string, text: string) { const s = this.read(), c = this.find(s, chat); if (!text.trim()) return; if (c.handler === 'bot') throw new Refused({ why: 'missing' }); this.add(c, 'person', text.trim()); this.write(s) }
  async stays(from: string, to: string) { return [...this.read().stays.filter((x) => x.status !== 'cancelled' && x.arrive < to && x.leave > from), ...others(from, to)] }
  async facts() { return this.read().facts }
  async saveFact(f: Fact) { await this.pause(); const s = this.read(), i = s.facts.findIndex((x) => x.id === f.id); if (i < 0) s.facts = [f, ...s.facts]; else s.facts = s.facts.map((x, j) => (j === i ? f : x)); this.write(s) }
  async dropFact(id: string) { const s = this.read(); s.facts = s.facts.filter((f) => f.id !== id); this.write(s) }
  async gaps() { return this.read().gaps }
  async closeGap(id: string) { const s = this.read(); s.gaps = s.gaps.filter((g) => g.id !== id); this.write(s) }
  async signedIn() { return true }
  async signIn() { return true }
}
