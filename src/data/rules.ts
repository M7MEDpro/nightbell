import { DOG, KINDS, kindOf } from './hotel.ts'
import type { Ask, Kind, KindId, Offer, Stay } from './types.ts'

export const HOLD_MINUTES = 10
export const LONGEST = 14
export const AHEAD = 365

const at = (day: string) => new Date(day + 'T12:00Z')
export const addDays = (day: string, n: number) => { const d = at(day); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const weekday = (day: string) => at(day).getUTCDay()
export const nights = (a: { arrive: string; leave: string }) => Math.round((+at(a.leave) - +at(a.arrive)) / 864e5)
export const eachNight = (a: { arrive: string; leave: string }) => Array.from({ length: Math.max(0, nights(a)) }, (_, i) => addDays(a.arrive, i))

const clock = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** The day and the time at the hotel, wherever the guest is. */
export function hotelNow(now = new Date()) {
  const p = Object.fromEntries(clock.formatToParts(now).map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, at: `${p.hour}:${p.minute}` }
}
/** Somebody is at the desk from 7 am to 10 pm. */
export const awake = (now = new Date()) => { const t = hotelNow(now).at; return t >= '07:00' && t < '22:00' }

export const nightly = (k: Kind, day: string) => ([5, 6].includes(weekday(day)) ? k.weekend : k.price)
export const priceOf = (kind: KindId, a: Ask) => eachNight(a).reduce((n, d) => n + nightly(kindOf(kind), d) + (a.dog ? DOG : 0), 0)

export const goodAsk = (a: Ask, today: string) => /^\d{4}-\d\d-\d\d$/.test(a.arrive) && /^\d{4}-\d\d-\d\d$/.test(a.leave) && a.arrive >= today && a.leave > a.arrive && nights(a) <= LONGEST && a.leave <= addDays(today, AHEAD) && a.guests >= 1 && a.guests <= 4
export const goodEmail = (s: string) => /^\S+@\S+\.\S{2,}$/.test(s.trim())
export const goodPhone = (s: string) => s.replace(/\D/g, '').length >= 9

/** A stay that has the room, on this night or any other. Leaving and arriving on the same day don't meet. */
export const meets = (s: Stay, a: { arrive: string; leave: string }) => s.status !== 'cancelled' && s.arrive < a.leave && a.arrive < s.leave
export const fits = (k: Kind, a: Ask) => k.sleeps >= a.guests && (!a.dog || k.dogs)
export function freeRooms(stays: Stay[], a: Ask): Offer[] {
  const taken = new Set(stays.filter((s) => meets(s, a)).map((s) => s.room))
  return KINDS.filter((k) => fits(k, a)).map((k) => ({ kind: k.id, total: priceOf(k.id, a), left: k.rooms.filter((r) => !taken.has(r)).length })).filter((o) => o.left).sort((x, y) => x.total - y.total)
}
/** Free until 2 pm the day before. */
export const canCancel = (s: { arrive: string }, now = new Date()) => { const t = hotelNow(now); return `${t.day} ${t.at}` < `${addDays(s.arrive, -1)} 14:00` }
