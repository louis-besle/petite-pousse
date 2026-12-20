import { useSyncExternalStore } from 'react'
import {
  THEME_STORAGE_KEY,
  readThemePreference,
  resolveTheme,
  writeThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from './theme'

export interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
}

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)'

/** Choix effectué pendant la session, prioritaire sur le stockage local. */
let sessionPreference: ThemePreference | null = null
let mediaQueryList: MediaQueryList | null = null
/** Instantané stable : même référence tant que l’état affiché ne change pas. */
let cachedSnapshot: ThemeState | null = null
const listeners = new Set<() => void>()

function getMediaQueryList(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return null
  }
  try {
    return window.matchMedia(DARK_MEDIA_QUERY)
  } catch {
    return null
  }
}

function systemDark(): boolean {
  return getMediaQueryList()?.matches ?? false
}

function computeSnapshot(): ThemeState {
  const preference = sessionPreference ?? readThemePreference()
  const resolved = resolveTheme(preference, systemDark())
  if (
    cachedSnapshot !== null &&
    cachedSnapshot.preference === preference &&
    cachedSnapshot.resolved === resolved
  ) {
    return cachedSnapshot
  }
  cachedSnapshot = { preference, resolved }
  return cachedSnapshot
}

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

function refresh(): void {
  computeSnapshot()
  notify()
}

function handleSystemChange(): void {
  refresh()
}

function handleStorage(event: StorageEvent): void {
  if (event.key !== null && event.key !== THEME_STORAGE_KEY) return
  sessionPreference = null
  refresh()
}

function subscribe(onStoreChange: () => void): () => void {
  const isFirstSubscriber = listeners.size === 0
  listeners.add(onStoreChange)

  if (isFirstSubscriber) {
    mediaQueryList = getMediaQueryList()
    mediaQueryList?.addEventListener('change', handleSystemChange)
    window.addEventListener('storage', handleStorage)
  }

  computeSnapshot()

  return () => {
    listeners.delete(onStoreChange)
    if (listeners.size > 0) return

    mediaQueryList?.removeEventListener('change', handleSystemChange)
    mediaQueryList = null
    window.removeEventListener('storage', handleStorage)
    sessionPreference = null
  }
}

export function useTheme(): ThemeState {
  return useSyncExternalStore(subscribe, computeSnapshot, computeSnapshot)
}

export function setThemePreference(preference: ThemePreference): boolean {
  const written = writeThemePreference(preference)
  sessionPreference = preference
  refresh()
  return written
}
