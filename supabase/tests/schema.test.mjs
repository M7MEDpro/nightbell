import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { addDays, hotelNow, priceOf } from '../../src/data/rules.ts'

const here = (p) => new URL(p, import.meta.url)
const ruth = '00000000-0000-0000-0000-000000000001', stranger = '00000000-0000-0000-0000-000000000002'
let db
const as = (who, sql, params) => db.transaction(async (tx) => {
  await tx.query(`select set_config('request.uid', $1, true)`, [who === 'service' ? '' : (who ?? '')])
  await tx.exec(`set local role ${who === 'service' ? 'service_role' : who ? 'authenticated' : 'anon'}`)
  return (await tx.query(sql, params)).rows
})
const one = async (who, sql, params) => Object.values((await as(who, sql, params))[0])[0]
const refused = (p, why) => assert.rejects(p, (e) => { assert.deepEqual(JSON.parse(e.hint), { why }); return true })
const today = hotelNow().day, guest = { name: 'Ada Finch', email: ' Ada@Example.com', phone: '07700 900123' }
let shift = 20
/** Fresh dates for each test, so none of them meet. */
const ask = (more = {}) => { shift += 5; return { arrive: addDays(today, shift), leave: addDays(today, shift + 2), guests: 2, dog: false, ...more } }
const hold = (kind, a, chat = crypto.randomUUID()) => one(null, 'select hold_room($1, $2, $3)', [chat, kind, a])
const book = (id, g = guest) => one(null, 'select book_stay($1, $2)', [id, g])
const free = (a) => one(null, 'select free_rooms($1)', [a])
const left = async (kind, a) => (await free(a)).find((o) => o.kind === kind)?.left ?? 0
const chat = (id) => one(null, 'select chat_json($1)', [id])
const says = (c, text, id = crypto.randomUUID()) => one(null, 'select guest_says($1, $2, $3)', [c, id, text])
const bot = (c, turn, text, person = false, gap = null) => one('service', 'select bot_says($1, $2, $3, null, $4, $5)', [c, turn, text, person, gap])

before(async () => {
  db = new PGlite({ extensions: { btree_gist } })
  await db.exec(readFileSync(here('auth_stub.sql'), 'utf8'))
  for (const f of readdirSync(here('../migrations')).sort()) await db.exec(readFileSync(here('../migrations/' + f), 'utf8'))
  await db.exec(readFileSync(here('../seed.sql'), 'utf8'))
  await db.query('insert into auth.users (id) values ($1), ($2)', [ruth, stranger])
  await db.query(`insert into team (user_id, name) values ($1, 'Ruth')`, [ruth])
})

test('the database and the page work out the same price', async () => {
  for (const a of [ask(), ask({ dog: true }), { ...ask(), leave: addDays(today, shift + 9) }]) for (const o of await free(a)) assert.equal(o.total, priceOf(o.kind, a))
})
test('only as many guests as there are rooms', async () => {
  const a = ask()
  assert.equal(await left('garden', a), 3)
  const got = await Promise.allSettled(Array.from({ length: 6 }, () => hold('garden', a)))
  assert.equal(got.filter((g) => g.status === 'fulfilled').length, 3)
  assert.deepEqual(new Set(got.filter((g) => g.value).map((g) => g.value.room)), new Set([1, 2, 3]))
  assert.equal(await left('garden', a), 0)
})
test('the constraint holds even if the function is wrong', async () => {
  const s = await hold('blue', ask())
  await assert.rejects(db.query(`insert into stays (ref, kind, room, arrive, leave, guests, dog, total, until) values ('X', 'blue', 6, $1, $2, 1, false, 1, now() + interval '1 hour')`, [s.arrive, s.leave]), /one_stay_a_night/)
})
test('leaving and arriving on the same day is fine', async () => {
  const a = ask(), b = { ...a, arrive: a.leave, leave: addDays(a.leave, 1) }
  await hold('blue', a); assert.equal((await hold('blue', b)).room, 6)
})
test('a held room goes back when the time is up, and can’t be booked late', async () => {
  const a = ask(), s = await hold('blue', a)
  await refused(hold('blue', a), 'gone')
  await db.query(`update stays set until = now() - interval '1 second' where id = $1`, [s.id])
  assert.equal(await left('blue', a), 1)
  await refused(book(s.id), 'lapsed')
  assert.equal((await hold('blue', a)).room, 6)
})
test('booking twice is one booking', async () => {
  const c = crypto.randomUUID(), s = await hold('sea', ask(), c), b = await book(s.id)
  assert.deepEqual([b.status, b.email, b.until], ['booked', 'ada@example.com', null])
  assert.deepEqual(await book(s.id), b)
  assert.equal((await chat(c)).messages.length, 3)
  assert.equal((await chat(c)).name, 'Ada Finch')
})
test('another room gives the first one back', async () => {
  const c = crypto.randomUUID(), a = ask(), s = await hold('sea', a, c); await hold('twin', a, c)
  assert.deepEqual((await chat(c)).stays.find((x) => x.id === s.id).because, 'swap')
  assert.equal(await left('sea', a), 3)
})
test('bad details and bad dates are refused', async () => {
  const s = await hold('sea', ask())
  for (const g of [{ ...guest, email: 'ada' }, { ...guest, name: ' ' }, { ...guest, phone: '12' }, {}]) await refused(book(s.id, g), 'details')
  await refused(hold('sea', { ...ask(), arrive: addDays(today, -1) }), 'dates'); await refused(hold('sea', { arrive: 'soon' }), 'dates')
  await refused(hold('sea', ask({ guests: 4 })), 'gone'); await refused(hold('twin', ask({ dog: true })), 'gone')
  await refused(book(crypto.randomUUID()), 'missing')
})
test('cancelling needs the email, and closes at 2 pm the day before', async () => {
  const s = await book((await hold('sea', ask())).id)
  await refused(one(null, 'select cancel_stay($1, $2)', [s.ref, 'else@example.com']), 'missing')
  assert.equal((await one(null, 'select cancel_stay($1, $2)', [s.ref.toLowerCase(), guest.email])).status, 'cancelled')
  const soon = await book((await hold('snug', { arrive: today, leave: addDays(today, 1), guests: 1, dog: false })).id)
  await refused(one(null, 'select cancel_stay($1, $2)', [soon.ref, guest.email]), 'late')
})
test('a late reply is dropped once a person has stepped in', async () => {
  const c = crypto.randomUUID(), turn = await says(c, 'Is there parking?')
  await one(ruth, 'select take_over($1)', [c])
  assert.equal(await bot(c, turn, 'Parking is free.'), false)
  await one(ruth, 'select team_says($1, $2)', [c, 'Hello, Ruth here.'])
  assert.deepEqual((await chat(c)).messages.map((m) => m.who), ['guest', 'desk', 'person'])
  await one(ruth, 'select hand_back($1)', [c])
  assert.equal(await bot(c, await says(c, 'Thanks'), 'You’re welcome.'), true)
})
test('one turn gets one answer, and an old turn gets none', async () => {
  const c = crypto.randomUUID(), first = await says(c, 'Hello'), second = await says(c, 'Anyone?')
  assert.equal(await bot(c, first, 'Hi'), false); assert.equal(await bot(c, second, 'Hi'), true); assert.equal(await bot(c, second, 'Hi again'), false)
})
test('the same message sent twice is kept once', async () => {
  const c = crypto.randomUUID(), id = crypto.randomUUID()
  assert.equal(await says(c, 'Hello', id), 1); assert.equal(await says(c, 'Hello', id), null)
  assert.equal((await chat(c)).messages.length, 1)
})
test('one page can’t write forever', async () => {
  const c = crypto.randomUUID()
  for (let i = 0; i < 80; i++) await says(c, 'again')
  await refused(says(c, 'again'), 'many')
})
test('an unanswered question reaches the team', async () => {
  const c = crypto.randomUUID()
  await bot(c, await says(c, 'Is there a gym?'), 'I don’t know that.', true, 'Is there a gym?')
  assert.equal((await chat(c)).waiting, true)
  const g = (await one(ruth, 'select all_gaps()'))[0]
  assert.equal(g.question, 'Is there a gym?')
  await one(ruth, 'select save_fact($1)', [{ id: 'gym', question: g.question, answer: 'There is no gym.' }]); await one(ruth, 'select close_gap($1)', [g.id])
  assert.equal((await one(ruth, 'select all_facts()'))[0].id, 'gym')
})
test('nobody else can see or do any of it', async () => {
  for (const who of [null, stranger]) for (const sql of ['select all_chats()', `select stays_between('${today}', '${today}')`, 'select all_facts()', 'select all_gaps()', `select take_over('${ruth}')`, `select team_says('${ruth}', 'x')`, `select drop_fact('wifi')`]) await assert.rejects(as(who, sql), /permission denied|team only/, sql)
  for (const who of [null, ruth]) for (const sql of [`select bot_says('${ruth}', 1, 'x', null, false, null)`, `select link_stay('${ruth}', 'a', 'b')`]) await assert.rejects(as(who, sql), /permission denied/)
  for (const who of [null, stranger, ruth]) for (const t of ['stays', 'messages', 'chats', 'facts', 'team']) await assert.rejects(as(who, `select * from ${t}`), /permission denied/)
})
