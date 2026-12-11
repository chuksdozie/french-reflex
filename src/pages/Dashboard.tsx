import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, BookOpen, Brain, CheckCircle2, Clock3, Flame, Layers3, Target, Zap } from 'lucide-react'
import { db, isDue } from '../lib/db'
import { categoryColor } from '../lib/utils'
import { PageHeader, Ring } from '../components/UI'
import { calculateStreak, localDateKey } from '../lib/streak'
import { Link } from 'react-router-dom'

export function Dashboard() {
  const data = useLiveQuery(async () => {
    const [cards, states, logs, settings, sessions] = await Promise.all([db.flashcards.toArray(), db.reviewStates.toArray(), db.reviewLogs.toArray(), db.settings.get('settings'), db.sessions.orderBy('startedAt').reverse().toArray()])
    const stateMap = new Map(states.map((s) => [s.cardId,s]))
    const today = localDateKey(new Date())
    const todayLogs = logs.filter((log) => localDateKey(new Date(log.reviewedAt)) === today && log.rating >= 1 && log.rating <= 4)
    const streak = calculateStreak(logs)
    const categories = [...new Set(cards.map((c) => c.category))].map((name) => {
      const matching = cards.filter((c) => c.category === name)
      const mastered = matching.filter((c) => stateMap.get(c.id)?.mastered).length
      const studied = matching.filter((c) => stateMap.has(c.id)).length
      return { name, total:matching.length, mastered, studied, progress:matching.length ? Math.round((mastered/matching.length)*100) : 0 }
    }).sort((a,b) => b.studied-a.studied)
    return { cards, states, todayLogs, settings, streak, categories, due:cards.filter((c) => isDue(stateMap.get(c.id))).length, unfinished:sessions.find((s)=>!s.completedAt) }
  }, [])

  if (!data) return <section className="page"><div className="skeleton hero-skeleton"/><div className="stats-grid">{[1,2,3,4].map((n) => <div className="skeleton stat-skeleton" key={n}/>)}</div></section>
  const goal = data.settings?.dailyGoal ?? 20
  const progress = Math.min(100,(data.todayLogs.length/goal)*100)
  return <section className="page">
    <PageHeader eyebrow="Your learning space" title="Bonjour, prêt à progresser ?" description="Every review strengthens the pathways that make French feel natural." action={<Link className="primary-button desktop-action" to="/practice">Start practice <ArrowRight size={18}/></Link>}/>
    <div className="dashboard-hero">
      <div><span className="hero-label"><Zap size={15}/> Today’s focus</span><h2>{data.unfinished?'Continue where you left off':data.due ? `${data.due} cards are ready for review` : 'You’re all caught up'}</h2><p>{data.unfinished?`${data.unfinished.reviewed} of ${data.unfinished.total} cards completed in your last session.`:data.due ? 'A focused session now will keep your memory curve on track.' : 'Try a free-practice mode to keep building fluency.'}</p><Link className="hero-button" to={data.unfinished?`/practice?resume=${data.unfinished.id}`:'/practice'}>{data.unfinished?'Continue session':data.due ? 'Review due cards' : 'Free practice'} <ArrowRight size={18}/></Link></div>
      <Ring value={progress} label={`${data.todayLogs.length} / ${goal} today`}/>
    </div>
    <div className="stats-grid">
      <Stat icon={<Layers3/>} label="Total cards" value={data.cards.length} tone="violet"/>
      <Stat icon={<BookOpen/>} label="Cards studied" value={data.states.length} tone="blue"/>
      <Stat icon={<CheckCircle2/>} label="Mastered" value={data.states.filter((s) => s.mastered).length} tone="green"/>
      <Stat icon={<Clock3/>} label="Due now" value={data.due} tone="orange"/>
    </div>
    <div className="dashboard-grid">
      <div className="panel"><div className="panel-heading"><div><span className="section-kicker">Keep moving</span><h2>Quick practice</h2></div><Link to="/practice">View all</Link></div>
        <div className="quick-actions"><Link to="/practice"><span className="quick-icon violet"><Brain/></span><span><strong>Smart review</strong><small>Due cards, prioritised by FSRS</small></span><ArrowRight/></Link><Link to="/practice"><span className="quick-icon coral"><Target/></span><span><strong>Practise mistakes</strong><small>{data.states.filter((s) => s.difficult).length} difficult cards waiting</small></span><ArrowRight/></Link></div>
      </div>
      <div className="panel streak-panel"><div className="panel-heading"><div><span className="section-kicker">Momentum</span><h2>Daily streak</h2></div><span className="flame"><Flame/></span></div><div className="streak-number"><strong>{data.streak.current}</strong><span>day{data.streak.current === 1 ? '' : 's'}</span></div><p>Longest streak: {data.streak.longest} day{data.streak.longest === 1 ? '' : 's'}. Show up today to keep building momentum.</p></div>
    </div>
    <div className="panel category-panel"><div className="panel-heading"><div><span className="section-kicker">Coverage</span><h2>Progress by category</h2></div><Link to="/progress">Full report</Link></div>
      <div className="category-list">{data.categories.slice(0,6).map((category) => <div className="category-row" key={category.name}><span className="category-dot" style={{background:categoryColor(category.name)}}/><div><strong>{category.name}</strong><small>{category.studied} of {category.total} studied</small></div><div className="progress-track"><span style={{width:`${category.progress}%`,background:categoryColor(category.name)}}/></div><b>{category.progress}%</b></div>)}</div>
    </div>
  </section>
}

function Stat({icon,label,value,tone}:{icon:React.ReactNode;label:string;value:number;tone:string}) { return <div className="stat-card"><span className={`stat-icon ${tone}`}>{icon}</span><div><strong>{value}</strong><span>{label}</span></div></div> }
