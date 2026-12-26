// Films the site one frame at a time on a clock that only moves when told to,
// so the footage is a true 60 frames a second however long a frame takes.
//   npm run preview -- --port 4173 &   node film/shoot.mjs http://localhost:4173/ [set,set]
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const from = process.argv[2]
const url = 'https://themarram.example/'
const only = process.argv[3]
const out = 'footage'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-angle=d3d11', '--font-render-hinting=none'],
})
const FRAME = 1000 / 60

async function set(name, { width, height, dpr, touch, time = '23:40:00' }, play) {
  if (only && !only.split(',').includes(name)) return
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: !!touch, timezoneId: 'Europe/London', locale: 'en-GB' })
  await context.clock.install({ time: new Date(`2026-12-28T${time}Z`) })
  await context.route(`${url}**`, async (r) => r.fulfill({ response: await r.fetch({ url: r.request().url().replace(url, from) }) }))
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.log(name, 'error', e.message))
  let ready = false
  // CSS transitions run on the compositor's own clock. Hold each by hand, in the page and in the chat's frame.
  const arm = () => Promise.all(page.frames().map((f) => f.evaluate(() => {
    if (window.__step) return
    const seen = new Map(), over = new WeakSet() // one that fills forwards is still listed once it has ended
    window.__step = (ms) => {
      const all = new Set([document, ...[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean)].flatMap((r) => r.getAnimations()))
      for (const a of all) {
        if (over.has(a)) continue
        if (!seen.has(a)) { a.pause(); seen.set(a, 0) }
        const t = seen.get(a) + ms
        seen.set(a, t)
        if (t >= a.effect.getComputedTiming().endTime) { a.finish(); seen.delete(a); over.add(a) } else a.currentTime = t
      }
    }
  })))
  const load = async (hash = '') => {
    ready = false
    await page.goto('about:blank')
    await page.goto(url + hash)
    await page.evaluate((touch) => {
      const c = document.createElement('div')
      c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483600;pointer-events:none;will-change:transform'
      c.innerHTML = touch
        ? '<div style="width:46px;height:46px;margin:-23px;border-radius:50%;background:#0f3a4033;border:1.5px solid #0f3a4088"></div>'
        : '<svg width="30" height="36" viewBox="0 0 30 36" style="filter:drop-shadow(0 3px 5px #0005)"><path d="M3 2v26l7-6 5 11 5-2.4-5-10.6h9z" fill="#0f3a40" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>'
      document.body.append(c)
      window.__cursor = (x, y, on) => { c.style.transform = `translate(${x}px,${y}px)`; c.style.opacity = on ? 1 : 0 }
    }, touch)
    await arm()
    ready = true
  }

  let ff = null
  let mouse = [width * 0.6, height * 0.62]
  let on = !touch
  const frame = async () => {
    await page.clock.runFor(FRAME)
    if (ready) await Promise.all([page.evaluate(([x, y, on]) => window.__cursor(x, y, on), [...mouse, on]), ...page.frames().map((f) => f.evaluate((ms) => window.__step?.(ms), FRAME))])
    if (!ff) return
    const jpg = await page.screenshot({ type: 'jpeg', quality: 96 })
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r))
  }
  const hold = async (s) => { for (let i = 0; i < Math.round(s * 60); i++) await frame() }
  const roll = async (shot, f) => {
    ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-g', '15', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', `${out}/${name}_${shot}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
    const done = new Promise((r) => ff.once('close', r))
    await f()
    ff.stdin.end()
    ff = null
    await done
    console.log(name, shot)
  }
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
  const glide = async (x, y, s) => {
    const [a, b] = mouse
    const n = Math.round(s * 60)
    for (let i = 1; i <= n; i++) {
      const k = ease(i / n)
      mouse = [a + (x - a) * k, b + (y - b) * k + Math.sin(k * Math.PI) * -14]
      await page.mouse.move(...mouse)
      await frame()
    }
  }
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
  const press = async (s = 0.08) => { await page.mouse.down(); await hold(s); await page.mouse.up() }
  /** Goes to something and clicks it, or touches it. */
  const click = async (l, s = 0.5) => {
    const p = await mid(l)
    if (touch) { mouse = p; on = true; await page.mouse.move(...p); await hold(0.06); await press(); on = false } else { await glide(...p, s); await press() }
  }
  const type = async (l, text, each = 2) => {
    await l.focus()
    for (const c of text) { await page.keyboard.type(c); for (let i = 0; i < each; i++) await frame() }
  }
  const button = (n, exact) => page.getByRole('button', { name: n, exact })
  try {
    await page.clock.pauseAt(new Date(new Date(`2026-12-28T${time}Z`).getTime() + 5000))
    await play({ context, page, load, arm, roll, hold, glide, mid, press, click, type, button, at: (x, y) => (mouse = [x, y]), label: (n) => page.getByLabel(n, { exact: true }) })
  } catch (e) { console.log(name, 'FAILED', e.message.slice(0, 500)) }
  await context.close()
}

const wide = { width: 1440, height: 900, dpr: 1.75 }
const phone = { width: 390, height: 844, dpr: 2.6, touch: true }
const loadIn = async (t, page) => { await t.load(page); await t.page.waitForTimeout(500); await t.hold(1.2) }

await Promise.all([
  set('site', wide, async (t) => {
    const { page, roll, hold, click, type, at, arm, glide } = t
    at(620, 520); await loadIn(t, 'index.html')
    const bell = page.locator('#nightbell .ring'); await page.mouse.move(...(await t.mid(bell))); await page.mouse.move(620, 520)
    const f = await (await page.waitForSelector('#nightbell iframe', { state: 'attached' })).contentFrame(); await f.locator('h1').waitFor(); await page.waitForTimeout(400); await arm(); await hold(0.6)
    await roll('ring', async () => { await hold(0.3); await click(page.locator('#nightbell .disc'), 0.75); await hold(1.7) })
    await roll('ask', async () => { await type(f.locator('textarea'), 'A room for Friday night, two of us', 1); await hold(0.15); await page.keyboard.press('Enter'); await hold(3.4) })
  }),
  set('chat', phone, async (t) => {
    const { page, roll, hold, click, type } = t
    await loadIn(t, 'chat.html')
    await roll('ask', async () => { await hold(0.2); await type(page.locator('textarea'), 'A room for Friday night, two of us', 1); await hold(0.1); await page.keyboard.press('Enter'); await hold(3.4) })
    await page.evaluate(() => document.activeElement.blur())
    await roll('take', async () => { await hold(0.2); await click(page.locator('.offer', { hasText: 'Sea double' }).locator('.go')); await hold(2.4) })
    await page.getByLabel('Name').fill('Nora Whitfield'); await page.getByLabel('Email').fill('nora@example.com'); await page.getByLabel('Phone').fill('07700 900418'); await page.evaluate(() => document.activeElement.blur()); await hold(0.4)
    await roll('book', async () => { await hold(0.3); await click(page.getByRole('button', { name: /^Book it/ })); await hold(3.8) })
    await roll('guess', async () => { await type(page.locator('textarea'), 'Can we get married in the garden?', 1); await hold(0.1); await page.keyboard.press('Enter'); await hold(2.8) })
  }),
  set('desk', { ...wide, time: '08:12:00' }, async (t) => {
    const { page, roll, hold, click, type, button, at } = t
    at(900, 560); await loadIn(t, 'desk.html')
    await roll('open', async () => { await hold(0.5); await click(page.locator('.list a').first(), 0.6); await hold(1.2) })
    await roll('step', async () => { await hold(0.2); await click(button('Step in'), 0.5); await hold(0.6); await type(page.getByLabel(/^Write to/), 'Ruth here. A lemon cake it is, ready for tea at four.', 1); await hold(0.15); await page.keyboard.press('Enter'); await hold(1.6) })
    await load2(t, 'rooms')
    await roll('rooms', async () => { await hold(0.6); await click(page.locator('.row .stay').nth(6), 0.7); await hold(1.8) })
    await load2(t, 'answers')
    await roll('answer', async () => { await hold(0.2); await click(page.locator('.asked textarea').first(), 0.4); await type(page.locator('.asked textarea').first(), 'Yes, for £28. Tell us two days before.', 1); await hold(0.15); await click(page.locator('.asked .go').first(), 0.4); await hold(1.7) })
  }),
])
async function load2(t, h) { await t.page.evaluate((h) => { location.hash = '#/' + h }, h); await t.hold(1.6) }
await browser.close()
