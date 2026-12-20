import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY } from './theme'
import { setThemePreference, useTheme } from './themeStore'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const originalMatchMedia = window.matchMedia

interface FakeMediaQueryList {
  matches: boolean
  media: string
  onchange: null
  addListener: ReturnType<typeof vi.fn>
  removeListener: ReturnType<typeof vi.fn>
  addEventListener: ReturnType<typeof vi.fn>
  removeEventListener: ReturnType<typeof vi.fn>
  dispatchEvent: ReturnType<typeof vi.fn>
  setDark(next: boolean): void
}

/** Remplace `matchMedia` sans passer par `defineProperty` : le stub de
 * `setup.ts` n’est pas configurable, mais il est inscriptible. */
function installMatchMedia(systemDark: boolean): FakeMediaQueryList {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const mediaQueryList: FakeMediaQueryList = {
    matches: systemDark,
    media: DARK_QUERY,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(
      (type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') listeners.add(listener)
      },
    ),
    removeEventListener: vi.fn(
      (type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') listeners.delete(listener)
      },
    ),
    dispatchEvent: vi.fn(),
    setDark(next: boolean) {
      mediaQueryList.matches = next
      for (const listener of [...listeners]) {
        listener({ matches: next, media: DARK_QUERY } as MediaQueryListEvent)
      }
    },
  }

  window.matchMedia = vi.fn(
    () => mediaQueryList as unknown as MediaQueryList,
  ) as unknown as typeof window.matchMedia

  return mediaQueryList
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('themeStore', () => {
  it('suit le système par défaut', () => {
    installMatchMedia(true)
    const { result } = renderHook(() => useTheme())

    expect(result.current).toEqual({ preference: 'system', resolved: 'dark' })
    expect(window.matchMedia).toHaveBeenCalledWith(DARK_QUERY)
  })

  it('force et persiste un thème', () => {
    installMatchMedia(false)
    const { result } = renderHook(() => useTheme())

    let written = false
    act(() => {
      written = setThemePreference('dark')
    })

    expect(written).toBe(true)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(result.current).toEqual({ preference: 'dark', resolved: 'dark' })
  })

  it('ignore les changements système en mode forcé', () => {
    const mediaQueryList = installMatchMedia(true)
    const { result } = renderHook(() => useTheme())

    act(() => {
      setThemePreference('light')
    })
    expect(result.current.resolved).toBe('light')

    act(() => {
      mediaQueryList.setDark(false)
    })
    expect(result.current.resolved).toBe('light')

    act(() => {
      mediaQueryList.setDark(true)
    })
    expect(result.current.resolved).toBe('light')
  })

  it('réagit au changement système en mode system', () => {
    const mediaQueryList = installMatchMedia(false)
    const { result } = renderHook(() => useTheme())
    expect(result.current.resolved).toBe('light')

    act(() => {
      mediaQueryList.setDark(true)
    })

    expect(result.current).toEqual({ preference: 'system', resolved: 'dark' })
  })

  it('suit un autre onglet via storage', () => {
    installMatchMedia(false)
    const { result } = renderHook(() => useTheme())

    act(() => {
      setThemePreference('light')
    })
    expect(result.current).toEqual({ preference: 'light', resolved: 'light' })

    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, 'dark')
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: THEME_STORAGE_KEY,
          newValue: 'dark',
        }),
      )
    })
    expect(result.current).toEqual({ preference: 'dark', resolved: 'dark' })

    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, 'inconnu')
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: THEME_STORAGE_KEY,
          newValue: 'inconnu',
        }),
      )
    })
    expect(result.current).toEqual({ preference: 'system', resolved: 'light' })

    act(() => {
      setThemePreference('dark')
    })
    expect(result.current.preference).toBe('dark')

    act(() => {
      localStorage.clear()
      window.dispatchEvent(new StorageEvent('storage', { key: null }))
    })
    expect(result.current).toEqual({ preference: 'system', resolved: 'light' })
  })

  it('applique le choix pour la session si l’écriture échoue', () => {
    installMatchMedia(false)
    const { result } = renderHook(() => useTheme())

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('plein')
    })

    let written = true
    act(() => {
      written = setThemePreference('dark')
    })

    expect(written).toBe(false)
    expect(result.current).toEqual({ preference: 'dark', resolved: 'dark' })
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })

  it('conserve la même référence tant que l’état ne change pas', () => {
    installMatchMedia(false)
    const { result } = renderHook(() => useTheme())
    const initial = result.current

    act(() => {
      setThemePreference('system')
    })

    expect(result.current).toBe(initial)
  })

  it('retire les écouteurs et oublie la session au dernier désabonnement', () => {
    const mediaQueryList = installMatchMedia(false)
    const addStorageListener = vi.spyOn(window, 'addEventListener')
    const removeStorageListener = vi.spyOn(window, 'removeEventListener')
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('plein')
    })

    const first = renderHook(() => useTheme())
    expect(mediaQueryList.addEventListener).toHaveBeenCalledWith(
      'change',
      expect.any(Function),
    )
    expect(addStorageListener).toHaveBeenCalledWith('storage', expect.any(Function))

    act(() => {
      setThemePreference('dark')
    })
    expect(first.result.current).toEqual({ preference: 'dark', resolved: 'dark' })

    first.unmount()
    const changeListener = mediaQueryList.addEventListener.mock.calls[0]?.[1]
    expect(mediaQueryList.removeEventListener).toHaveBeenCalledWith(
      'change',
      changeListener,
    )
    expect(removeStorageListener).toHaveBeenCalledWith('storage', expect.any(Function))

    setItem.mockRestore()
    const second = renderHook(() => useTheme())
    expect(second.result.current).toEqual({ preference: 'system', resolved: 'light' })
  })

  it('considère le système clair si matchMedia est indisponible', () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia
    const { result } = renderHook(() => useTheme())

    expect(result.current).toEqual({ preference: 'system', resolved: 'light' })
  })
})
