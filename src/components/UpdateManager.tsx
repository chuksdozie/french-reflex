import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { synchronizeContent } from '../lib/contentSync'
import { isPracticeSessionActive, persistActivePracticeSession, subscribePracticeActivity } from '../lib/sessionPersistence'
import { UpdateContext } from './updateContext'

export function UpdateProvider({children}:{children:ReactNode}) {
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const swUrlRef = useRef('')
  const contentCheckRef = useRef<Promise<Awaited<ReturnType<typeof synchronizeContent>>> | undefined>(undefined)
  const [checking,setChecking] = useState(false)
  const [statusMessage,setStatusMessage] = useState('')
  const [contentNotice,setContentNotice] = useState('')
  const practiceActive = useSyncExternalStore(subscribePracticeActivity,isPracticeSessionActive,()=>false)
  const [dismissed,setDismissed] = useState(false)

  const checkAppUpdate = useCallback(async () => {
    const registration = registrationRef.current
    if (!registration || !navigator.onLine) return
    try {
      if (swUrlRef.current) await fetch(`${swUrlRef.current}?check=${Date.now()}`, { cache:'no-store', headers:{ 'Cache-Control':'no-cache' } })
      await registration.update()
    } catch { /* Keep the installed application available when update checks fail. */ }
  }, [])

  const { needRefresh:[needRefresh,setNeedRefresh], offlineReady:[offlineReady,setOfflineReady], updateServiceWorker } = useRegisterSW({
    immediate:true,
    onRegisteredSW(swUrl,registration) {
      swUrlRef.current = swUrl
      registrationRef.current = registration
      void checkAppUpdate()
    },
  })

  const checkContentUpdate = useCallback(async () => {
    if (contentCheckRef.current) return contentCheckRef.current
    const pending = synchronizeContent()
    contentCheckRef.current = pending
    try {
      const result = await pending
      if (result.status === 'updated') setContentNotice(result.added === 1 ? '1 new flashcard added.' : `${result.added} new flashcards added.`)
      return result
    } finally {
      contentCheckRef.current = undefined
    }
  }, [])

  const checkForUpdates = useCallback(async () => {
    setChecking(true); setStatusMessage('Checking for updates…')
    const [,content] = await Promise.allSettled([checkAppUpdate(),checkContentUpdate()])
    setStatusMessage(content.status === 'rejected' ? 'Update check could not be completed. Your offline data is unchanged.' : content.value.status === 'updated' ? `Content updated to version ${content.value.version}.` : 'You’re up to date.')
    setChecking(false)
  },[checkAppUpdate,checkContentUpdate])

  useEffect(() => {
    void checkContentUpdate().catch(() => undefined)
    const onOnline = () => { void checkAppUpdate(); void checkContentUpdate().catch(() => undefined) }
    const onVisibility = () => { if (document.visibilityState === 'visible') void checkAppUpdate() }
    window.addEventListener('online',onOnline)
    document.addEventListener('visibilitychange',onVisibility)
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) void checkAppUpdate() }, 60 * 60 * 1000)
    return () => { window.removeEventListener('online',onOnline);document.removeEventListener('visibilitychange',onVisibility);window.clearInterval(interval) }
  },[checkAppUpdate,checkContentUpdate])

  useEffect(() => { if (offlineReady) setOfflineReady(false) },[offlineReady,setOfflineReady])

  async function installUpdate() {
    await persistActivePracticeSession()
    await updateServiceWorker(true)
  }

  return <UpdateContext.Provider value={{appVersion:__APP_VERSION__,checking,statusMessage,checkForUpdates}}>
    {children}
    {needRefresh&&!practiceActive&&!dismissed&&<aside className="update-toast" role="status" aria-live="polite"><span className="update-toast-icon"><RefreshCw/></span><div><strong>Update ready</strong><p>A new version of French Reflex is available.</p><div><button className="primary-button" onClick={installUpdate}>Update now</button><button className="secondary-button" onClick={()=>{setDismissed(true);setNeedRefresh(false)}}>Later</button></div></div></aside>}
    {contentNotice&&<aside className="content-toast" role="status" aria-live="polite"><span>{contentNotice}</span><button className="icon-button" onClick={()=>setContentNotice('')} aria-label="Dismiss content update"><X/></button></aside>}
  </UpdateContext.Provider>
}
