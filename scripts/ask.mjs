// Talk to the demo's assistant from the terminal: node scripts/ask.mjs "a room for tomorrow" "two of us"
import { DemoDesk } from '../src/data/demo.ts'
const box = new Map(), desk = new DemoDesk({ getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }, undefined, 0)
for (const [i, line] of process.argv.slice(2).entries()) await desk.say('me', String(i), line)
for (const m of (await desk.chat('me'))?.messages ?? []) console.log(`${m.who.padEnd(6)} ${m.text}${m.card ? `\n       [${m.card.type}${m.card.type === 'rooms' ? ': ' + m.card.offers.map((o) => `${o.kind} £${o.total}`).join(', ') : m.card.type === 'choices' ? ': ' + m.card.options.join(' / ') : ''}]` : ''}`)
