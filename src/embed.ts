// The one line a hotel adds to its own site:
// <script type="module" src="https://your-nightbell.example/nightbell.js"></script>
// It draws the bell and opens the chat in a frame. Any element with data-nightbell opens it too, and its value is asked.

const here = import.meta.url, CHAT = import.meta.env.DEV ? '/chat.html' : new URL('chat.html', here).href, ORIGIN = new URL(CHAT, location.href).origin
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, phone = () => matchMedia('(max-width: 540px)').matches

const host = document.createElement('div')
host.id = 'nightbell'
const root = host.attachShadow({ mode: 'open' })
root.innerHTML = `<style>
:host { all: initial; position: fixed; right: 24px; bottom: 24px; z-index: 2147483000; font: 600 15px/1.3 'Albert Sans Variable', system-ui, sans-serif; }
.ring { position: relative; display: flex; align-items: center; gap: 12px; border: 0; background: none; padding: 0; cursor: pointer; font: inherit; color: #0f3a40; -webkit-tap-highlight-color: transparent; }
.say { background: #fff; padding: 11px 16px; border-radius: 16px 16px 4px 16px; box-shadow: 0 6px 24px #0f3a4024, 0 1px 3px #0f3a4020; }
.disc { position: relative; width: 68px; height: 68px; border-radius: 50%; background: #0f4a50; display: grid; place-items: center; box-shadow: 0 10px 28px #0f3a4047, 0 2px 5px #0f3a4030; transition: background-color .2s; }
.ring:hover .disc { background: #18636a; }
.ring:focus-visible { outline: 3px solid #f0785a; outline-offset: 4px; border-radius: 34px; }
.wave { position: absolute; inset: 0; border-radius: 50%; border: 2px solid #f0785a; opacity: 0; }
svg { display: block; overflow: visible; }
.frame { position: absolute; right: 0; bottom: 0; width: min(412px, calc(100vw - 48px)); height: min(760px, calc(100dvh - 48px)); border-radius: 22px; overflow: hidden; background: #fff; box-shadow: 0 30px 80px #0f3a4038, 0 2px 8px #0f3a4022; transform-origin: calc(100% - 34px) calc(100% - 34px); visibility: hidden; }
.frame iframe { width: 100%; height: 100%; border: 0; display: block; }
:host([open]) .frame { visibility: visible; } :host([open]) .ring { visibility: hidden; }
@media (max-width: 540px) { :host { right: 16px; bottom: 16px; } .say { display: none; } .frame { position: fixed; inset: 0; width: 100%; height: 100dvh; border-radius: 0; transform-origin: calc(100% - 50px) calc(100% - 50px); } }
</style>
<button class="ring" type="button" aria-expanded="false" aria-label="Chat with the hotel"><span class="say">Questions? Ring the bell</span><span class="disc"><i class="wave"></i><i class="wave"></i><svg width="38" height="38" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path class="press" d="M16 10.600V7.200M12.8 6h6.4" stroke="#f7c9bc" stroke-width="2.5" stroke-linecap="round"/><path class="dome" d="M5 21.600a11 11 0 0 1 22 0z" fill="#f7c9bc" style="transform-origin:16px 22px"/><rect x="3" y="23.4" width="26" height="3.6" rx="1.8" fill="#f0785a"/></svg></span></button>
<div class="frame"></div>`
const $ = <T extends Element>(s: string) => root.querySelector<T>(s)!
const ring = $<HTMLButtonElement>('.ring'), box = $<HTMLDivElement>('.frame')
let frame: HTMLIFrameElement | null = null, ready = false, open = false
const queue: object[] = []
const post = (m: object) => { if (ready) frame!.contentWindow?.postMessage(m, ORIGIN); else queue.push(m) }

function make() {
  if (frame) return
  frame = document.createElement('iframe')
  frame.title = 'Chat with the hotel'; frame.src = CHAT
  box.append(frame)
}
/** The plunger goes down, the dome gives a little, and the sound goes out. */
function strike() {
  if (calm()) return
  $('.press').animate([{ transform: 'none' }, { transform: 'translateY(3px)', offset: 0.28 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' })
  $('.dome').animate([{ transform: 'none' }, { transform: 'scale(1.03,.95)', offset: 0.3 }, { transform: 'scale(.99,1.02)', offset: 0.6 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' })
  root.querySelectorAll('.wave').forEach((w, i) => w.animate([{ opacity: 0.75, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.75)' }], { duration: 720, delay: 90 + i * 150, easing: 'cubic-bezier(.2,.7,.3,1)' }))
}
function show(text?: string) {
  make()
  if (text) post({ nightbell: 'ask', text })
  if (open) return
  open = true
  strike()
  setTimeout(() => {
    host.setAttribute('open', ''); ring.setAttribute('aria-expanded', 'true')
    if (phone()) document.documentElement.style.overflow = 'hidden'
    if (!calm()) box.animate([{ transform: 'scale(.16)', opacity: 0, borderRadius: '120px' }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.22,.8,.24,1)' })
    frame!.focus(); post({ nightbell: 'open' })
  }, calm() ? 0 : 230)
}
function hide() {
  if (!open) return
  open = false
  ring.setAttribute('aria-expanded', 'false'); document.documentElement.style.overflow = ''
  $<HTMLElement>('.say').style.display = 'none'
  const done = () => { host.removeAttribute('open'); ring.focus({ preventScroll: true }) }
  if (calm()) done(); else box.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.2)', opacity: 0, borderRadius: '120px' }], { duration: 240, easing: 'cubic-bezier(.5,0,.8,.4)' }).onfinish = done
}
ring.addEventListener('pointerenter', make, { once: true })
ring.addEventListener('click', () => show())
addEventListener('message', (e: MessageEvent) => {
  if (!frame || e.source !== frame.contentWindow) return
  const what = (e.data as { nightbell?: string } | null)?.nightbell
  if (what === 'ready') { ready = true; queue.splice(0).forEach(post) }
  if (what === 'close') hide()
})
document.addEventListener('click', (e) => { const el = (e.target as Element | null)?.closest?.('[data-nightbell]'); if (el) { e.preventDefault(); show(el.getAttribute('data-nightbell') ?? '') } })
document.body.append(host)
export {}
