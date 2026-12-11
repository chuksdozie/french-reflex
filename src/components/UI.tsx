import type { CSSProperties, ReactNode } from 'react'
import { Volume2 } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { speakFrench } from '../lib/utils'
import { db } from '../lib/db'

export function PageHeader({eyebrow,title,description,action}:{eyebrow?:string;title:string;description?:string;action?:ReactNode}) {
  return <div className="page-header"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>
}
export function EmptyState({icon,title,text,action}:{icon:ReactNode;title:string;text:string;action?:ReactNode}) {
  return <div className="empty-state"><span>{icon}</span><h3>{title}</h3><p>{text}</p>{action}</div>
}
export function SpeakButton({text,slow=false}:{text:string;slow?:boolean}) {
  const rate = useLiveQuery(() => db.settings.get('settings').then((s) => s?.speechRate ?? 1)) ?? 1
  return <button className="speak-button" onClick={() => speakFrench(text, slow ? Math.max(.55, rate * .72) : rate)} aria-label={`Pronounce${slow ? ' slowly' : ''}: ${text}`}><Volume2 size={17}/>{slow ? 'Slow' : 'Listen'}</button>
}
export function Ring({value,label}:{value:number;label:string}) {
  const safe = Math.min(100, Math.max(0, value))
  return <div className="ring" style={{'--progress':`${safe * 3.6}deg`} as CSSProperties}><div><strong>{Math.round(safe)}%</strong><span>{label}</span></div></div>
}
