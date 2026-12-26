// supabase functions deploy porter --no-verify-jwt
// supabase secrets set ANTHROPIC_API_KEY=...
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { NoReply, porter, type Ask, type Offer, type Reply, type Said } from './porter.ts'

const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' }
const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers })
const env = (k: string) => Deno.env.get(k)!
const claude = new Anthropic({ timeout: 40_000, maxRetries: 1 })
/** As the guest: only what a browser may call. As the assistant: also answering, and nothing that books. */
const guest = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY')), bot = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
async function call<T>(db: typeof guest, fn: string, args: object): Promise<T> {
  const { data, error } = await db.rpc(fn, args)
  if (error) throw Object.assign(new Error(error.message), { hint: error.code === 'P0001' ? error.hint : undefined })
  return data as T
}
const HELD: Reply = { text: 'I can’t answer that just now, so I have asked the team to answer you here.', card: null, person: true, gap: null }

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  const { chat, id, text, look } = (await request.json().catch(() => ({}))) as { chat?: string; id?: string; text?: string; look?: Ask }
  if (typeof chat !== 'string' || typeof id !== 'string' || typeof text !== 'string') return say(400, { why: 'details' })
  try {
    const turn = await call<number | null>(guest, 'guest_says', { p_chat: chat, p_id: id, p_text: text })
    if (turn === null) return say(200, {})
    const answer = (r: Reply) => call(bot, 'bot_says', { p_chat: chat, p_turn: turn, p_text: r.text, p_card: r.card, p_person: r.person, p_gap: r.gap })
    const freeRooms = (ask: Ask) => call<Offer[]>(guest, 'free_rooms', { p: ask })
    if (look) {
      // Nights picked on the calendar need no reading, so nobody waits for a model.
      const offers = await freeRooms(look)
      await answer(offers.length ? { ...HELD, text: 'These are free. Prices are for the whole stay, with breakfast.', card: { type: 'rooms', ask: look, offers }, person: false } : { ...HELD, text: 'We’re full on those nights. Try others?', card: { type: 'dates', guests: look.guests, dog: look.dog }, person: false })
      return say(200, {})
    }
    const [c, facts, kinds] = await Promise.all([call<{ handler: string; messages: Said[] }>(guest, 'chat_json', { p_id: chat }), bot.from('facts').select('question, answer').order('id'), bot.from('kinds').select('*').order('price')])
    if (c.handler === 'person') return say(200, {})
    const now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London', dateStyle: 'short', timeStyle: 'short' }).format(new Date()), at = now.slice(11)
    try {
      await answer(await porter(claude, { today: now.slice(0, 10), awake: at >= '07:00' && at < '22:00', said: c.messages, facts: facts.data ?? [], kinds: kinds.data ?? [], freeRooms, linkStay: (ref, email) => call(bot, 'link_stay', { p_chat: chat, p_ref: ref, p_email: email }) }))
    } catch (e) {
      // Whatever went wrong, the guest is not left looking at three dots.
      if (e instanceof NoReply) console.error('no usable reply:', e.message)
      else if (e instanceof Anthropic.RateLimitError) console.error('rate limited')
      else if (e instanceof Anthropic.APIError) console.error('api error', e.status, e.requestID)
      else console.error(e)
      await answer(HELD)
    }
    return say(200, {})
  } catch (e) {
    const hint = (e as { hint?: string }).hint
    if (hint) return say(409, JSON.parse(hint))
    console.error(e)
    return say(500, { why: 'missing' })
  }
})
