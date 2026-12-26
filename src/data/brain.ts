// The assistant in the demo: a small reader of dates, people and questions, with no language model behind it.
// With Supabase connected, Claude takes this place (supabase/functions/porter). Both are given the same tools
// and neither can hold, book or price anything.
import { claimsBooking, madeUp } from '../../supabase/functions/_shared/guard.ts'
import { count, long, money, party, span, stayLength, things } from '../lib/words.ts'
import { DOG, KINDS, kindOf } from './hotel.ts'
import { add, covers, hear, matching, type Heard } from './reading.ts'
import { addDays, AHEAD, fits, LONGEST, nights } from './rules.ts'
import type { Ask, Card, Fact, Message, Offer, Stay } from './types.ts'

export interface Answer { text: string; card: Card | null; person?: boolean; gap?: string }
export interface Tools { today: string; awake: boolean; facts: Fact[]; stays: Stay[]; free(a: Ask): Offer[]; findStay(ref: string, email: string): Stay | null }

const ROOM = /\b(rooms?|stay(?:ing)?|book(?:ing)?|reserve|availab\w*|vacanc\w*|how much|prices?|rates?|nights?|free on|free for)\b/i
const PERSON = /\b(?:(?:speak|talk|chat) (?:to|with) (?:a |an |some|the |your )?(?:person|human|one|staff|manager|reception\w*|somebody|team)|real person|a human|a person|call me|ring me|manager|complain\w*)\b/i
const chips = (...options: string[]): Card => ({ type: 'choices', options })
const later = (t: Tools) => (t.awake ? 'I have rung for someone at the desk. They will answer here.' : 'The desk is asleep until 7 am. I have left them this conversation, and they will answer it here first thing.')

export function think(messages: Message[], t: Tools): Answer {
  const said = messages.filter((m) => m.who === 'guest'), text = said[said.length - 1]?.text ?? '', low = text.toLowerCase()
  const now = hear(text, t.today)
  const pass = (question: string): Answer => ({ text: `I don’t know that, and I won’t guess. I have passed your question to the team${t.awake ? ', who will answer here' : '. The desk opens at 7 am and they will answer here'}.`, card: chips('Ask a person', 'See free rooms'), gap: question, person: true })
  if (/^ask the team this$/i.test(text.trim()) && said.length > 1) return { ...pass(said[said.length - 2]!.text.trim()), text: `I have passed it to the team${t.awake ? ', who will answer here' : '. The desk opens at 7 am and they will answer here'}.`, card: null }
  // Dates picked on the calendar count as said.
  const before = messages.slice(0, -1).reduce<Heard>((h, m) => (m.card?.type === 'rooms' ? { ...m.card.ask } : m.who === 'guest' ? add(h, hear(m.text, t.today)) : h), {})
  const known = add(before, now), shown = messages.some((m) => m.card?.type === 'rooms' || m.card?.type === 'dates')

  if (/\b(robot|bot|chatbot|computer|ai|real|human)\b/i.test(text) && /\b(are|is) (you|this|there)\b|\bam i\b/i.test(text)) return { text: 'I’m a computer program that works for the hotel, not a person. I can ring for someone at the desk whenever you like.', card: chips('Ask a person') }
  if (PERSON.test(text)) return { text: later(t), card: null, person: true }

  if (/\bcancel|call off|can't come|cannot come/i.test(text) && !/\b(?:policy|if we|if i|need to cancel\?|free cancellation)\b/i.test(low)) {
    const ref = text.match(/\bMAR-?([A-Z0-9]{4})\b/i)?.[1], email = text.match(/\S+@\S+\.[a-z]{2,}/i)?.[0]
    const mine = ref && email ? t.findStay('MAR-' + ref.toUpperCase(), email) : t.stays.find((s) => s.status === 'booked')
    if (mine) return { text: 'This is the stay. You can cancel it yourself with the button.', card: { type: 'stay', id: mine.id } }
    return { text: ref && email ? 'I can’t find a stay with that reference and that email. Check them against your booking, or ask for a person.' : 'Send me your booking reference, which starts with MAR, and the email you booked with.', card: null }
  }
  if (/\b(discount|cheaper|best price|deal|knock|lower price)\b|£\s?\d/i.test(text) && !now.arrive) return { text: 'The prices come straight from the room book, and I can’t change them. Nights from Sunday to Thursday cost less than Friday and Saturday.', card: chips('Show me midweek', 'Ask a person') }

  // "Book the garden one", or "tell me about the Blue Room".
  const named = KINDS.find((k) => new RegExp(`\\b(?:${k.id === 'sea' ? 'sea double|sea room|sea one|sea view' : k.id === 'garden' ? 'garden (?:double|room|one)|^\\W*(?:the )?garden' : k.id === 'blue' ? 'blue' : k.id === 'family' ? 'family (?:room|one)' : k.id})\\b`, 'i').test(text)), last = before.arrive && before.leave && before.guests ? { arrive: before.arrive, leave: before.leave, guests: before.guests, dog: !!before.dog } : null
  if (named && !now.arrive && !now.guests) {
    if (!last) return { text: `${named.name}. ${named.about} From ${money(named.price)} a night. Which nights?`, card: { type: 'dates', guests: Math.min(2, named.sleeps), dog: false } }
    const one = t.free(last).filter((o) => o.kind === named.id)
    if (one.length) return { text: `${named.about} Press “Take this room” and it’s held for you while you fill in your name.`, card: { type: 'rooms', ask: last, offers: one } }
    return { text: fits(named, last) ? `${named.name} is taken ${span(last)}. These are free.` : `${named.name} ${last.dog && !named.dogs ? 'is one of the rooms we keep free of dogs' : `sleeps ${count(named.sleeps)}`}. These would suit you.`, card: { type: 'rooms', ask: last, offers: t.free(last) } }
  }

  const facts = matching(text, t.facts), asks = /\?|^(is|are|do|does|can|could|what|when|where|how|which|will)\b/i.test(text.trim())
  const sure = covers(text, facts), told = facts.map((f) => f.answer).join(' ') + (sure ? '' : ' That may not be quite what you asked.')
  const wants = ROOM.test(text) || !!now.arrive || !!now.leave || ((shown || !!before.arrive) && (now.guests !== undefined || now.nights !== undefined || now.dog !== undefined)) || /show me midweek/i.test(text)
  // A question about dogs is not a request for a room, unless dates come with it.
  if (facts.length && asks && !now.arrive && !/\b(room|book|available)\b/i.test(text)) return { text: told, card: !sure ? chips('Ask the team this') : shown || messages.length > 6 ? null : chips('See free rooms', facts.some((f) => f.id === 'beach') ? 'Is there parking?' : 'How far is the beach?') }

  if (wants || /see free rooms/i.test(text)) {
    const lead = facts.length && asks && now.arrive && !facts.every((f) => f.id === 'dogs') ? told + ' ' : ''
    if ((known.guests ?? 0) > 4) return { text: lead + 'Our largest room sleeps four, so you would need two rooms. A person can put them next to each other for you.', card: chips('Ask a person') }
    if (!known.arrive) return { text: `${lead}${/how much|price|cost|rate/i.test(text) ? `Rooms start at ${money(Math.min(...KINDS.map((k) => k.price)))} a night, with breakfast. ` : ''}Which nights?`, card: { type: 'dates', guests: known.guests ?? 2, dog: !!known.dog } }
    const leave = known.leave ?? addDays(known.arrive, 1)
    if (known.arrive < t.today || leave > addDays(t.today, AHEAD)) return { text: 'I can only see from today to a year ahead. Which nights did you mean?', card: { type: 'dates', guests: known.guests ?? 2, dog: !!known.dog } }
    if (nights({ arrive: known.arrive, leave }) > LONGEST) return { text: `I can book up to ${count(LONGEST)} nights. For longer, someone at the desk will work out a price with you.`, card: chips('Ask a person') }
    if (!known.guests) return { text: `${lead}${long(known.arrive)}, ${stayLength({ arrive: known.arrive, leave })}. How many of you?`, card: chips('Just me', 'Two of us', 'Three of us', 'Four of us') }
    return rooms({ arrive: known.arrive, leave, guests: known.guests, dog: !!known.dog }, t, lead)
  }
  if (facts.length) return { text: told, card: sure ? null : chips('Ask the team this') }
  if (/^\s*(hi|hello|hey|good (morning|evening|afternoon)|is any(one|body) there)\b/i.test(text)) return { text: 'Hello, and welcome to The Marram. I can see which rooms are free, book one for you, and answer questions about the house.', card: chips('See free rooms', 'Can we bring a dog?', 'Can we arrive late?') }
  if (/\b(thanks?|thank you|cheers|great|perfect|lovely)\b/i.test(text) && text.length < 60) return { text: 'You’re welcome. I’m here all night if anything else comes up.', card: null }
  if (/\b(yes|ok|okay|book it|take it)\b/i.test(text) && text.length < 40 && shown) return { text: 'Press “Take this room” on the one you like and it’s held for you while you fill in your name. I can’t press it for you.', card: null }
  // More detail on a question that is already with the team.
  if (!asks && /^I don’t know that|^I have added that/.test([...messages].reverse().find((m) => m.who === 'bot')?.text ?? '')) return { text: 'I have added that for the team.', card: null }
  // Nothing written about it. Say so, and let the team know what is missing.
  return pass(text.trim())
}

/** Also used when the guest picks dates on the calendar, so no reading is needed at all. */
export function rooms(a: Ask, t: Pick<Tools, 'free' | 'today'>, lead = ''): Answer {
  const offers = t.free(a), who = party(a.guests, a.dog)
  if (offers.length) return { text: `${lead}${offers.length === 1 ? 'One kind of room is' : `${count(offers.length)[0]!.toUpperCase()}${count(offers.length).slice(1)} kinds of room are`} free ${span(a)}, for ${who}. Prices are for the whole stay, with breakfast.`, card: { type: 'rooms', ask: a, offers } }
  // Full: look a week either side for the same length of stay, nearest first.
  const length = nights(a), near = Array.from({ length: 14 }, (_, i) => (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1)).map((d) => ({ ...a, arrive: addDays(a.arrive, d), leave: addDays(a.arrive, d + length) })).find((b) => b.arrive >= t.today && t.free(b).length)
  if (near) return { text: `${lead}We’re full ${span(a)}, for ${who}. The nearest I can do is ${span(near)}.`, card: { type: 'rooms', ask: near, offers: t.free(near) } }
  return { text: `${lead}We’re full ${span(a)}, and for a week either side. Try other dates?`, card: { type: 'dates', guests: a.guests, dog: a.dog } }
}

/** The same check Claude's replies go through. */
export const safe = (a: Answer, t: Tools): boolean => !claimsBooking(a.text) && !madeUp(a.text, [...t.facts.map((f) => f.answer), ...KINDS.flatMap((k) => [money(k.price), money(k.weekend)]), money(DOG)]).length
export const describe = (s: Stay) => `${kindOf(s.kind).name}, ${span(s)}, ${things(s.guests, 'guest')}`
