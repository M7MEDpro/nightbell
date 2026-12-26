import { createClient, FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js'
import { count, span } from '../lib/words.ts'
import { Refused, type Ask, type Chat, type Desk, type Fact, type Gap, type Guest, type KindId, type Refusal, type Stay } from './types.ts'

export class SupabaseDesk implements Desk {
  readonly demo = false
  private readonly db: SupabaseClient
  private readonly ears = new Set<() => void>()
  constructor(url: string, key: string) {
    this.db = createClient(url, key)
    // Asks again every few seconds while the page is in front, and as soon as it comes back.
    setInterval(() => { if (!document.hidden) this.ring() }, 3000)
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.ring() })
  }
  hear(f: () => void) { this.ears.add(f); return () => { this.ears.delete(f) } }
  private ring() { this.ears.forEach((f) => f()) }
  private async call<T>(fn: string, args?: object, changes = false): Promise<T> {
    const { data, error } = await this.db.rpc(fn, args)
    if (!error) { if (changes) this.ring(); return data as T }
    // The database says why in the hint, as the same shape the page already understands.
    if (error.code === 'P0001' && error.hint) throw new Refused(JSON.parse(error.hint) as Refusal)
    throw new Error(error.message)
  }
  private async porter(body: object) {
    const { error } = await this.db.functions.invoke('porter', { body })
    if (error instanceof FunctionsHttpError && error.context.status === 409) throw new Refused((await error.context.json()) as Refusal)
    if (error) throw error
    this.ring()
  }
  chat(id: string) { return this.call<Chat | null>('chat_json', { p_id: id }) }
  say(chat: string, id: string, text: string) { return this.porter({ chat, id, text }) }
  look(chat: string, ask: Ask) { return this.porter({ chat, id: crypto.randomUUID(), text: `${span(ask)}, ${ask.guests === 1 ? 'just me' : `${count(ask.guests)} of us`}${ask.dog ? ' and a dog' : ''}`, look: ask }) }
  hold(chat: string, kind: KindId, ask: Ask) { return this.call<Stay>('hold_room', { p_chat: chat, p_kind: kind, p_ask: ask }, true) }
  book(stay: string, guest: Guest) { return this.call<Stay>('book_stay', { p_id: stay, p_guest: guest }, true) }
  cancel(ref: string, email: string) { return this.call<Stay>('cancel_stay', { p_ref: ref, p_email: email }, true) }
  callPerson(chat: string) { return this.call<void>('call_person', { p_chat: chat }, true) }
  chats() { return this.call<Chat[]>('all_chats') }
  takeOver(chat: string) { return this.call<void>('take_over', { p_chat: chat }, true) }
  handBack(chat: string) { return this.call<void>('hand_back', { p_chat: chat }, true) }
  reply(chat: string, text: string) { return this.call<void>('team_says', { p_chat: chat, p_text: text }, true) }
  stays(from: string, to: string) { return this.call<Stay[]>('stays_between', { p_from: from, p_to: to }) }
  facts() { return this.call<Fact[]>('all_facts') }
  saveFact(f: Fact) { return this.call<void>('save_fact', { p: f }, true) }
  dropFact(id: string) { return this.call<void>('drop_fact', { p_id: id }, true) }
  gaps() { return this.call<Gap[]>('all_gaps') }
  closeGap(id: string) { return this.call<void>('close_gap', { p_id: id }, true) }
  async signedIn() { return !!(await this.db.auth.getSession()).data.session }
  async signIn(email: string, password: string) { const ok = !(await this.db.auth.signInWithPassword({ email, password })).error; if (ok) this.ring(); return ok }
}
