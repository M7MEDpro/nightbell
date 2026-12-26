// The hotel's own page is plain HTML, on purpose: the chat only needs one line in it.
// This writes the six rooms into index.html from the same list the chat reads. node scripts/site.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { KINDS } from '../src/data/hotel.ts'
const cards = KINDS.toReversed().map((k) => `        <li><img src="./photos/${k.id}.webp" alt="${{ sea: 'A writing desk and lamp at a window over the bay', twin: 'Two single beds in a bright room with a balcony', blue: 'A king bed under a plaster ceiling, between two lamps', family: 'A king bed and two singles in a wide room', garden: 'A bed with a quilt beside tall curtains', snug: 'A bed under a warm reading lamp' }[k.id]}" width="960" height="720" loading="lazy" /><div><h3>${k.name}</h3><p>${k.about}</p><p class="price">From <b>£${k.price}</b> a night, sleeps ${k.sleeps}${k.dogs ? ', dogs welcome' : ''}</p><button type="button" data-nightbell="${k.name === 'The Blue Room' ? 'Tell me about The Blue Room' : `Tell me about the ${k.name}`}">Ask about this room</button></div></li>`).join('\n')
const at = readFileSync('index.html', 'utf8')
writeFileSync('index.html', at.replace(/(<!-- rooms -->\n)[\s\S]*?(\s*<!-- \/rooms -->)/, `$1${cards}$2`))
