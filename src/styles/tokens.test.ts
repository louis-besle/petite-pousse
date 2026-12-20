// @vitest-environment node
// src/styles/tokens.test.ts
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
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
