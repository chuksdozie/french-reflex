import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, BarChart3, CheckCircle2, Clock3, Target } from 'lucide-react'
import { db, isDue } from '../lib/db'
import { categoryColor } from '../lib/utils'
import { EmptyState, PageHeader } from '../components/UI'
import { Link } from 'react-router-dom'

export function Progress() {
  const data = useLiveQuery(async () => {
    const [cards, states, logs, mistakes] = await Promise.all([db.flashcards.toArray(),db.reviewStates.toArray(),db.reviewLogs.reverse().sortBy('reviewedAt'),db.mistakes.orderBy('count').reverse().toArray()])
    const map = new Map(states.map((s) => [s.cardId,s])); const cardMap = new Map(cards.map((c) => [c.id,c]))
    const correct = logs.filter((l) => l.rating >= 3).length
    const categories = [...new Set(cards.map((c) => c.category))].map((category) => { const items=cards.filter((c)=>c.category===category); const mastered=items.filter((c)=>map.get(c.id)?.mastered).length; return {category,total:items.length,mastered,studied:items.filter((c)=>map.has(c.id)).length} })
    return {cards,states,logs,mistakes:mistakes.map((m)=>({...m,card:cardMap.get(m.cardId)})).filter((m)=>m.card),correct,categories,due:cards.filter((c)=>isDue(map.get(c.id))).length}
  },[])
  if (!data) return <section className="page"><div className="skeleton hero-skeleton"/></section>
  const accuracy = data.logs.length ? Math.round(data.correct/data.logs.length*100) : 0
  return <section className="page"><PageHeader eyebrow="Learning analytics" title="Progress" description="A clear view of what’s sticking—and what needs another pass."/>
    <div className="stats-grid"><ProgressStat icon={<BarChart3/>} value={data.logs.length} label="Total reviews"/><ProgressStat icon={<Target/>} value={`${accuracy}%`} label="Accuracy"/><ProgressStat icon={<CheckCircle2/>} value={data.states.filter((s)=>s.mastered).length} label="Mastered"/><ProgressStat icon={<Clock3/>} value={data.due} label="Due now"/></div>
    <div className="panel"><div className="panel-heading"><div><span className="section-kicker">Mastery map</span><h2>Category progress</h2></div></div><div className="progress-categories">{data.categories.map((item)=>{const progress=item.total?item.mastered/item.total*100:0;return <div key={item.category}><div className="progress-label"><strong>{item.category}</strong><span>{item.mastered} mastered · {item.studied} studied</span></div><div className="progress-track"><span style={{width:`${progress}%`,background:categoryColor(item.category)}}/></div></div>})}</div></div>
    <div className="panel mistakes-panel"><div className="panel-heading"><div><span className="section-kicker">Personal focus</span><h2>My Common Mistakes</h2></div><Link to="/practice">Practise these</Link></div>
      {!data.mistakes.length ? <EmptyState icon={<CheckCircle2/>} title="No mistakes recorded yet" text="Cards rated Again or Hard will appear here automatically."/> : <div className="mistake-list">{data.mistakes.slice(0,8).map((item)=><div key={item.cardId}><span className="mistake-icon"><AlertTriangle/></span><div><strong>{item.card?.construction}</strong><small>{item.card?.meaning}</small></div><span className="count-pill">{item.count}×</span></div>)}</div>}
    </div>
  </section>
}
function ProgressStat({icon,value,label}:{icon:React.ReactNode;value:string|number;label:string}) {return <div className="stat-card"><span className="stat-icon violet">{icon}</span><div><strong>{value}</strong><span>{label}</span></div></div>}
