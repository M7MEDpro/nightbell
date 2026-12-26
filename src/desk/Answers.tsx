import { Pencil, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState, type FormEvent } from 'react'
import { desk } from '../data/desk.ts'
import type { Fact, Gap } from '../data/types.ts'
import { useLive } from '../lib/live.ts'
import { settle } from '../lib/motion.ts'

export function Answers() {
  const facts = useLive(() => desk.facts(), []), gaps = useLive(() => desk.gaps(), []), [open, setOpen] = useState<string | null>(null), [fresh, setFresh] = useState<string | null>(null), [gone, setGone] = useState<Fact | null>(null), timer = useRef(0)
  async function save(f: Fact, from?: Gap) { await desk.saveFact(f); if (from) await desk.closeGap(from.id); setFresh(f.id); setOpen(null) }
  function drop(f: Fact) { void desk.dropFact(f.id); setGone(f); setOpen(null); clearTimeout(timer.current); timer.current = window.setTimeout(() => setGone(null), 8000) }
  return (
    <main className="answers">
      <section className="asked"><h1>{gaps.data?.length ? 'Asked, with no answer yet' : 'Every question has an answer'}</h1><p>{gaps.data?.length ? 'The assistant didn’t guess. Write the answer once and it uses it from then on.' : 'When a guest asks something new, it waits here for you.'}</p>
        <ul><AnimatePresence initial={false} mode="popLayout">{gaps.data?.map((g) => <motion.li key={g.id} layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60, transition: { duration: 0.22 } }} transition={settle}><Write fact={{ id: g.id, question: g.question, answer: '' }} save={(f) => save(f, g)} away={{ label: 'Not a real question', run: () => void desk.closeGap(g.id) }} /></motion.li>)}</AnimatePresence></ul>
      </section>
      <section className="known"><header><div><h2>What the assistant knows</h2><p>It says nothing about the house that isn’t written here.</p></div><button className="quiet" onClick={() => setOpen('new')}><Plus size={18} aria-hidden />Add an answer</button></header>
        <ul>
          <AnimatePresence initial={false} mode="popLayout">
            {open === 'new' && <motion.li key="new" layout="position" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={settle}><Write fact={{ id: crypto.randomUUID(), question: '', answer: '' }} save={save} away={{ label: 'Close', run: () => setOpen(null) }} /></motion.li>}
            {facts.data?.map((f) => (
              <motion.li key={f.id} layout="position" className={f.id === fresh ? 'fresh' : ''} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={settle}>
                {open === f.id ? <Write fact={f} save={save} away={{ label: 'Delete', run: () => drop(f) }} close={() => setOpen(null)} /> : <button className="fact" onClick={() => setOpen(f.id)}><strong>{f.question}</strong><span>{f.answer}</span><Pencil size={17} aria-label="Edit" /></button>}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </section>
      <AnimatePresence>{gone && <motion.div className="undo" role="status" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={settle}>Deleted. The assistant no longer says it. <button className="link" onClick={() => { void desk.saveFact(gone); setGone(null) }}>Put it back</button></motion.div>}</AnimatePresence>
    </main>
  )
}
function Write({ fact, save, away, close }: { fact: Fact; save(f: Fact): Promise<void>; away: { label: string; run(): void }; close?(): void }) {
  const [question, setQ] = useState(fact.question), [answer, setA] = useState(fact.answer), [bad, setBad] = useState(''), [busy, setBusy] = useState(false)
  async function go(e: FormEvent) { e.preventDefault(); if (question.trim().length < 3 || answer.trim().length < 2) { setBad(answer.trim().length < 2 ? 'Write the answer first.' : 'Write the question first.'); return } setBusy(true); try { await save({ id: fact.id, question: question.trim(), answer: answer.trim() }) } catch { setBad('That didn’t save. Try again.'); setBusy(false) } }
  return (
    <form className="writing" onSubmit={(e) => void go(e)}>
      <label className="field"><span>Question</span><input value={question} maxLength={200} onChange={(e) => { setQ(e.target.value); setBad('') }} /></label>
      <label className="field"><span>Answer</span><textarea rows={2} value={answer} maxLength={600} onChange={(e) => { setA(e.target.value); setBad('') }} /></label>
      {bad && <p className="error" role="alert">{bad}</p>}
      <div><button className="go" disabled={busy}>{busy ? 'Saving' : 'Save the answer'}</button>{close && <button type="button" className="quiet" onClick={close}>Close</button>}<button type="button" className="link" onClick={away.run}>{away.label}</button></div>
    </form>
  )
}
