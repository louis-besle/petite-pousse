import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { setThemePreference } from '@/lib/themeStore'
import { ThemeController } from './ThemeController'

afterEach(() => {
  delete document.documentElement.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#FBF6EC')
  localStorage.clear()
  vi.restoreAllMocks()
})

it('pose data-theme sur html et suit la préférence', () => {
  render(<ThemeController />)
  expect(document.documentElement.dataset.theme).toBe('light')
  act(() => { setThemePreference('dark') })
  expect(document.documentElement.dataset.theme).toBe('dark')
})

it('met à jour la couleur du meta theme-color depuis --paper', () => {
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    getPropertyValue: (name: string) => (name === '--paper' ? '#181411' : ''),
  } as CSSStyleDeclaration)
  const meta = document.createElement('meta')
  meta.name = 'theme-color'
  meta.content = '#FBF6EC'
  document.head.append(meta)
  try {
    render(<ThemeController />)
    expect(meta.content).toBe('#181411')
  } finally {
    meta.remove()
  }
})
