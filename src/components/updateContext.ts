import { createContext, useContext } from 'react'

export interface UpdateContextValue {
  appVersion: string
  checking: boolean
  statusMessage: string
  checkForUpdates: () => Promise<void>
}

export const UpdateContext = createContext<UpdateContextValue | undefined>(undefined)

export function useUpdates() {
  const value = useContext(UpdateContext)
  if (!value) throw new Error('useUpdates must be used inside UpdateProvider.')
  return value
}
