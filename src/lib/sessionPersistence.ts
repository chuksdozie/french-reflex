type SessionPersistor = () => Promise<void>

let activePersistor: SessionPersistor | undefined
const listeners = new Set<() => void>()

export function setActivePracticePersistor(persistor?: SessionPersistor) {
  activePersistor = persistor
  for (const listener of listeners) listener()
}

export async function persistActivePracticeSession() {
  await activePersistor?.()
}

export function subscribePracticeActivity(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function isPracticeSessionActive() {
  return Boolean(activePersistor)
}
