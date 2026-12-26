// The things a picture of the happy path misses. node film/check.mjs <url> [step,step]
import { chromium } from 'playwright-core'
const [url, only] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const context = (o = {}) => b.newContext({ viewport: { width: 412, height: 780 }, ...o })
const open = async (page, c) => {
  const p = await (c ?? (await context())).newPage()
  p.setDefaultTimeout(8000)
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/Reduced Motion/.test(m.text()) && console.log('console:', m.text().slice(0, 200))); p.on('pageerror', (e) => console.log('error:', e.message))
  await p.goto(url + page); await p.locator('h1').first().waitFor(); await p.waitForTimeout(300); return p
}
const step = async (name, f) => { if (only && !only.split(',').includes(name)) return; try { console.log(name.padEnd(9), (await f()) ?? 'ok') } catch (e) { console.log(name, 'FAILED', e.message.slice(0, 500)) } }
const say = async (p, t, want = 1) => { const n = await p.locator('.turn.bot .bubble:not(.dots)').count(); await p.fill('textarea', t); await p.press('textarea', 'Enter'); if (want) await p.waitForFunction((n) => document.querySelectorAll('.turn.bot .bubble:not(.dots)').length > n, n); await p.waitForTimeout(250) }
const last = (p) => p.locator('.turn .bubble').last().textContent()
const fill = async (p) => { await p.getByLabel('Name').fill('Nora Whitfield'); await p.getByLabel('Email').fill('nora@example.com'); await p.getByLabel('Phone').fill('07700 900123') }
const wide = (p) => p.evaluate(() => Math.max(document.body.scrollWidth, document.documentElement.scrollWidth, ...[...document.querySelectorAll('.log, .lines, .list')].map((e) => e.scrollWidth - e.clientWidth + document.documentElement.clientWidth)) - document.documentElement.clientWidth)
const at = (p) => p.evaluate(() => { const e = document.activeElement; return `${e.tagName}:${(e.getAttribute('aria-label') || e.name || e.textContent).trim().slice(0, 40)}` })
await Promise.all([
  step('widths', async () => {
    const c = await context(), p = await open('chat.html', c), d = await open('desk.html', c), s = await open('index.html', c), out = []
    await say(p, 'a room tomorrow for 2 nights, two of us'); await p.locator('.offer .go').first().click(); await p.getByLabel('Name').waitFor()
    for (const stage of ['held', 'booked', 'dates']) {
      if (stage === 'booked') { await fill(p); await p.getByRole('button', { name: /^Book it/ }).click(); await p.getByText('Add to calendar').waitFor() }
      if (stage === 'dates') await say(p, 'show me the family room')
      for (const w of [320, 360, 412, 600]) { await p.setViewportSize({ width: w, height: 700 }); await p.waitForTimeout(80); const o = await wide(p); if (o > 0) out.push(`chat ${stage} ${w}+${o}`) }
    }
    for (const w of [320, 375, 600, 768, 1024, 1180, 1280, 1440]) {
      await d.setViewportSize({ width: w, height: 800 }); for (const h of ['chats', 'chats/t-cake', 'rooms', 'answers', 'chats/none']) { await d.goto(`${url}desk.html#/${h}`); await d.waitForTimeout(90); const o = await wide(d); if (o > 0) out.push(`desk ${h} ${w}+${o}`) }
      await s.setViewportSize({ width: w, height: 800 }); await s.waitForTimeout(60); const o = await wide(s); if (o > 0) out.push(`site ${w}+${o}`)
    }
    return out.length ? 'overflows ' + out.join(', ') : 'nothing scrolls sideways: site and desk at 8 widths, chat at 4'
  }),
  step('book', async () => {
    const p = await open('chat.html'); await say(p, 'room for tomorrow, just me'); await p.locator('.offer .go').first().dblclick(); await p.getByLabel('Name').waitFor(); await p.waitForTimeout(500)
    const cards = await p.locator('.stay').count(); await p.getByRole('button', { name: /^Book it/ }).click(); await p.waitForTimeout(200); const first = await at(p), errors = await p.locator('.field .error').count()
    await fill(p); await p.getByRole('button', { name: /^Book it/ }).dblclick(); await p.getByText('Add to calendar').waitFor(); await p.waitForTimeout(400); const n = await p.evaluate(() => JSON.parse(localStorage['nightbell-demo']).stays.length)
    await p.getByRole('button', { name: 'Cancel', exact: true }).click(); await p.getByRole('button', { name: 'Cancel the stay' }).click(); await p.waitForTimeout(700)
    return `double press on a room made ${cards} card; empty form focuses ${first} with ${errors} errors; double press made ${n} stay; after cancelling: "${await p.locator('.stay .state').textContent()}"`
  }),
  step('race', async () => {
    const c = await context(), a = await open('chat.html', c); await say(a, 'room for tomorrow, two of us'); const kinds = await a.locator('.offer h2').allTextContents()
    // Somebody else takes every room in the house while the guest is reading.
    await a.evaluate(() => { const s = JSON.parse(localStorage['nightbell-demo']), d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); for (let r = 1; r <= 14; r++) s.stays.push({ id: 'z' + r, ref: 'Z' + r, kind: 'sea', room: r, arrive: d(0), leave: d(5), guests: 1, dog: false, total: 1, status: 'booked', until: null, because: null, name: 'Z', email: 'z@z.zz', phone: '000000000', chat: null }); localStorage['nightbell-demo'] = JSON.stringify(s) })
    await a.locator('.offer .go').first().click(); await a.getByRole('alert').waitFor(); const said = await a.getByRole('alert').textContent(); await say(a, 'room for tomorrow, two of us')
    return `saw ${kinds.length} kinds; then "${said.trim()}" and, asked again, "${await last(a)}"`
  }),
  step('lapse', async () => {
    const c = await context(), p = await c.newPage(); await p.clock.install(); await p.goto(url + 'chat.html'); await p.clock.runFor(500)
    await p.fill('textarea', 'room for tomorrow, two of us'); await p.press('textarea', 'Enter'); await p.clock.runFor(2500); await p.locator('.offer .go').first().click(); await p.clock.runFor(2000); await p.clock.fastForward('10:30'); await p.clock.runFor(1500)
    const s = await p.locator('.stay .state').textContent(); await p.getByRole('button', { name: 'Look again' }).click(); await p.clock.runFor(2500); return `"${s}", and Look again shows ${await p.locator('.offers').last().locator('.offer').count()} rooms`
  }),
  step('both', async () => {
    const c = await context(), g = await open('chat.html', c), d = await open('desk.html', c); await d.setViewportSize({ width: 1440, height: 900 })
    await say(g, 'Hello'); await g.getByRole('button', { name: 'Ask a person' }).first().click(); await g.waitForTimeout(300)
    await d.locator('.list a', { hasText: 'Guest on the website' }).click(); await g.fill('textarea', 'Is there parking?'); await g.press('textarea', 'Enter'); await d.getByRole('button', { name: 'Step in' }).click(); await d.waitForTimeout(1500)
    await d.getByLabel('Write to the guest').fill('Hello, Ruth here. Yes, plenty.'); await d.keyboard.press('Enter'); await g.getByText('Ruth here').waitFor(); await g.waitForTimeout(300)
    const who = await g.locator('.turn').evaluateAll((l) => l.map((e) => e.className.replace('turn ', ''))), head = await g.locator('.top p').textContent(); await d.getByRole('button', { name: 'Hand back' }).click(); await g.waitForTimeout(400); await say(g, 'How far is the beach?')
    return `guest sees ${who.join(' ')} (no late answer), header "${head}"; after handing back: "${await last(g)}"`
  }),
  step('answer', async () => {
    const c = await context(), g = await open('chat.html', c), d = await open('desk.html#/answers', c); await say(g, 'Do you have an electric car charger?'); const before = await last(g); await g.getByRole('button', { name: 'Ask the team this' }).click(); await g.waitForTimeout(1500)
    const f = d.locator('.asked form', { hasText: '' }).first(); await d.locator('.asked li').first().waitFor(); await d.waitForTimeout(400); const q = await f.getByLabel('Question').inputValue(); await f.getByRole('button', { name: 'Save the answer' }).click(); const e = await f.locator('.error').textContent(); await f.getByLabel('Answer').fill('There are two chargers by the back door, free for guests.'); await f.getByRole('button', { name: 'Save the answer' }).click(); await d.waitForTimeout(800)
    await say(g, 'so can I charge my car?'); return `"${before}" → desk sees "${q}", empty says "${e}" → "${await last(g)}"`
  }),
  step('keyboard', async () => {
    const c = await context({ viewport: { width: 1280, height: 860 } }), p = await open('index.html', c); await p.locator('#nightbell').evaluate(() => 0)
    await p.evaluate(() => document.querySelector('#nightbell').shadowRoot.querySelector('.ring').focus()); await p.keyboard.press('Enter'); await p.waitForTimeout(1500)
    const f = p.frames().find((x) => x.url().includes('chat.html')), inside = await f.evaluate(() => document.activeElement.tagName); await p.keyboard.press('Escape'); await p.waitForTimeout(500); const back = await p.evaluate(() => document.querySelector('#nightbell').shadowRoot.activeElement?.className)
    const g = await open('chat.html', c), bare = []; await say(g, 'room tomorrow'); await say(g, 'Two of us')
    for (let i = 0; i < 14; i++) { await g.keyboard.press('Tab'); await g.waitForTimeout(40); bare.push(await g.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return e.tagName === 'TEXTAREA' || e === document.body || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) ? '' : e.outerHTML.slice(0, 60) })) }
    return `Enter on the bell puts focus in ${inside}, Escape gives it back to .${back}; no focus ring on ${bare.filter(Boolean).length} ${bare.filter(Boolean)[0] ?? ''}`
  }),
  step('dates', async () => {
    const p = await open('chat.html'); await p.getByRole('button', { name: 'See free rooms' }).click(); await p.locator('.dates').waitFor(); const go = p.locator('.dates .go'), off = await go.isDisabled(); await p.getByRole('button', { name: 'Later month' }).click(); await p.waitForTimeout(300)
    const days = p.locator('.days button'); await days.nth(4).click(); await days.nth(26).click(); const long = await p.locator('.picked').textContent(); await days.nth(7).click(); await p.getByRole('button', { name: 'With a dog' }).or(p.getByRole('button', { name: 'No dog' })).click(); const pick = await p.locator('.picked').textContent(); await go.click(); await p.locator('.offers').waitFor(); await p.waitForTimeout(400)
    return `button off until picked: ${off}; "${long}"; "${pick}" → "${await last(p)}"`
  }),
  step('broken', async () => { const p = await open('chat.html'); await p.evaluate(() => { localStorage['nightbell-demo'] = '{no'; localStorage['nightbell-chat'] = '<b>' }); await p.reload(); await p.waitForTimeout(500); await say(p, 'Is there wifi?'); const a = await last(p); const c = await context(); await c.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked') } }) }); const q = await c.newPage(); let err = ''; q.on('pageerror', (e) => { err = e.message }); await q.goto(url + 'chat.html'); await q.waitForTimeout(700); return `after broken storage: "${a}"; with storage blocked: ${err || (await q.locator('.bubble').first().textContent()).slice(0, 30)}` }),
  step('calm', async () => { const c = await context({ reducedMotion: 'reduce' }), p = await open('chat.html', c); await say(p, 'room tomorrow, two of us'); await p.locator('.offer .go').first().click(); await p.getByLabel('Name').waitFor(); await p.waitForTimeout(150); return `moving after 150 ms: ${await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getKeyframes().some((k) => 'transform' in k || 'height' in k)).length)}` }),
  step('contrast', async () => {
    const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
    const r = (a, c) => { const [x, y] = [lum(a), lum(c)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
    return [['#2b0d05', '#f0785a'], ['#4a676b', '#ffffff'], ['#4a676b', '#eef4f3'], ['#4a676b', '#fdeee9'], ['#cfe3e2', '#0f4a50'], ['#f7c9bc', '#0f4a50'], ['#a8321a', '#ffffff'], ['#a8321a', '#fdeee9'], ['#5d797c', '#ffffff'], ['#0f3a40', '#cfe0df'], ['#0f3a40', '#f7c9bc']].map(([a, c]) => `${a}/${c} ${r(a, c).toFixed(1)}`).join('  ')
  }),
])
await b.close()
