import { BookOpen, KeyRound, MessagesSquare } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { desk } from '../data/desk.ts'
import { useLive } from '../lib/live.ts'
import { Bell } from '../lib/marks.tsx'
import { settle } from '../lib/motion.ts'
import { useRoute } from '../lib/route.ts'
import { Answers } from './Answers.tsx'
import { Chats } from './Chats.tsx'
import { Rooms } from './Rooms.tsx'

export function DeskPage() {
  const { path } = useRoute(), at = path[0] === 'rooms' || path[0] === 'answers' ? path[0] : 'chats'
  const inside = useLive(() => desk.signedIn(), []), waiting = useLive(async () => (inside.data ? (await desk.chats()).filter((c) => c.waiting).length : 0), [inside.data]).data ?? 0, asked = useLive(async () => (inside.data ? (await desk.gaps()).length : 0), [inside.data]).data ?? 0
  if (inside.data === undefined) return null
  if (!inside.data) return <SignIn done={inside.again} />
  const tab = (id: string, label: string, Icon: typeof BookOpen, n: number, what: string) => <a href={`#/${id}`} aria-current={at === id ? 'page' : undefined}>{at === id && <motion.i layoutId="tab" transition={settle} />}<Icon size={19} aria-hidden /><span>{label}</span>{n > 0 && <b className="n" aria-label={`${n} ${what}`}>{n}</b>}</a>
  return (
    <div className="desk">
      <header className="bar">
        <a className="logo" href="#/chats"><Bell size={30} /><strong>Nightbell</strong><span>The Marram</span></a>
        <nav aria-label="Desk">{tab('chats', 'Chats', MessagesSquare, waiting, 'waiting')}{tab('rooms', 'Rooms', KeyRound, 0, '')}{tab('answers', 'Answers', BookOpen, asked, 'questions to answer')}</nav>
        <a className="guest" href="./index.html" target="_blank">Open the guest’s side</a>
      </header>
      {at === 'chats' ? <Chats open={path[1]} /> : at === 'rooms' ? <Rooms /> : <Answers />}
    </div>
  )
}
function SignIn({ done }: { done(): void }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [wrong, setWrong] = useState(false), [busy, setBusy] = useState(false)
  return (
    <main className="signin"><form onSubmit={(e) => { e.preventDefault(); setBusy(true); void desk.signIn(email, password).then((ok) => { setBusy(false); setWrong(!ok); if (ok) done() }) }}>
      <Bell size={52} base="var(--coral)" dome="var(--sea)" /><h1>Sign in to the desk</h1>
      <label className="field"><span>Email</span><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field"><span>Password</span><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {wrong && <p className="error" role="alert">That email and password don’t match.</p>}
      <button className="go" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
    </form></main>
  )
}
