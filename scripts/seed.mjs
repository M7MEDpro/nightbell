// Writes supabase/seed.sql from the same lists the demo uses. node scripts/seed.mjs
import { writeFileSync } from 'node:fs'
import { FACTS, KINDS } from '../src/data/hotel.ts'
const q = (v) => (typeof v === 'string' ? `'${v.replaceAll("'", "''")}'` : String(v)), row = (l) => `  (${l.map(q).join(', ')})`
writeFileSync('supabase/seed.sql', `-- Made by scripts/seed.mjs. Change src/data/hotel.ts and run it again.
insert into kinds (id, name, price, weekend, sleeps, dogs) values
${KINDS.map((k) => row([k.id, k.name, k.price, k.weekend, k.sleeps, k.dogs])).join(',\n')};
insert into rooms (number, kind) values ${KINDS.flatMap((k) => k.rooms.map((r) => `(${r}, ${q(k.id)})`)).join(', ')};
insert into facts (id, question, answer) values
${FACTS.map((f) => row([f.id, f.question, f.answer])).join(',\n')};
`)
