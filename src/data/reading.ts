import { addDays, weekday } from './rules.ts'
import type { Fact } from './types.ts'

/** What a guest has told us so far. Anything still missing is asked for, never assumed. */
export interface Heard { arrive?: string; leave?: string; nights?: number; guests?: number; dog?: boolean }

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const NUMBER: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, couple: 2 }
const N = '(\\d{1,2}|an?|one|two|three|four|five|six|seven)'
const numberOf = (s: string) => NUMBER[s] ?? Number(s)

/** The next time that date comes round, from today on. */
function dated(d: number, m: string, today: string) {
  const mm = MONTHS.indexOf(m.slice(0, 3)) + 1, year = Number(today.slice(0, 4))
  for (const y of [year, year + 1]) {
    const day = `${y}-${String(mm).padStart(2, '0')}-${String(d).padStart(2, '0')}`, real = new Date(day + 'T12:00Z')
    if (!Number.isNaN(+real) && real.toISOString().startsWith(day) && day >= today) return day
  }
  return undefined
}
const nextDay = (name: string, today: string, after = today) => { const want = DAYS.findIndex((d) => d.startsWith(name.slice(0, 3))); return addDays(after, (want - weekday(after) + 7) % 7 || 7) }

function dates(t: string, today: string): Heard {
  const nights = t.match(new RegExp(`\\b${N}\\s+nights?\\b`))?.[1] ?? (/\b(?:a )?couple of nights\b/.test(t) ? 'couple' : /\b(?:a|for the) week\b/.test(t) ? 'seven' : undefined)
  const out: Heard = nights ? { nights: numberOf(nights) } : {}
  const th = '(?:st|nd|rd|th)?', to = '\\s*(?:-|–|to|until|till|and)\\s*(?:the\\s+)?'
  let m = t.match(new RegExp(`\\b(\\d{1,2})${th}${to}(\\d{1,2})${th}\\s+(?:of\\s+)?${MONTH}\\b`))
  if (m) { const a = dated(+m[1]!, m[3]!, today), b = dated(+m[2]!, m[3]!, today); if (a && b && b > a) return { arrive: a, leave: b } }
  const single = [...t.matchAll(new RegExp(`\\b(\\d{1,2})${th}\\s+(?:of\\s+)?${MONTH}\\b|\\b${MONTH}\\s+(\\d{1,2})${th}\\b`, 'g'))].map((x) => dated(+(x[1] ?? x[4])!, (x[2] ?? x[3])!, today)).filter((d): d is string => !!d)
  if (single.length > 1 && single[1]! > single[0]!) return { arrive: single[0]!, leave: single[1]! }
  if (single[0]) return { ...out, arrive: single[0] }
  if (/\bweekend\b/.test(t)) { const fri = [0, 6].includes(weekday(today)) && !/next/.test(t) ? addDays(today, (5 - weekday(today) + 7) % 7) : nextDay('friday', today); return { arrive: fri, leave: addDays(fri, out.nights ?? 2) } }
  m = t.match(/\b(sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?\s*(?:-|–|to|until|till)\s*(sun|mon|tues?|wed(?:nes)?|thur?s?|fri|sat(?:ur)?)(?:day)?\b/)
  if (m) { const a = nextDay(m[1]!, today); return { arrive: a, leave: nextDay(m[2]!, today, a) } }
  if (/\bday after tomorrow\b/.test(t)) return { ...out, arrive: addDays(today, 2) }
  if (/\btomorrow\b/.test(t)) return { ...out, arrive: addDays(today, 1) }
  if (/\b(tonight|today|this evening)\b/.test(t)) return { ...out, arrive: today }
  m = t.match(/\b(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/)
  if (m) return { ...out, arrive: nextDay(m[2]!, today) }
  return out
}

function people(t: string): number | undefined {
  if (/\b(just me|only me|myself|on my own|by myself|for one|solo|single person)\b/.test(t)) return 1
  const kids = t.match(new RegExp(`\\b${N}\\s+(?:kids?|children|child|teenagers?)\\b`))?.[1], adults = t.match(new RegExp(`\\b${N}\\s+(?:adults?|grown-ups?)\\b`))?.[1]
  if (adults) return numberOf(adults) + (kids ? numberOf(kids) : 0)
  const m = t.match(new RegExp(`\\b(?:family|party|group) of ${N}\\b`)) ?? t.match(new RegExp(`\\b${N} of us\\b`)) ?? t.match(new RegExp(`\\b${N}\\s+(?:people|guests|persons)\\b`)) ?? t.match(/\bfor (two|three|four|[2-4])\b(?!\s*nights?)/) ?? t.match(/^(one|two|three|four|[1-4])[.!]?$/)
  if (m) return numberOf(m[1]!)
  if (/\b(me and my|my|with my) (wife|husband|partner|girlfriend|boyfriend|friend|mum|dad|sister|brother)\b/.test(t)) return 2 + (kids ? numberOf(kids) : 0)
  return undefined
}

const DOG = /\b(dogs?|pup(?:py)?|spaniel|labrador|terrier|collie|whippet)\b/
export function hear(text: string, today: string): Heard {
  const t = text.toLowerCase().replace(/[’‘]/g, "'"), g = people(t)
  return { ...dates(t, today), ...(g ? { guests: g } : {}), ...(DOG.test(t) ? { dog: !/\b(no|without (?:a|the|our)?) ?dog/.test(t) } : {}) }
}
/** A later message changes what an earlier one said. New dates drop the old ones completely. */
export function add(a: Heard, b: Heard): Heard {
  const c = { ...a, ...b }
  if (b.arrive && !b.leave) { delete c.leave; if (!b.nights) { const was = a.nights ?? (a.arrive && a.leave ? Math.round((+new Date(a.leave) - +new Date(a.arrive)) / 864e5) : undefined); if (was) c.nights = was } }
  if (b.nights && !b.leave) delete c.leave
  if (c.arrive && !c.leave && c.nights) c.leave = addDays(c.arrive, c.nights)
  return c
}

const SAME: Record<string, string> = { pet: 'dog', puppy: 'dog', car: 'park', wheelchair: 'step', stair: 'step', disabled: 'step', accessible: 'step', lift: 'step', kid: 'child', baby: 'child', cot: 'child', children: 'child', internet: 'wifi', 'wi-fi': 'wifi', sea: 'beach', food: 'dinner', restaurant: 'dinner', eat: 'dinner', evening: 'dinner', station: 'train', taxi: 'train', refund: 'cancel', deposit: 'pay', card: 'pay', cash: 'pay', arrival: 'check-in', arrive: 'check-in', leave: 'check-out', midnight: 'late', vegan: 'breakfast', 'gluten-free': 'breakfast' }
const DULL = new Set('a an the is are do does did you your we our us i my me it to of for at in on and or if can could would will what when where how there have has be with any some from that this need want please like get much many time free room rooms night nights hotel stay'.split(' '))
const strip = (w: string) => w.replace(/(?:ings?|ers?|ed|es|s|e)$/, (e) => (w.length - e.length > 2 ? '' : e))
const stem = (w: string) => strip(SAME[w] ?? SAME[w.replace(/s$/, '')] ?? w)
export function wordsOf(text: string) {
  const t = text.toLowerCase().replace(/[’‘]/g, "'").replace(/check(?:ing)?[ -](in|out)/g, 'check-$1')
  return new Set((t.match(/[a-z][a-z-]*/g) ?? []).filter((w) => !DULL.has(w)).map(stem))
}
/** The written answers that fit a message: the best one, then the best for whatever it left unanswered. */
export function matching(text: string, facts: Fact[]): Fact[] {
  const asked = wordsOf(text), all = facts.map((f) => ({ f, q: wordsOf(f.question), a: wordsOf(f.answer) })), found: Fact[] = []
  while (asked.size && found.length < 2) {
    let best = { n: 0, at: -1 }
    all.forEach(({ f, q, a }, at) => {
      if (found.includes(f)) return
      const hit = [...q].filter((w) => asked.has(w)).length
      // A word in the question counts for more than one in the answer, and a rare word for more than a common one.
      const n = [...asked].reduce((n, w) => n + (q.has(w) ? 3 / Math.sqrt(all.filter((x) => x.q.has(w)).length) : a.has(w) ? 0.8 : 0), 0) * (0.6 + (0.4 * hit) / (q.size || 1))
      if (n > best.n) best = { n, at }
    })
    if (best.n < (found.length ? 1.6 : 0.9)) break
    const { f, q, a } = all[best.at]!
    found.push(f)
    for (const w of [...q, ...a]) asked.delete(w)
  }
  return found
}
/** Whether most of what was asked is in those answers, or only a word of it. "Is there a car charger?" is not about parking. */
export const covers = (text: string, found: Fact[]) => { const asked = [...wordsOf(text)], known = new Set(found.flatMap((f) => [...wordsOf(f.question), ...wordsOf(f.answer)])); return asked.filter((w) => known.has(w)).length * 2 >= asked.length }
