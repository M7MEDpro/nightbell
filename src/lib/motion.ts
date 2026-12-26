import { animate } from 'motion/react'
/** One hand for everything: quick to start, slow to settle, nothing bounces. Only the key swings. */
export const settle = { type: 'spring', stiffness: 360, damping: 36, mass: 0.9 } as const
export const quick = { duration: 0.2, ease: [0.2, 0, 0, 1] } as const
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A key let go on its hook: a pendulum losing a little each time. */
export function swing(el: Element, from: number, seconds = 2.6) {
  if (calm()) return
  const steps = 70, beats = seconds / 0.62
  el.animate(Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps; return { transform: `rotate(${(from * Math.exp(-4.2 * t) * Math.cos(2 * Math.PI * beats * t) * (1 - t)).toFixed(2)}deg)` } }), { duration: seconds * 1000, easing: 'linear' })
}
let rolling: { stop(): void } | null = null
export function glideTo(box: HTMLElement, top: number) {
  rolling?.stop()
  const to = Math.max(0, Math.min(top, box.scrollHeight - box.clientHeight))
  if (calm() || Math.abs(to - box.scrollTop) < 2) { box.scrollTop = to; return }
  rolling = animate(box.scrollTop, to, { duration: Math.min(0.75, 0.35 + Math.abs(to - box.scrollTop) / 1800), ease: [0.22, 0.8, 0.24, 1], onUpdate: (v) => { box.scrollTop = v } })
}
export const stopGlide = () => rolling?.stop()
