import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '@/test/render'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const THEME_STORAGE_KEY = 'theme-preference'
const PRIVACY_KEY = 'privacy-ack'
const SAVE_ERROR =
  'Le thème n’a pas pu être enregistré sur cet appareil.'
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

function acknowledgePrivacy(): void {
  localStorage.setItem(PRIVACY_KEY, '1')
}

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  window.matchMedia = originalMatchMedia
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', '#FBF6EC')
  vi.restoreAllMocks()
})

describe('Apparence dans Profil', () => {
  it('affiche les trois options avec Comme l’appareil coché par défaut', async () => {
    acknowledgePrivacy()
    installMatchMedia(false)
    renderApp({ route: '/settings' })

    const group = await screen.findByRole('group', { name: 'Apparence' })
    const system = within(group).getByRole('radio', { name: 'Comme l’appareil' })
    expect(system).toBeChecked()
    expect(within(group).getByRole('radio', { name: 'Clair' })).not.toBeChecked()
    expect(within(group).getByRole('radio', { name: 'Sombre' })).not.toBeChecked()
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('applique et enregistre Sombre', async () => {
    acknowledgePrivacy()
    installMatchMedia(false)
    const user = userEvent.setup()
    renderApp({ route: '/settings' })

    const sombre = await screen.findByRole('radio', { name: 'Sombre' })
    await user.click(sombre)

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(sombre).toBeChecked()
  })

  it('force Clair quand le système est sombre puis revient au système', async () => {
    acknowledgePrivacy()
    installMatchMedia(true)
    const user = userEvent.setup()
    renderApp({ route: '/settings' })

    const clair = await screen.findByRole('radio', { name: 'Clair' })
    const system = screen.getByRole('radio', { name: 'Comme l’appareil' })
    expect(document.documentElement.dataset.theme).toBe('dark')

    await user.click(clair)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')

    await user.click(system)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(system).toBeChecked()
  })

  it('suit le changement système en mode Comme l’appareil et l’ignore en mode forcé', async () => {
    acknowledgePrivacy()
    const mediaQueryList = installMatchMedia(true)
    const user = userEvent.setup()
    renderApp({ route: '/settings' })

    const clair = await screen.findByRole('radio', { name: 'Clair' })
    expect(document.documentElement.dataset.theme).toBe('dark')

    act(() => {
      mediaQueryList.setDark(false)
    })
    expect(document.documentElement.dataset.theme).toBe('light')

    await user.click(clair)
    expect(clair).toBeChecked()

    act(() => {
      mediaQueryList.setDark(true)
    })
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(clair).toBeChecked()
  })

  it('prévient si l’enregistrement échoue mais applique le thème', async () => {
    acknowledgePrivacy()
    installMatchMedia(false)
    const user = userEvent.setup()
    renderApp({ route: '/settings' })

    await screen.findByLabelText('Nom de l’école')
    const sombre = screen.getByRole('radio', { name: 'Sombre' })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('plein')
    })

    await user.click(sombre)

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('status')).toHaveTextContent(SAVE_ERROR)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })

  it('se synchronise avec un autre onglet', async () => {
    acknowledgePrivacy()
    installMatchMedia(false)
    renderApp({ route: '/settings' })

    const sombre = await screen.findByRole('radio', { name: 'Sombre' })
    expect(sombre).not.toBeChecked()

    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, 'dark')
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: THEME_STORAGE_KEY,
          newValue: 'dark',
        }),
      )
    })

    expect(sombre).toBeChecked()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
