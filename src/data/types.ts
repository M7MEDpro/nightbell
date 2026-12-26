export type KindId = 'snug' | 'garden' | 'twin' | 'sea' | 'blue' | 'family'

/** Money is in whole pounds. `price` is a night from Sunday to Thursday, `weekend` is Friday and Saturday. */
export interface Kind { id: KindId; name: string; line: string; about: string; price: number; weekend: number; sleeps: number; dogs: boolean; rooms: number[] }
export interface Ask { arrive: string; leave: string; guests: number; dog: boolean }
export interface Offer { kind: KindId; total: number; left: number }
export type StayStatus = 'held' | 'booked' | 'cancelled'
export interface Stay extends Ask {
  id: string; ref: string; kind: KindId; room: number; total: number; status: StayStatus
  /** When a held room goes back, if nobody finishes booking it. */
  until: string | null
  because: 'guest' | 'lapsed' | 'swap' | null
  name: string; email: string; phone: string; chat: string | null
}
export interface Guest { name: string; email: string; phone: string }

export type Card =
  | { type: 'dates'; guests: number; dog: boolean }
  | { type: 'rooms'; ask: Ask; offers: Offer[] }
  | { type: 'stay'; id: string }
  | { type: 'choices'; options: string[] }
/** `desk` is the hotel's own notice, such as "Ruth joined the chat". */
export interface Message { id: string; who: 'guest' | 'bot' | 'person' | 'desk'; text: string; card: Card | null; at: string }
export interface Chat {
  id: string; name: string; handler: 'bot' | 'person'; waiting: boolean
  /** Goes up each time the guest writes or somebody takes over. A reply to an older turn is refused. */
  turn: number
  messages: Message[]; stays: Stay[]
}
export interface Fact { id: string; question: string; answer: string }
/** Something a guest asked that nobody has written an answer to. */
export interface Gap { id: string; question: string; chat: string; at: string }

export type Refusal = { why: 'gone' | 'lapsed' | 'details' | 'dates' | 'late' | 'missing' | 'many' }
export class Refused extends Error {
  readonly refusal: Refusal
  constructor(refusal: Refusal) { super(refusal.why); this.refusal = refusal }
}

/** Everything the chat and the desk ask for. The demo and Supabase both answer it. */
export interface Desk {
  readonly demo: boolean
  /** Calls back when anything may have changed. */
  hear(f: () => void): () => void
  // The guest
  chat(id: string): Promise<Chat | null>
  say(chat: string, id: string, text: string): Promise<void>
  /** Shows the rooms for dates picked on the calendar, without asking the assistant to read them. */
  look(chat: string, ask: Ask): Promise<void>
  hold(chat: string, kind: KindId, ask: Ask): Promise<Stay>
  book(stay: string, guest: Guest): Promise<Stay>
  cancel(ref: string, email: string): Promise<Stay>
  callPerson(chat: string): Promise<void>
  // The team
  chats(): Promise<Chat[]>
  takeOver(chat: string): Promise<void>
  handBack(chat: string): Promise<void>
  reply(chat: string, text: string): Promise<void>
  stays(from: string, to: string): Promise<Stay[]>
  facts(): Promise<Fact[]>
  saveFact(f: Fact): Promise<void>
  dropFact(id: string): Promise<void>
  gaps(): Promise<Gap[]>
  closeGap(id: string): Promise<void>
  signedIn(): Promise<boolean>
  signIn(email: string, password: string): Promise<boolean>
}
