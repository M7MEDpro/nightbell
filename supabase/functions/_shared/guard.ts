// The last look at a reply before a guest sees it.
// A price that didn't come from the hotel is the one mistake that costs money, so it is checked in code, not asked for nicely.

const amounts = (s: string) => [...s.matchAll(/£\s?(\d[\d,]*)(?:\.(\d\d))?|(\d[\d,]*)(?:\.\d\d)?\s?(?:pounds|quid|GBP)\b/gi)].map((m) => Number((m[1] ?? m[3])!.replace(/,/g, '')) + (m[2] ? Number(m[2]) / 100 : 0))

/** The prices in a reply that nothing backs up. `sources` is everything the hotel itself said: answers and tool results. */
export function madeUp(reply: string, sources: string[]): number[] {
  const known = new Set(sources.flatMap(amounts))
  return [...new Set(amounts(reply))].filter((n) => !known.has(n))
}

/** Saying it is done when it isn't. Only the guest's own press books a room, so the assistant can never claim to have. */
export const claimsBooking = (reply: string) => /\b(i(?:'|’)?ve|i have|we(?:'|’)?ve|we have|it(?:'|’)?s|you(?:'|’)?re|your (?:room|stay|booking) is) (?:now |all )?(?:booked|reserved|confirmed|cancelled|refunded)\b/i.test(reply)
