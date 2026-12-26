// node film/look.mjs <name> <width> <height> <page> "<js steps>" : opens the built app, runs the steps, saves shots/<name>.png
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('shots', { recursive: true })
const [name, w, h, page, steps = ''] = process.argv.slice(2)
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: +w < 600 }), p = await c.newPage()
p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text()) })
await p.goto('http://localhost:4173/' + page, { waitUntil: 'networkidle' })
const wait = (ms) => p.waitForTimeout(ms), shot = (n) => p.screenshot({ path: `shots/${name}${n}.png` }), chat = () => p.frames().find((f) => f.url().includes('chat.html')) ?? p
const say = async (t) => { await chat().fill('textarea', t); await chat().press('textarea', 'Enter'); await wait(1900) }
await new Function('p', 'c', 'wait', 'shot', 'chat', 'say', `return (async () => {${steps}})()`)(p, c, wait, shot, chat, say)
if (!steps.includes('shot(')) await shot('')
await b.close()
