import { addDays, nights } from '../data/rules.ts'

const pounds = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 })
export const money = (n: number) => pounds.format(n)
const say = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }); return (day: string) => f.format(new Date(day + 'T12:00Z')).replace(',', '') }
export const wk = say({ weekday: 'short' }), num = say({ day: 'numeric' }), month = say({ month: 'long' }), year = say({ year: 'numeric' }), short = say({ weekday: 'short', day: 'numeric', month: 'short' }), long = say({ weekday: 'long', day: 'numeric', month: 'long' })
/** "Sat 27 to Mon 29 December", with the month said twice only when it changes. */
export const span = (a: { arrive: string; leave: string }) => (month(a.arrive) === month(a.leave) ? `${wk(a.arrive)} ${num(a.arrive)}` : `${wk(a.arrive)} ${num(a.arrive)} ${month(a.arrive)}`) + ` to ${wk(a.leave)} ${num(a.leave)} ${month(a.leave)}`
export const things = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
export const stayLength = (a: { arrive: string; leave: string }) => things(nights(a), 'night')
const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
export const count = (n: number) => COUNT[n] ?? String(n)
export const party = (n: number, dog: boolean) => (n === 1 ? 'one person' : `${count(n)} of you`) + (dog ? ' and a dog' : '')
export const nearly = (day: string, today: string) => (day === today ? 'today' : day === addDays(today, 1) ? 'tomorrow' : `on ${long(day)}`)
export const clockTime = (iso: string) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }).format(new Date(iso))
