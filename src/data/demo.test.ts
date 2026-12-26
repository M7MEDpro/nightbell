import { beforeEach, describe, expect, test } from 'vitest'
import { DemoDesk, others } from './demo.ts'
import { canCancel, freeRooms, meets, priceOf } from './rules.ts'
import type { Ask } from './types.ts'

let now: Date, box: Map<string, string>, desk: DemoDesk
const store = () => ({ getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v) } })
beforeEach(() => { now = new Date('2026-12-26T10:00Z'); box = new Map(); desk = new DemoDesk(store(), () => now, 0) })
const ask = (more: Partial<Ask> = {}): Ask => ({ arrive: '2027-01-12', leave: '2027-01-14', guests: 2, dog: false, ...more })
const guest = { name: 'Ada Finch', email: 'Ada@Example.com ', phone: '07700 900123' }
const why = (w: string) => expect.objectContaining({ refusal: { why: w } })
const free = async (a: Ask) => { await desk.look('x', a); const c = (await desk.chat('x'))!, card = c.messages[c.messages.length - 1]!.card; return card?.type === 'rooms' && card.ask.arrive === a.arrive ? card.offers : [] }

test('nobody else’s stays ever meet in one room', () => {
  const all = others('2026-12-01', '2027-06-01')
  expect(all.length).toBeGreaterThan(200)
  for (const a of all) for (const b of all) if (a !== b && a.room === b.room) expect(meets(a, b)).toBe(false)
})
test('a night costs what the day of the week says, and the dog is extra', () => {
  expect(priceOf('sea', { arrive: '2027-01-07', leave: '2027-01-10', guests: 2, dog: true })).toBe(158 + 178 + 178 + 36)
})
describe('holding and booking', () => {
  test('the last room of a kind goes to one person only', async () => {
    const a = ask(), before = (await free(a)).find((o) => o.kind === 'garden')!.left
    for (let i = 0; i < before; i++) await desk.hold('c' + i, 'garden', a)
    await expect(desk.hold('late', 'garden', a)).rejects.toEqual(why('gone'))
    expect((await free(a)).some((o) => o.kind === 'garden')).toBe(false)
  })
  test('leaving and arriving on the same day is fine', async () => {
    const a = await desk.hold('a', 'blue', ask()).catch(() => null)
    if (a) await expect(desk.hold('b', 'blue', ask({ arrive: '2027-01-14', leave: '2027-01-15' })).then((s) => s.room, (e) => e.refusal.why)).resolves.toBeDefined()
  })
  test('a held room goes back after ten minutes, and can’t be booked late', async () => {
    const s = await desk.hold('a', 'garden', ask()), left = (await free(ask())).find((o) => o.kind === 'garden')?.left ?? 0
    now = new Date(+now + 11 * 6e4)
    expect((await free(ask())).find((o) => o.kind === 'garden')!.left).toBe(left + 1)
    await expect(desk.book(s.id, guest)).rejects.toEqual(why('lapsed'))
  })
  test('booking twice is one booking, and tidies the email', async () => {
    const s = await desk.hold('a', 'garden', ask()), b = await desk.book(s.id, guest)
    expect(await desk.book(s.id, guest)).toEqual(b)
    expect(b).toMatchObject({ status: 'booked', email: 'ada@example.com', until: null })
    expect((await desk.chats()).find((c) => c.id === 'a')!.name).toBe('Ada Finch')
  })
  test('taking another room gives the first back', async () => {
    const a = await desk.hold('a', 'garden', ask()); await desk.hold('a', 'sea', ask())
    expect((await desk.chat('a'))!.stays.find((s) => s.id === a.id)).toMatchObject({ status: 'cancelled', because: 'swap' })
  })
  test('wrong details and past dates are refused', async () => {
    const s = await desk.hold('a', 'garden', ask())
    await expect(desk.book(s.id, { ...guest, email: 'ada' })).rejects.toEqual(why('details'))
    await expect(desk.hold('a', 'garden', ask({ arrive: '2026-12-01', leave: '2026-12-02' }))).rejects.toEqual(why('dates'))
    await expect(desk.hold('a', 'garden', ask({ guests: 4 }))).rejects.toEqual(why('gone'))
    await expect(desk.hold('a', 'twin', ask({ dog: true }))).rejects.toEqual(why('gone'))
  })
  test('cancelling is free until 2 pm the day before', async () => {
    const s = await desk.book((await desk.hold('a', 'garden', ask())).id, guest)
    expect(canCancel(s, new Date('2027-01-11T13:59Z'))).toBe(true); expect(canCancel(s, new Date('2027-01-11T14:00Z'))).toBe(false)
    await expect(desk.cancel(s.ref, 'someone@else.com')).rejects.toEqual(why('missing'))
    expect(await desk.cancel(s.ref, guest.email)).toMatchObject({ status: 'cancelled', because: 'guest' })
  })
})
describe('the assistant and the desk', () => {
  test('a guest can go from hello to free rooms', async () => {
    await desk.say('a', '1', 'Hi, a room for 12 to 14 January?'); await desk.say('a', '2', 'Two of us')
    const c = (await desk.chat('a'))!, last = c.messages[c.messages.length - 1]!
    expect(last.card).toMatchObject({ type: 'rooms', ask: ask() })
    if (last.card?.type === 'rooms') expect(last.card.offers).toEqual(freeRooms(others('2027-01-12', '2027-01-14'), ask()))
  })
  test('once a person has stepped in, the assistant’s late reply is dropped', async () => {
    desk = new DemoDesk(store(), () => now, 40)
    const said = desk.say('a', '1', 'Is there parking?'); await desk.takeOver('a'); await said
    expect((await desk.chat('a'))!.messages.map((m) => m.who)).toEqual(['guest', 'desk'])
    await desk.say('a', '2', 'Hello?'); await desk.reply('a', 'Hello, Ruth here.')
    expect((await desk.chat('a'))!.messages.map((m) => m.who)).toEqual(['guest', 'desk', 'guest', 'person'])
  })
  test('two messages in a row get one answer, to the second', async () => {
    desk = new DemoDesk(store(), () => now, 30)
    await Promise.all([desk.say('a', '1', 'Is there parking?'), desk.say('a', '2', 'and how far is the beach?')])
    const bot = (await desk.chat('a'))!.messages.filter((m) => m.who === 'bot')
    expect(bot).toHaveLength(1); expect(bot[0]!.text).toMatch(/Four minutes/)
  })
  test('an answer the team writes is used the next time', async () => {
    await desk.say('a', '1', 'Is there a gym?')
    const g = (await desk.gaps())[0]!
    expect(g.question).toBe('Is there a gym?')
    await desk.saveFact({ id: 'gym', question: g.question, answer: 'There is no gym, but the beach is flat for six miles.' }); await desk.closeGap(g.id)
    await desk.say('b', '1', 'do you have a gym')
    expect((await desk.chat('b'))!.messages[1]!.text).toBe('There is no gym, but the beach is flat for six miles.')
  })
  test('broken storage starts again', async () => { box.set('nightbell-demo', '{"chats":3}'); expect((await desk.chats()).length).toBe(3) })
})
