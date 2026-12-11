import { lazy, Suspense, useEffect, useState } from 'react'
import { createBrowserRouter, Navigate, NavLink, Outlet, RouterProvider, useLocation } from 'react-router-dom'
import { AlertCircle, BarChart3, BookOpen, Brain, Home, Menu, Settings as SettingsIcon, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, initializeDatabase } from './lib/db'
import { UpdateProvider } from './components/UpdateManager'
import './App.css'

const Dashboard=lazy(()=>import('./pages/Dashboard').then((module)=>({default:module.Dashboard})))
const Decks=lazy(()=>import('./pages/Decks').then((module)=>({default:module.Decks})))
const Practice=lazy(()=>import('./pages/Practice').then((module)=>({default:module.Practice})))
const Progress=lazy(()=>import('./pages/Progress').then((module)=>({default:module.Progress})))
const Settings=lazy(()=>import('./pages/Settings').then((module)=>({default:module.Settings})))
const load=(page:React.ReactNode)=><Suspense fallback={<div className="page"><div className="skeleton hero-skeleton"/></div>}>{page}</Suspense>

const navigation = [
  { to:'/dashboard', label:'Dashboard', icon:Home }, { to:'/decks', label:'Decks', icon:BookOpen },
  { to:'/practice', label:'Practice', icon:Brain }, { to:'/progress', label:'Progress', icon:BarChart3 },
  { to:'/settings', label:'Settings', icon:SettingsIcon },
]

function AppShell() {
  const location = useLocation()
  const settings = useLiveQuery(() => db.settings.get('settings'))
  const [open, setOpen] = useState(false)
  useEffect(() => { document.documentElement.dataset.theme = settings?.theme ?? 'system' }, [settings?.theme])
  return <div className={`app-shell ${location.pathname.startsWith('/practice')?'practice-route':''}`}>
    <aside className={`sidebar ${open ? 'is-open' : ''}`}>
      <div className="brand"><span className="brand-mark">FR</span><span><strong>French Reflex</strong><small>Make French automatic.</small></span></div>
      <button className="icon-button sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={22}/></button>
      <nav className="side-nav" aria-label="Main navigation">
        {navigation.map(({to,label,icon:Icon}) => <NavLink key={to} to={to} className={({isActive})=>isActive?'active':''} onClick={()=>setOpen(false)}><Icon size={19}/><span>{label}</span></NavLink>)}
      </nav>
      <div className="sidebar-card"><Brain size={22}/><strong>Build the reflex</strong><p>Consistency beats intensity. A few focused reviews every day will compound.</p></div>
    </aside>
    {open && <button className="scrim" onClick={() => setOpen(false)} aria-label="Close navigation"/>}
    <main className="main-content">
      <header className="mobile-header"><button className="icon-button" onClick={() => setOpen(true)} aria-label="Open menu"><Menu/></button><div className="mobile-brand"><span className="brand-mark">FR</span><strong>French Reflex</strong></div><span className="header-spacer"/></header>
      <Outlet/>
    </main>
    <nav className="bottom-nav" aria-label="Mobile navigation">
      {navigation.map(({to,label,icon:Icon}) => <NavLink key={to} to={to} className={({isActive})=>isActive?'active':''}><Icon size={20}/><span>{label}</span></NavLink>)}
    </nav>
  </div>
}

const router = createBrowserRouter([{ path:'/', element:<AppShell/>, children:[
    { index:true, element:<Navigate to="/dashboard" replace/> }, { path:'dashboard', element:load(<Dashboard/>) },
    { path:'decks', element:load(<Decks/>) }, { path:'practice', element:load(<Practice/>) }, { path:'progress', element:load(<Progress/>) },
    { path:'settings', element:load(<Settings/>) }, { path:'*', element:<Navigate to="/dashboard" replace/> },
]}])

function App() {
  const [status, setStatus] = useState<'loading'|'ready'|'error'>('loading')
  useEffect(() => { initializeDatabase().then(() => setStatus('ready')).catch(() => setStatus('error')) }, [])
  if (status === 'loading') return <div className="boot"><span className="brand-mark">FR</span><p>Preparing your study space…</p></div>
  if (status === 'error') return <div className="boot"><AlertCircle/><h1>We couldn’t open your study data</h1><p>Check that IndexedDB is available, then reload the page.</p><button className="primary-button" onClick={() => window.location.reload()}>Reload</button></div>
  return <UpdateProvider><RouterProvider router={router}/></UpdateProvider>
}
export default App
