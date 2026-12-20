# Mode sombre — plan d’implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à Petite pousse un thème clair/sombre qui suit l’appareil par défaut, se force dans **Profil → Apparence**, s’applique sans éclair au chargement et laisse les bilans A4/PDF sur papier blanc.

**Architecture:** Un module pur `src/lib/theme.ts` (préférence `localStorage`, résolution), un store réactif `src/lib/themeStore.ts` (`useSyncExternalStore`), un composant sans rendu `ThemeController` qui pose `data-theme` sur `<html>` et met à jour `theme-color`, un script inline dans `index.html` pour le premier rendu, et une palette sombre dans `tokens.css` sous `:root[data-theme='dark']`. La feuille A4 reprend localement la palette claire via `data-theme="light"`.

**Tech Stack:** React 19, TypeScript, Vite 8, CSS Modules, `localStorage`, `matchMedia`, Vitest + Testing Library, Playwright (Chromium + WebKit), axe-core.

**Spec:** `docs/superpowers/specs/2026-12-20-mode-sombre-design.md`

## Global Constraints

- Branche courante `dev`. Committer uniquement les fichiers listés dans chaque tâche (`git add <chemins>`), jamais `git add -A` : deux fichiers non suivis d’un travail antérieur (`docs/superpowers/plans/2026-12-20-import-objectifs-et-masquage.md`, `docs/superpowers/specs/2026-12-20-import-objectifs-et-masquage-design.md`) ne doivent pas être embarqués.
- Interface, libellés et commentaires métier en français avec apostrophes typographiques (`’`) ; code et noms techniques en anglais.
- Libellés exacts : titre **Apparence**, description « Choisis comment l’application s’affiche sur cet appareil. », options **Comme l’appareil**, **Clair**, **Sombre**, toast d’échec « Le thème n’a pas pu être enregistré sur cet appareil. ».
- Clé `localStorage` : `theme-preference` ; valeurs `'system' | 'light' | 'dark'` ; absence ou valeur inconnue = `'system'`. Aucune écriture Dexie, aucune modification de sauvegarde, du manifest PWA ni de `pdf.ts`.
- `apple-mobile-web-app-status-bar-style="default"` conservé dans `index.html` ; `theme-color` initial reste `#FBF6EC` dans `index.html` et `vite.config.ts` inchangé.
- Palette claire inchangée. Contrastes : texte ≥ 4,5:1 ; interface, `--faint` (icônes/décor) et bordures interactives ≥ 3:1.
- Aucune couleur hexadécimale ou `rgb()/rgba()/hsl()/hsla()` codée en dur dans les `*.module.css` après la tâche 7.
- Changement de thème instantané, sans animation ajoutée.
- Cible tactile des options ≥ 44 px ; `fieldset` + `legend` pour le groupe de radios.
- Vérifications de fin : `npm run test:run`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, `npm run test:e2e:offline`.

## Review Focus

- **Valeur stockée invalide ou corrompue** : au démarrage, `Comme l’appareil` s’applique sans plantage et sans réécrire le stockage (test E2E tâche 5 + test unitaire tâche 1).
- **Écriture `localStorage` impossible** : le thème choisi s’applique quand même pour la session, un toast prévient, le stockage reste inchangé (tests tâches 2 et 6).
- **Événement `storage` d’un autre onglet** : `key === null` (effacement) ou valeur invalide ramène à `Comme l’appareil` ; une valeur valide met à jour le thème et la radio cochée (tests tâches 2 et 6).
- **Feuille A4 dans un écran sombre** : `data-theme="light"` imbriqué conserve le papier blanc, le texte encre et les couleurs de domaine claires (tests tâches 8 et 9).
- **Couleur codée en dur oubliée** dans un CSS Module : le test statique de la tâche 7 échoue sur toute occurrence hex/`rgb`/`hsl`.

---

### Task 1 : Module de préférence de thème

**Files:**
- Create: `src/lib/theme.ts`
- Test: `src/lib/theme.test.ts`

**Interfaces:**
- Produces:
  - `type ThemePreference = 'system' | 'light' | 'dark'`
  - `type ResolvedTheme = 'light' | 'dark'`
  - `const THEME_STORAGE_KEY = 'theme-preference'`
  - `parseThemePreference(value: string | null): ThemePreference`
  - `resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme`
  - `readThemePreference(): ThemePreference`
  - `writeThemePreference(preference: ThemePreference): boolean`

- [ ] **Step 1: Écrire les tests unitaires**

```ts
// src/lib/theme.test.ts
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
```

- [ ] **Step 2: Lancer le test pour vérifier l’échec**

Run: `npx vitest run src/lib/theme.test.ts`
Expected: FAIL — module `./theme` introuvable.

- [ ] **Step 3: Implémenter `src/lib/theme.ts`**

`parseThemePreference` renvoie `value` seulement si c’est `'light'` ou `'dark'`, sinon `'system'`. `readThemePreference` et `writeThemePreference` entourent `localStorage` d’un `try/catch` ; `writeThemePreference` renvoie `false` en cas d’exception. `resolveTheme` renvoie `preference` si elle vaut `'light'` ou `'dark'`, sinon `systemDark ? 'dark' : 'light'`.

- [ ] **Step 4: Vérifier le succès**

Run: `npx vitest run src/lib/theme.test.ts`
Expected: PASS.

- [ ] **Step 5: Committer**

```bash
git add src/lib/theme.ts src/lib/theme.test.ts
git commit -m "feat: add theme preference helpers"
```

---

### Task 2 : Store réactif du thème

**Files:**
- Create: `src/lib/themeStore.ts`
- Test: `src/lib/themeStore.test.ts`

**Interfaces:**
- Consomme : `ThemePreference`, `ResolvedTheme`, `THEME_STORAGE_KEY`, `readThemePreference`, `writeThemePreference`, `resolveTheme` (tâche 1).
- Produit :
  - `interface ThemeState { preference: ThemePreference; resolved: ResolvedTheme }`
  - `useTheme(): ThemeState`
  - `setThemePreference(preference: ThemePreference): boolean`

Comportement imposé :
- `useTheme` s’appuie sur `useSyncExternalStore` et renvoie un instantané stable (même référence tant que `preference` et `resolved` ne changent pas).
- La préférence effective est un choix de session (`sessionPreference`) sinon `readThemePreference()`. `setThemePreference` écrit via `writeThemePreference`, mémorise le choix de session même si l’écriture échoue, met à jour l’instantané et notifie ; elle renvoie le booléen d’écriture.
- `systemDark` lit `window.matchMedia('(prefers-color-scheme: dark)').matches` (faux si indisponible).
- Au premier abonné : écouter `change` sur la `MediaQueryList` et `storage` sur `window`. Au dernier désabonné : retirer les écouteurs et remettre `sessionPreference` à `null`.
- `storage` : si `event.key === null` ou `event.key === THEME_STORAGE_KEY`, remettre `sessionPreference` à `null` puis recalculer/notifier (une valeur invalide retombe donc sur `system`).

- [ ] **Step 1: Écrire les tests du store**

Helper de test `installMatchMedia(systemDark: boolean)` : remplace `window.matchMedia` par `vi.fn` renvoyant un objet avec `matches` mutable, `addEventListener`/`removeEventListener` enregistrant les écouteurs, et expose `setDark(next)` qui met à jour `matches` puis appelle les écouteurs `change`. Restaurer `window.matchMedia` dans `afterEach` (même approche que `src/ui/InstallHint.test.tsx`).

```ts
// cas à couvrir dans src/lib/themeStore.test.ts avec renderHook(() => useTheme())
it('suit le système par défaut', ...) // installMatchMedia(true) → preference 'system', resolved 'dark'
it('force et persiste un thème', ...) // setThemePreference('dark') → true, localStorage 'dark', resolved 'dark' même avec système clair
it('ignore les changements système en mode forcé', ...) // système sombre + 'light' → setDark(false/true) garde resolved 'light'
it('réagit au changement système en mode system', ...) // setDark(true) dans act → resolved 'dark'
it('suit un autre onglet via storage', ...) // dispatch StorageEvent key THEME_STORAGE_KEY newValue 'dark' → preference 'dark' ; newValue 'inconnu' puis key null → 'system'
it('applique le choix pour la session si l’écriture échoue', ...) // spy Storage.prototype.setItem qui jette → false, resolved 'dark', localStorage vide
```

- [ ] **Step 2: Lancer le test pour vérifier l’échec**

Run: `npx vitest run src/lib/themeStore.test.ts`
Expected: FAIL — module `./themeStore` introuvable.

- [ ] **Step 3: Implémenter `src/lib/themeStore.ts`**

Respecter le comportement imposé ci-dessus. Attention : `getSnapshot` doit renvoyer la même référence d’objet si les valeurs n’ont pas changé, et `subscribe` doit recalculer l’instantané avant de renvoyer le désabonnement.

- [ ] **Step 4: Vérifier le succès**

Run: `npx vitest run src/lib/themeStore.test.ts`
Expected: PASS.

- [ ] **Step 5: Committer**

```bash
git add src/lib/themeStore.ts src/lib/themeStore.test.ts
git commit -m "feat: add reactive theme store"
```

---

### Task 3 : Contrôleur DOM et branchement dans l’application

**Files:**
- Create: `src/ui/ThemeController.tsx`
- Test: `src/ui/ThemeController.test.tsx`
- Modify: `src/App.tsx`, `src/test/render.tsx`

**Interfaces:**
- Consomme : `useTheme`, `setThemePreference` (tâche 2).
- Produit : `ThemeController(): null`.

Comportement : un `useEffect` sur `resolved` pose `document.documentElement.dataset.theme = resolved`, puis si `document.querySelector('meta[name="theme-color"]')` existe, lit `getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()` et remplace `meta.content` uniquement si la valeur est non vide.

- [ ] **Step 1: Écrire le test du contrôleur**

```tsx
// src/ui/ThemeController.test.tsx
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
```

- [ ] **Step 2: Lancer le test pour vérifier l’échec**

Run: `npx vitest run src/ui/ThemeController.test.tsx`
Expected: FAIL — composant introuvable.

- [ ] **Step 3: Implémenter et brancher**

Créer `src/ui/ThemeController.tsx` selon le comportement ci-dessus. Monter `<ThemeController />` dans `App.tsx` dans `ToastProvider`, à côté de `<RouterProvider router={router} />`. Monter aussi `<ThemeController />` dans `src/test/render.tsx` dans `ToastProvider`, avant `<RouterProvider>`.

- [ ] **Step 4: Vérifier les tests**

Run: `npx vitest run src/ui/ThemeController.test.tsx src/App.test.tsx src/router.test.tsx`
Expected: PASS.

- [ ] **Step 5: Committer**

```bash
git add src/ui/ThemeController.tsx src/ui/ThemeController.test.tsx src/App.tsx src/test/render.tsx
git commit -m "feat: apply theme to the document root"
```

---

### Task 4 : Palettes claire et sombre dans `tokens.css`

**Files:**
- Modify: `src/styles/tokens.css`
- Create: `src/styles/tokens.test.ts`

**Interfaces:**
- Produit les blocs CSS `:root` (polices, rayons, cible tactile), `:root, [data-theme='light']` (`color-scheme: light` + couleurs/ombres claires) et `:root[data-theme='dark']` (`color-scheme: dark` + couleurs/ombres sombres).
- Nouveaux tokens présents dans les deux blocs de thème : `--line-dashed`, `--scrim`, `--shadow-button`, `--shadow-toast`.

- [ ] **Step 1: Écrire le test de contraste des tokens**

```ts
// src/styles/tokens.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')

function block(selector: RegExp): Record<string, string> {
  const match = css.match(selector)
  if (!match) throw new Error(`Bloc CSS introuvable : ${selector}`)
  const vars: Record<string, string> = {}
  for (const found of match[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    vars[found[1]] = found[2].toLowerCase()
  }
  return vars
}
const light = block(/:root,\s*\[data-theme='light'\]\s*\{([^}]*)\}/)
const dark = block(/:root\[data-theme='dark'\]\s*\{([^}]*)\}/)

function rgb(hex: string): [number, number, number] {
  const value = hex.slice(1)
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255) as [number, number, number]
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
function mix(a: string, b: string, ratio: number): string {
  const channels = rgb(a).map((c, i) => c * ratio + rgb(b)[i] * (1 - ratio))
  return '#' + channels.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')
}

const TEXT_PAIRS = [
  ['--ink', '--paper'], ['--ink', '--cream'], ['--ink', '--card'],
  ['--ink', '--sage-soft'], ['--ink', '--sage-pale'], ['--ink', '--mustard-soft'], ['--ink', '--blush-soft'],
  ['--muted', '--paper'], ['--muted', '--cream'], ['--muted', '--card'],
  ['--muted', '--sage-soft'], ['--muted', '--mustard-soft'], ['--muted', '--blush-soft'],
  ['--cream', '--ink'], ['--ink', '--terra'], ['--cream', '--sage-ink'],
  ['--sage-ink', '--sage-soft'], ['--sage-ink', '--sage-pale'], ['--sage-ink', '--card'], ['--sage-ink', '--paper'],
  ['--mustard-ink', '--mustard-soft'], ['--mustard-ink', '--card'],
  ['--blush-ink', '--blush-soft'], ['--blush-ink', '--card'], ['--blush-ink', '--paper'],
  ['--sky-ink', '--sky-soft'], ['--sky-ink', '--card'],
  ...['langage', 'maths', 'corps', 'arts', 'temps', 'vivant', 'evar'].flatMap((d) => [
    [`--d-${d}-ink`, `--d-${d}-soft`], [`--d-${d}-ink`, '--card'],
  ]),
] as const

const UI_PAIRS = [
  ['--faint', '--paper'], ['--faint', '--cream'], ['--faint', '--card'],
  ['--line-strong', '--paper'], ['--line-strong', '--cream'], ['--line-strong', '--card'],
  ['--cream', '--sage'], ['--cream', '--terra-deep'], ['--sage', '--card'], ['--sage', '--paper'],
] as const

describe('tokens de thème', () => {
  it('déclare les deux thèmes avec color-scheme', () => {
    expect(css).toMatch(/:root,\s*\[data-theme='light'\]\s*\{[^}]*color-scheme:\s*light/)
    expect(css).toMatch(/:root\[data-theme='dark'\]\s*\{[^}]*color-scheme:\s*dark/)
    for (const token of ['--line-dashed', '--scrim', '--shadow-button', '--shadow-toast']) {
      expect(css).toMatch(new RegExp(`${token}\\s*:`))
    }
  })

  for (const [theme, palette] of [['clair', light], ['sombre', dark]] as const) {
    it(`respecte les contrastes texte (${theme})`, () => {
      for (const [fg, bg] of TEXT_PAIRS) {
        expect(contrast(palette[fg], palette[bg]), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(palette['--cream'], mix(palette['--blush-ink'], palette['--ink'], 0.8))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(palette['--cream'], mix(palette['--blush-ink'], palette['--ink'], 0.74))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(palette['--mustard-ink'], mix(palette['--card'], palette['--mustard-soft'], 0.82))).toBeGreaterThanOrEqual(4.5)
      for (const [ink, soft, ratio] of [
        ['--blush-ink', '--blush-soft', 0.65],
        ['--mustard-ink', '--mustard-soft', 0.65],
        ['--sage-ink', '--sage-soft', 0.65],
        ['--sage-ink', '--sage-soft', 0.7],
      ] as const) {
        expect(contrast(mix(palette[ink], palette['--ink'], ratio), palette[soft]), `${ink} mélangé sur ${soft}`).toBeGreaterThanOrEqual(4.5)
      }
    })
    it(`respecte les contrastes d’interface (${theme})`, () => {
      for (const [fg, bg] of UI_PAIRS) {
        expect(contrast(palette[fg], palette[bg]), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(3)
      }
    })
  }
})
```

- [ ] **Step 2: Lancer le test pour vérifier l’échec**

Run: `npx vitest run src/styles/tokens.test.ts`
Expected: FAIL — bloc `:root, [data-theme='light']` introuvable.

- [ ] **Step 3: Réorganiser et compléter `src/styles/tokens.css`**

1. Garder dans un bloc `:root { ... }` commun uniquement `--font-title`, `--font-body`, `--radius-*`, `--tap-target`.
2. Ouvrir le bloc clair avec `:root, [data-theme='light'] { color-scheme: light; ... }` et y conserver **toutes les valeurs claires actuelles à l’identique**.
3. Ajouter dans le bloc clair :
   ```css
   --line-dashed: #d8c7ad;
   --scrim: rgba(20, 16, 12, 0.55);
   --shadow-button: 0 3px 0 rgba(47, 42, 36, 0.24);
   --shadow-toast: 0 14px 30px rgba(47, 42, 36, 0.24);
   ```
   (`--shadow-card`, `--shadow-sheet`, `--shadow-float` restent dans ce bloc avec leurs valeurs actuelles.)
4. Ajouter le bloc sombre avec ces valeurs (vérifiées par le test de contraste) :
   ```css
   :root[data-theme='dark'] {
     color-scheme: dark;

     --paper: #181411;
     --cream: #1f1a15;
     --card: #252019;
     --ink: #f4ead8;
     --muted: #cfc1ac;
     --faint: #a4947d;
     --line: #3d3329;
     --line-strong: #b3966e;
     --line-dashed: #5c4c3c;

     --terra: #a84430;
     --terra-dark: #c26a52;
     --terra-deep: #f0a58c;
     --sage: #7fae76;
     --sage-soft: #243024;
     --sage-ink: #a6d39a;
     --sage-pale: #2a3a28;
     --mustard: #e7b65c;
     --mustard-soft: #362b19;
     --mustard-ink: #f0c775;
     --sky: #8fb3c7;
     --sky-soft: #1f2c32;
     --sky-ink: #a3d0e4;
     --blush: #e9a6a0;
     --blush-soft: #382321;
     --blush-ink: #f4a79f;

     --d-langage: #7fae76;
     --d-langage-soft: #243024;
     --d-langage-ink: #a6d39a;
     --d-maths: #7fb3cc;
     --d-maths-soft: #1f2c32;
     --d-maths-ink: #a3d0e4;
     --d-corps: #e0876c;
     --d-corps-soft: #3a241f;
     --d-corps-ink: #f2a48c;
     --d-arts: #e0b05a;
     --d-arts-soft: #382f1a;
     --d-arts-ink: #f0c878;
     --d-temps: #c69372;
     --d-temps-soft: #33271f;
     --d-temps-ink: #dfb391;
     --d-vivant: #9cb36c;
     --d-vivant-soft: #2a3220;
     --d-vivant-ink: #bcd18f;
     --d-evar: #cf86a4;
     --d-evar-soft: #35212b;
     --d-evar-ink: #e7a6c0;

     --scrim: rgba(8, 6, 4, 0.66);
     --shadow-card: 0 2px 0 rgba(0, 0, 0, 0.24);
     --shadow-sheet: 0 18px 40px rgba(0, 0, 0, 0.55);
     --shadow-float: 0 10px 24px rgba(0, 0, 0, 0.55);
     --shadow-button: 0 3px 0 rgba(0, 0, 0, 0.45);
     --shadow-toast: 0 14px 30px rgba(0, 0, 0, 0.55);
   }
   ```

- [ ] **Step 4: Vérifier le succès**

Run: `npx vitest run src/styles/tokens.test.ts`
Expected: PASS.

- [ ] **Step 5: Committer**

```bash
git add src/styles/tokens.css src/styles/tokens.test.ts
git commit -m "feat: add dark palette tokens"
```

---

### Task 5 : Script de démarrage sans éclair et premiers tests E2E

**Files:**
- Modify: `index.html`
- Create: `e2e/theme.spec.ts`

**Interfaces:**
- Consomme la clé `theme-preference` et les attributs `data-theme` / `meta[name="theme-color"]`.

- [ ] **Step 1: Écrire les tests E2E dans `e2e/theme.spec.ts`**

```ts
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
})
```

- [ ] **Step 2: Lancer les tests pour vérifier l’échec du script de démarrage**

Run: `npx playwright test e2e/theme.spec.ts --project=chromium`
Expected: les deux tests « script de démarrage » échouent (pas d’attribut `data-theme` sans l’application) ; le test système peut déjà passer grâce aux tâches 2 et 3.

- [ ] **Step 3: Ajouter le script inline dans `index.html`**

Dans le `<head>`, après les métadonnées et avant la fin du `<head>` :

```html
<script>
  (function () {
    var preference = 'system'
    try {
      preference = localStorage.getItem('theme-preference') || 'system'
    } catch (error) {}
    var theme =
      preference === 'light' || preference === 'dark'
        ? preference
        : window.matchMedia &&
            window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
    document.documentElement.setAttribute('data-theme', theme)
  })()
</script>
```

Ne pas modifier `apple-mobile-web-app-status-bar-style="default"` ni le `meta name="theme-color"` statique.

- [ ] **Step 4: Vérifier le succès**

Run: `npx playwright test e2e/theme.spec.ts --project=chromium`
Expected: PASS (3 tests).

- [ ] **Step 5: Committer**

```bash
git add index.html e2e/theme.spec.ts
git commit -m "feat: apply theme before first paint"
```

---

### Task 6 : Carte Apparence dans Profil

**Files:**
- Create: `src/features/settings/AppearanceSection.tsx`
- Test: `src/features/settings/AppearanceSection.test.tsx`
- Modify: `src/features/settings/SettingsScreen.tsx`, `src/features/settings/settings.module.css`, `e2e/theme.spec.ts`

**Interfaces:**
- Consomme : `useTheme`, `setThemePreference` (tâche 2), `useToast` (`@/ui/useToast`).
- Produit : `AppearanceSection(): JSX.Element` sans props, monté dans `SettingsScreen` juste après la carte **Les élèves**.

Contenu imposé :
- `<section className={styles.card} aria-labelledby="appearance-heading">` contenant un `<fieldset>` avec `<legend id="appearance-heading" className={styles.appearanceLegend}>Apparence</legend>`, la description `<p className={styles.hint}>Choisis comment l’application s’affiche sur cet appareil.</p>`, puis trois `<label className={styles.appearanceOption}>` avec `<input type="radio" name="theme-preference" value="..." checked={...} onChange={...} />` et le libellé. Ordre : `system` (« Comme l’appareil »), `light` (« Clair »), `dark` (« Sombre »).
- `onChange` appelle `setThemePreference(value)` ; si le retour est `false`, `showToast('Le thème n’a pas pu être enregistré sur cet appareil.')`.
- Styles dans `settings.module.css` : `appearanceLegend` reprend le style de `.sectionTitle` avec `padding: 0` ; `appearanceOption` pleine largeur, `min-height: var(--tap-target)`, bordure `var(--line-strong)`, fond `var(--card)`, texte `var(--ink)`, focus `outline: 2px solid var(--ink)` via `:focus-within` ; radio `accent-color: var(--sage)`, 20 × 20 px, `flex: none`. Aucune couleur en dur.

- [ ] **Step 1: Écrire les tests d’intégration**

Créer `src/features/settings/AppearanceSection.test.tsx` avec `renderApp({ route: '/settings' })`, `acknowledgePrivacy()` (`localStorage.setItem('privacy-ack', '1')`) avant chaque rendu et un helper `installMatchMedia` identique à celui de la tâche 2. Nettoyer en `afterEach` : `localStorage.clear()`, `delete document.documentElement.dataset.theme`, restaurer `window.matchMedia` et `meta[name="theme-color"]` (`#FBF6EC`), `vi.restoreAllMocks()`.

```tsx
it('affiche les trois options avec Comme l’appareil coché par défaut', ...)
// group 'Apparence' ; radios 'Comme l’appareil', 'Clair', 'Sombre' ; system coché ; html data-theme='light'

it('applique et enregistre Sombre', ...)
// user.click(radio 'Sombre') → localStorage 'dark', html data-theme='dark', radio Sombre coché

it('force Clair quand le système est sombre puis revient au système', ...)
// installMatchMedia(true) → data-theme='dark' ; Clair → localStorage 'light', data-theme='light' ;
// Comme l’appareil → localStorage 'system', data-theme='dark'

it('suit le changement système en mode Comme l’appareil et l’ignore en mode forcé', ...)
// setDark(false) dans act → data-theme='light' ; Clair puis setDark(true) → reste 'light'

it('prévient si l’enregistrement échoue mais applique le thème', ...)
// spy Storage.prototype.setItem qui jette ; click Sombre → html data-theme='dark',
// toast role=status contient 'Le thème n’a pas pu être enregistré sur cet appareil.', localStorage vide

it('se synchronise avec un autre onglet', ...)
// dispatch act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'theme-preference', newValue: 'dark' })))
// → radio Sombre cochée, html data-theme='dark'
```

- [ ] **Step 2: Lancer les tests pour vérifier l’échec**

Run: `npx vitest run src/features/settings/AppearanceSection.test.tsx`
Expected: FAIL — carte/radios introuvables.

- [ ] **Step 3: Implémenter `AppearanceSection.tsx`, les styles et le montage**

Créer le composant, ajouter les styles dans `settings.module.css`, importer `AppearanceSection` dans `SettingsScreen.tsx` et l’insérer juste après la carte **Les élèves** (avant le bloc `{settings === undefined ? ...}`).

- [ ] **Step 4: Compléter `e2e/theme.spec.ts`**

Ajouter :

```ts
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
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run src/features/settings/AppearanceSection.test.tsx src/features/settings/SettingsScreen.test.tsx`
Expected: PASS.
Run: `npx playwright test e2e/theme.spec.ts --project=chromium`
Expected: PASS (5 tests).

- [ ] **Step 6: Committer**

```bash
git add src/features/settings/AppearanceSection.tsx src/features/settings/AppearanceSection.test.tsx src/features/settings/SettingsScreen.tsx src/features/settings/settings.module.css e2e/theme.spec.ts
git commit -m "feat: add appearance setting in profile"
```

---

### Task 7 : Supprimer les couleurs codées en dur des CSS Modules

**Files:**
- Modify: `src/ui/Sheet.module.css`, `src/ui/Toast.module.css`, `src/ui/Button.module.css`, `src/features/settings/settings.module.css`, `src/features/capture/capture.module.css`, `src/features/dossier/dossier.module.css`, `src/features/programme/programme.module.css`, `src/features/bilans/preview.module.css`, `src/features/class/ClassScreen.module.css`, `src/styles/tokens.test.ts`

**Interfaces:**
- Consomme les tokens `--scrim`, `--shadow-button`, `--shadow-toast`, `--line-dashed`, `--shadow-*`, `--terra`, `--sage-ink`, `--ink`, `--card` (tâche 4).

- [ ] **Step 1: Ajouter le test statique anti-couleurs en dur**

Dans `src/styles/tokens.test.ts`, ajouter :

```ts
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

it('n’utilise aucune couleur codée en dur dans les CSS Modules', () => {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (entry.name.endsWith('.module.css')) files.push(path)
    }
  }
  walk(root)
  expect(files.length).toBeGreaterThan(10)
  for (const file of files) {
    const content = readFileSync(file, 'utf8')
    expect(content, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/)
  }
})
```

(`readFileSync` est déjà importé en tête de `tokens.test.ts` ; ne pas le réimporter.)

- [ ] **Step 2: Lancer le test pour vérifier l’échec**

Run: `npx vitest run src/styles/tokens.test.ts`
Expected: FAIL — occurrences `rgba`/hex dans les CSS Modules.

- [ ] **Step 3: Remplacer les couleurs en dur**

Appliquer exactement ces remplacements :

| Fichier | Remplacement |
|---|---|
| `src/ui/Sheet.module.css` | `.backdrop` : `background-color: var(--scrim);` |
| `src/ui/Toast.module.css` | `.toast` : `box-shadow: var(--shadow-toast);` |
| `src/ui/Button.module.css` | les trois `box-shadow: 0 3px 0 rgba(...)` → `box-shadow: var(--shadow-button);` |
| `src/features/settings/settings.module.css` | `.studentsLink` : `box-shadow: var(--shadow-button);` |
| `src/features/capture/capture.module.css` | `.studentCard:hover` : `box-shadow: 0 5px 0 color-mix(in srgb, var(--ink) 4.5%, transparent);` ; `.viewfinder` : `box-shadow: var(--shadow-sheet);` ; `.frame` : points en `color-mix(in srgb, var(--ink) 5.5%, transparent)` ; `.focus` : bordure `color-mix(in srgb, var(--ink) 24%, transparent)` ; `.focus::before, .focus::after` : `2px solid color-mix(in srgb, var(--ink) 38%, transparent)` ; `.successCheck` : `box-shadow: 0 10px 0 color-mix(in srgb, var(--sage-ink) 14%, transparent);` |
| `src/features/dossier/dossier.module.css` | `.stat` : `background-color: color-mix(in srgb, var(--card) 82%, transparent);` ; `.row:active` : `color-mix(in srgb, var(--ink) 4.5%, transparent)` ; `.row:hover` : `color-mix(in srgb, var(--ink) 3%, transparent)` ; `.noPhotoLink` : `border: 1.5px dashed var(--line-dashed);` et `background-color: color-mix(in srgb, var(--card) 50%, transparent);` ; `.fab` second ombre : `0 14px 24px color-mix(in srgb, var(--terra) 24%, transparent)` |
| `src/features/programme/programme.module.css` | `.rowItem:active` : `color-mix(in srgb, var(--ink) 4.5%, transparent)` ; `.rowItem:hover` : `color-mix(in srgb, var(--ink) 3%, transparent)` |
| `src/features/bilans/preview.module.css` | `.sheet` : `box-shadow: 0 14px 30px color-mix(in srgb, var(--ink) 10%, transparent);` |
| `src/features/class/ClassScreen.module.css` | `.card:hover` (ligne 201) : `box-shadow: 0 7px 0 color-mix(in srgb, var(--ink) 5%, transparent);` |

Ne pas toucher aux `color-mix` existants qui mélangent déjà des tokens, ni aux styles de polices/rayons.

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/styles/tokens.test.ts`
Expected: PASS (tous les tests de `tokens.test.ts`).

- [ ] **Step 5: Committer**

```bash
git add src/ui/Sheet.module.css src/ui/Toast.module.css src/ui/Button.module.css src/features/settings/settings.module.css src/features/capture/capture.module.css src/features/dossier/dossier.module.css src/features/programme/programme.module.css src/features/bilans/preview.module.css src/features/class/ClassScreen.module.css src/styles/tokens.test.ts
git commit -m "fix: use theme tokens for remaining colors"
```

---

### Task 8 : Aperçu A4 toujours clair

**Files:**
- Modify: `src/features/bilans/BilanSheet.tsx`, `src/features/bilans/BilanPreviewScreen.test.tsx`, `e2e/theme.spec.ts`

**Interfaces:**
- L’article `.sheet` porte `data-theme="light"` ; les tokens clairs s’appliquent à son sous-arbre via `[data-theme='light']`.

- [ ] **Step 1: Écrire les assertions en échec**

Dans `BilanPreviewScreen.test.tsx`, premier test (« affiche l’aperçu A4… ») ajouter :

```ts
expect(
  screen.getByRole('article', { name: 'Aperçu de la feuille A4 de Léa' }),
).toHaveAttribute('data-theme', 'light')
```

Dans `e2e/theme.spec.ts`, ajouter :

```ts
test('l’aperçu A4 reste clair en thème sombre', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('privacy-ack', '1')
    localStorage.setItem('theme-preference', 'dark')
  })
  await page.clock.setFixedTime(new Date('2026-11-07T10:00:00'))
  await addStudent(page, 'Léa', 'MS')
  const students = await readDb(page, 'students')
  const studentId = String(students[0]?.id)
  await seedValidation(page, {
    studentId, objectiveId: 'lang-vocabulaire-01', date: '2026-10-12', withPhoto: true,
  })
  await gotoRoute(page, `/bilans/${studentId}?period=1&year=2026-2027`)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const sheet = page.getByRole('article', { name: 'Aperçu de la feuille A4 de Léa' })
  await expect(sheet).toHaveAttribute('data-theme', 'light')
  await expect(sheet).toHaveCSS('background-color', 'rgb(255, 252, 246)')
  await expect(sheet).toHaveCSS('color', 'rgb(47, 42, 36)')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(24, 20, 17)')
})
```

Mettre à jour l’import de `e2e/theme.spec.ts` : `import { addStudent, gotoRoute, readDb, seedValidation } from './helpers'`.

- [ ] **Step 2: Lancer les tests pour vérifier l’échec**

Run: `npx vitest run src/features/bilans/BilanPreviewScreen.test.tsx`
Expected: FAIL — attribut `data-theme` absent.

- [ ] **Step 3: Ajouter `data-theme="light"` à l’article de `BilanSheet.tsx`**

```tsx
<article
  className={styles.sheet}
  data-theme="light"
  aria-label={`Aperçu de la feuille A4 de ${model.student.firstName}`}
>
```

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/features/bilans/BilanPreviewScreen.test.tsx`
Expected: PASS.
Run: `npx playwright test e2e/theme.spec.ts --project=chromium`
Expected: PASS (6 tests).

- [ ] **Step 5: Committer**

```bash
git add src/features/bilans/BilanSheet.tsx src/features/bilans/BilanPreviewScreen.test.tsx e2e/theme.spec.ts
git commit -m "feat: keep printed report preview light in dark mode"
```

---

### Task 9 : Scans axe sombres et persistance hors ligne

**Files:**
- Modify: `e2e/a11y.spec.ts`, `e2e/webkit.spec.ts`, `e2e/offline.spec.ts`

**Interfaces:**
- Aucun nouvel export ; les helpers `expectNoAxeViolations` acceptent un troisième paramètre optionnel `colorScheme?: 'light' | 'dark'`.

- [ ] **Step 1: Étendre `e2e/a11y.spec.ts`**

Modifier `expectNoAxeViolations(page: Page, label: string, colorScheme?: 'light' | 'dark')` pour appeler :

```ts
await page.emulateMedia({
  reducedMotion: 'reduce',
  ...(colorScheme === undefined ? {} : { colorScheme }),
})
```

Remplacer la boucle `test.describe('conformité WCAG 2.1/2.2 AA')` par une double boucle :

```ts
for (const colorScheme of ['light', 'dark'] as const) {
  for (const auditCase of AUDIT_CASES) {
    test(`écran « ${auditCase.label} » (${colorScheme}) sans violation axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      const seeded = await seed(page)
      await gotoRoute(page, auditCase.route(seeded))
      await auditCase.ready(page, seeded)
      await expect(page).toHaveTitle(auditCase.title)
      await expectNoAxeViolations(page, `${auditCase.label} (${colorScheme})`, colorScheme)
    })
  }
}
```

- [ ] **Step 2: Étendre `e2e/webkit.spec.ts`**

Même adaptation de `expectNoAxeViolations(page, label, colorScheme?)`. Dans le test « les écrans principaux ne présentent aucune violation axe », envelopper les `cases` dans une boucle `for (const colorScheme of ['light', 'dark'] as const)` : avant `gotoRoute`, `await page.emulateMedia({ colorScheme })`, et appeler `await expectNoAxeViolations(page, `${auditCase.label} (${colorScheme})`, colorScheme)`. Le test reste unique (8 scans).

- [ ] **Step 3: Étendre `e2e/offline.spec.ts`**

Après la première vérification du titre/navigation au chargement en ligne (après `await expect(page.getByRole(...)).toBeVisible()` de la classe), ajouter :

```ts
await page.evaluate(() => localStorage.setItem('theme-preference', 'dark'))
```

Puis, après le rechargement hors ligne et les vérifications de la classe, ajouter :

```ts
await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
```

Le premier `page.reload()` déjà présent avant la coupure réseau applique le thème sombre via le script de démarrage ; le rechargement hors ligne doit le conserver.

- [ ] **Step 4: Lancer les vérifications**

Run: `npx playwright test e2e/a11y.spec.ts --project=chromium`
Expected: PASS — 58 tests (48 scans d’états + 10 tests clavier/focus/reflow).
Run: `npx playwright test --project=webkit`
Expected: PASS — 6 tests (dont le scan double thème).
Run: `npm run build` puis `npm run test:e2e:offline`
Expected: PASS — 1 test.

- [ ] **Step 5: Committer**

```bash
git add e2e/a11y.spec.ts e2e/webkit.spec.ts e2e/offline.spec.ts
git commit -m "test: audit dark theme accessibility and offline persistence"
```

---

### Task 10 : Documentation, compteurs et vérification finale

**Files:**
- Modify: `README.md`, `CHANGELOG.md`, `docs/GUIDE-UTILISATION.md`, `docs/accessibility/AUDIT-WCAG-RGAA.md`, `docs/legal/INFORMATION-RGPD-FAMILLES.md`, `docs/README.md`

- [ ] **Step 1: Mettre à jour la documentation**

- `README.md` : ajouter une puce **Apparence** dans **Fonctionnalités** (mode clair, sombre ou comme l’appareil, choix dans **Profil → Apparence**, choix local à l’appareil hors sauvegarde, aperçu A4 et PDF toujours blancs) ; dans **Accessibilité**, mentionner que les 24 états sont désormais scannés par axe dans les deux thèmes sur Chromium et les 4 écrans WebKit dans les deux thèmes ; ajouter une limite connue sur la barre d’état iOS (`default` conservé, peut rester claire en sombre sur anciens iOS). Remplacer les compteurs de tests (ligne « État ») par les nombres réels obtenus à l’étape 2.
- `CHANGELOG.md` : sous `## [Unreleased]`, ajouter `### Ajouté` avec le mode sombre (3 options, défaut appareil, persistance locale, pas de flash, A4/PDF clairs) et `### Modifié` si nécessaire (aucune couleur en dur dans les CSS Modules, `theme-color` dynamique) ; ajouter les compteurs de tests réels.
- `docs/GUIDE-UTILISATION.md` : dans la liste du **Profil** (§10), ajouter **Apparence** en premier ou après **Les élèves** ; ajouter un paragraphe « Choisir le thème clair ou sombre » expliquant les trois options, l’application immédiate, la conservation par appareil, l’aperçu A4/PDF toujours clair et la barre d’état iOS `default`. Mettre à jour la date de rédaction.
- `docs/accessibility/AUDIT-WCAG-RGAA.md` : dans la révision datée du 20 décembre 2026, ajouter que les scans axe couvrent désormais les deux thèmes (24 états × 2 sur Chromium, 4 écrans × 2 sur WebKit), mentionner le test unitaire de contraste des tokens et les 58 tests Chromium ; mettre à jour les compteurs concernés et la ligne de révision.
- `docs/legal/INFORMATION-RGPD-FAMILLES.md` : § 8, remplacer la puce localStorage par « **localStorage** pour mémoriser que la notice de confidentialité a été lue et la préférence d’affichage (thème clair, sombre ou comme l’appareil) ; » et ajouter au tableau § 11 une ligne `20 décembre 2026 | 0.2 (brouillon) | Mention de la préférence de thème locale`.
- `docs/README.md` : mettre à jour les dates des documents modifiés et ajouter, dans « État des documents », les lignes pour `superpowers/specs/2026-12-20-mode-sombre-design.md` (validé) et `superpowers/plans/2026-12-20-mode-sombre.md`.

- [ ] **Step 2: Lancer toute la vérification**

```bash
npm run test:run
npm run lint
npm run typecheck
npm run build
npm run test:e2e
npm run test:e2e:offline
```

Expected: tout passe. Noter les compteurs réels (tests unitaires, tests E2E Chromium/WebKit, test hors ligne) et les reporter dans `README.md`, `CHANGELOG.md` et l’audit si besoin, puis relancer `npm run lint` si des fichiers ont changé.

- [ ] **Step 3: Committer**

```bash
git add README.md CHANGELOG.md docs/GUIDE-UTILISATION.md docs/accessibility/AUDIT-WCAG-RGAA.md docs/legal/INFORMATION-RGPD-FAMILLES.md docs/README.md
git commit -m "docs: document dark mode"
```
