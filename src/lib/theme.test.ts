import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  THEME_STORAGE_KEY, parseThemePreference, readThemePreference,
  resolveTheme, writeThemePreference,
} from './theme'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('parseThemePreference', () => {
  it('accepte light, dark et system', () => {
    expect(parseThemePreference('light')).toBe('light')
    expect(parseThemePreference('dark')).toBe('dark')
    expect(parseThemePreference('system')).toBe('system')
  })
  it('retombe sur system pour null, vide ou inconnu', () => {
    expect(parseThemePreference(null)).toBe('system')
    expect(parseThemePreference('')).toBe('system')
    expect(parseThemePreference('auto')).toBe('system')
    expect(parseThemePreference('DARK')).toBe('system')
  })
})

describe('resolveTheme', () => {
  it('suit le système quand la préférence est system', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })
  it('force light ou dark quel que soit le système', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('readThemePreference / writeThemePreference', () => {
  it('lit system par défaut et la valeur stockée', () => {
    expect(readThemePreference()).toBe('system')
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    expect(readThemePreference()).toBe('dark')
  })
  it('tolère un stockage qui échoue en lecture', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqué') })
    expect(readThemePreference()).toBe('system')
  })
  it('écrit et renvoie true, ou false si le stockage échoue', () => {
    expect(writeThemePreference('light')).toBe(true)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('plein') })
    expect(writeThemePreference('dark')).toBe(false)
  })
})
