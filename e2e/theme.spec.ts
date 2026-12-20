import { expect, test } from '@playwright/test'
import { gotoRoute } from './helpers'

test.describe('thème', () => {
  test('le script de démarrage applique la préférence stockée avant l’application', async ({ page }) => {
    await gotoRoute(page, '/')
    await page.evaluate(() => localStorage.setItem('theme-preference', 'light'))
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.route('**/src/main.tsx', (route) => route.abort())
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })

  test('le script de démarrage ignore une valeur stockée invalide', async ({ page }) => {
    await gotoRoute(page, '/')
    await page.evaluate(() => localStorage.setItem('theme-preference', 'inconnu'))
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.route('**/src/main.tsx', (route) => route.abort())
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('theme-preference'))).toBe('inconnu')
  })

  test('suit le thème du système et met à jour theme-color', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await gotoRoute(page, '/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#181411')
    await page.emulateMedia({ colorScheme: 'light' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#fbf6ec')
  })

  test('le choix dans Profil persiste au rechargement', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('privacy-ack', '1'))
    await gotoRoute(page, '/settings')
    await page.getByRole('radio', { name: 'Sombre', exact: true }).check()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('theme-preference'))).toBe('dark')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#181411')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('radio', { name: 'Sombre', exact: true })).toBeChecked()
    await page.getByRole('radio', { name: 'Clair', exact: true }).check()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#fbf6ec')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.getByRole('radio', { name: 'Clair', exact: true })).toBeChecked()
  })

  test('le thème système est suivi en direct sauf choix forcé', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('privacy-ack', '1'))
    await page.emulateMedia({ colorScheme: 'light' })
    await gotoRoute(page, '/settings')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('radio', { name: 'Clair', exact: true }).check()
    await page.emulateMedia({ colorScheme: 'light' })
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})
