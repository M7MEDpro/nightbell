import { describe, expect, test } from 'vitest'
import { claimsBooking, madeUp } from '../../supabase/functions/_shared/guard.ts'
import { think, type Tools } from './brain.ts'
import { FACTS } from './hotel.ts'
import { add, hear, matching } from './reading.ts'
import type { Card, Message } from './types.ts'

const today = '2026-12-26' // a Saturday
const tools: Tools = { today, awake: true, facts: FACTS, stays: [], free: (a) => (a.arrive === '2027-01-01' ? [] : [{ kind: 'garden', total: 130, left: 2 }]), findStay: () => null }
const talk = (...lines: (string | [string, Card])[]): Message[] => lines.map((l, i) => ({ id: String(i), who: i % 2 ? 'bot' : 'guest', text: typeof l === 'string' ? l : l[0], card: typeof l === 'string' ? null : l[1], at: '' }))
const ask = (...l: (string | [string, Card])[]) => think(talk(...l), tools)

describe('reading what a guest means', () => {
  test.each([
    ['a room for tomorrow, two of us and a dog', { arrive: '2026-12-27', guests: 2, dog: true }],
    ['12 to 14 January for 2 adults and 1 child', { arrive: '2027-01-12', leave: '2027-01-14', guests: 3 }],
    ['3rd-5th of march', { arrive: '2027-03-03', leave: '2027-03-05' }],
    ['January 9 for three nights', { arrive: '2027-01-09', nights: 3 }],
    ['friday to sunday, me and my wife', { arrive: '2027-01-01', leave: '2027-01-03', guests: 2 }],
    ['next weekend for a family of four', { arrive: '2027-01-01', leave: '2027-01-03', guests: 4 }],
    ['tonight, just me', { arrive: '2026-12-26', guests: 1 }],
    ['31 February', {}],
    ['28 December until 2 January', { arrive: '2026-12-28', leave: '2027-01-02' }],
    ['a table for two nights', { nights: 2 }],
  ])('%s', (text, want) => expect(hear(text, today)).toEqual(want))
  test('a later message changes the earlier one', () => {
    expect(add({ arrive: '2027-01-01', leave: '2027-01-03', guests: 2 }, hear('what about the 9 January', today))).toMatchObject({ arrive: '2027-01-09', leave: '2027-01-11', guests: 2 })
    expect(add({ arrive: '2027-01-01', leave: '2027-01-03' }, hear('make it three nights', today)).leave).toBe('2027-01-04')
  })
})
describe('finding the written answer', () => {
  test.each([
    ['What time can we check in?', 'check-in'], ['when is check out', 'check-out'], ['is there wi-fi?', 'wifi'], ['Can I park my car?', 'parking'], ['are pets allowed', 'dogs'], ['Do you have wheelchair access?', 'access'],
    ['is breakfast vegan?', 'breakfast'], ['Can we get dinner?', 'dinner'], ['how far is the sea?', 'beach'], ['do I need to pay a deposit?', 'pay'], ['Our train is late, can we arrive after midnight?', 'late'], ['do you have a cot for a baby', 'children'],
  ])('%s', (text, id) => expect(matching(text, FACTS).map((f) => f.id)).toContain(id))
  test.each(['Is there a gym?', 'Do you sell surfboards?', 'What is the capital of France?'])('nothing for: %s', (t) => expect(matching(t, FACTS)).toEqual([]))
})
describe('the assistant', () => {
  test('asks for what is missing, one thing at a time', () => {
    expect(ask('Do you have a room?').card?.type).toBe('dates')
    expect(ask('Do you have a room tomorrow?').text).toMatch(/how many of you/i)
    expect(ask('Do you have a room tomorrow?', 'How many?', 'Two of us').card).toMatchObject({ type: 'rooms', ask: { arrive: '2026-12-27', leave: '2026-12-28', guests: 2, dog: false } })
  })
  test('answers from what the team wrote, word for word', () => expect(ask('How far is the beach?').text).toBe(FACTS.find((f) => f.id === 'beach')!.answer))
  test('says when it does not know, and passes the question on', () => { const a = ask('Is there a gym?'); expect(a).toMatchObject({ gap: 'Is there a gym?', person: true }); expect(a.text).toMatch(/won’t guess/) })
  test('offers the nearest nights when full', () => { const a = ask('1 January, two of us'); expect(a.text).toMatch(/full Fri 1/); expect(a.card).toMatchObject({ type: 'rooms', ask: { arrive: '2027-01-02' } }) })
  test('calls a person when asked', () => expect(ask('Can I speak to a person?').person).toBe(true))
  test('does not haggle', () => expect(ask('can you do it for £50?').text).toMatch(/can’t change them/))
  test('five people need two rooms', () => expect(ask('tomorrow for 5 people').text).toMatch(/two rooms/))
  test('cancelling needs the reference and the email', () => expect(ask('I want to cancel my booking').text).toMatch(/reference/))
})
describe('the last look at a reply', () => {
  test('a price nobody gave is caught', () => {
    expect(madeUp('That is £95 a night, or £1,240.50 in all.', ['{"total":95}', '£95'])).toEqual([1240.5])
    expect(madeUp('Dogs are £12 a night.', [FACTS.find((f) => f.id === 'dogs')!.answer])).toEqual([])
    expect(madeUp('about 80 pounds', [])).toEqual([80])
  })
  test('so is saying a room is booked', () => {
    expect(claimsBooking('Great, I’ve booked the Twin for you.')).toBe(true)
    expect(claimsBooking('Your room is confirmed!')).toBe(true)
    expect(claimsBooking('Press “Take this room” to book it.')).toBe(false)
  })
})
test('an answer that only touches the question says so, and can be passed on', () => {
  const a = ask('Do you have an electric car charger?')
  expect(a.text).toMatch(/may not be quite what you asked/); expect(a.gap).toBeUndefined()
  expect(ask('Do you have an electric car charger?', 'x', 'Ask the team this')).toMatchObject({ gap: 'Do you have an electric car charger?', person: true })
})
test('a question about the garden is not a question about the Garden double', () => {
  expect(ask('Can we get married in the garden?').card?.type).not.toBe('rooms')
})
