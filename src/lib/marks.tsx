import { useEffect, useRef } from 'react'
import { swing } from './motion.ts'

/** The bell on a reception desk. */
export const Bell = ({ size = 30, dome = 'var(--blush)', base = 'var(--coral)' }: { size?: number; dome?: string; base?: string }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden><path d="M16 10.6V7.2M12.8 6h6.4" stroke={dome} strokeWidth="2.5" strokeLinecap="round" /><path d="M5 21.6a11 11 0 0 1 22 0z" fill={dome} /><rect x="3" y="23.4" width="26" height="3.6" rx="1.8" fill={base} /></svg>
)

/** A room key on its hook. It hangs pale while the room is held, and takes its colour when the stay is booked. */
export function Key({ room, on, size = 92, drop = false }: { room: number; on: boolean; size?: number; drop?: boolean }) {
  const g = useRef<SVGGElement>(null), was = useRef(on)
  useEffect(() => {
    if (!g.current) return
    if (on && !was.current) swing(g.current, 34, 3.2)
    else if (drop) swing(g.current, 13, 2)
    was.current = on
  }, [on])
  return (
    <svg className={'key' + (on ? ' on' : '')} width={size} height={size * 1.24} viewBox="0 0 100 124" role="img" aria-label={`Key to room ${room}`}>
      <g ref={g} style={{ transformOrigin: '50px 14px', transformBox: 'view-box' }}>
        {/* the key, behind the tag */}
        <g className="metal"><circle cx="67" cy="45" r="10.5" fill="none" strokeWidth="6" /><path d="M69.5 56.5 80 103M75.5 84l9.6-2.2M78 95l8.2-1.9" fill="none" strokeWidth="6" strokeLinecap="round" /></g>
        <circle className="ring" cx="50" cy="28" r="14" fill="none" strokeWidth="3.4" />
        <g transform="rotate(7 46 40)"><path className="tag" d="M46 34c5 0 8 3.4 10 8l9 25c5 14-5 29-19 29s-24-15-19-29l9-25c2-4.6 5-8 10-8z" /><circle className="hole" cx="46" cy="43.5" r="3.6" /><text x="46" y="80" textAnchor="middle">{room}</text></g>
      </g>
      <path className="hook" d="M50 2v9a6.5 6.5 0 0 0 11 4.7" fill="none" strokeWidth="4.6" strokeLinecap="round" />
    </svg>
  )
}
