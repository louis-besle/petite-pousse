import type { ThemePreference } from '@/lib/theme'
import { setThemePreference, useTheme } from '@/lib/themeStore'
import { useToast } from '@/ui/useToast'
import styles from './settings.module.css'

const SAVE_ERROR = 'Le thème n’a pas pu être enregistré sur cet appareil.'

const OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'Comme l’appareil' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
]

/** Choix du thème propre à cet appareil, appliqué immédiatement. */
export function AppearanceSection() {
  const { preference } = useTheme()
  const { showToast } = useToast()

  function handleChange(next: ThemePreference): void {
    const saved = setThemePreference(next)
    if (!saved) showToast(SAVE_ERROR)
  }

  return (
    <section className={styles.card} aria-labelledby="appearance-heading">
      <fieldset className={styles.appearanceGroup}>
        <legend id="appearance-heading" className={styles.appearanceLegend}>
          Apparence
        </legend>
        <p className={styles.hint}>
          Choisis comment l’application s’affiche sur cet appareil.
        </p>
        {OPTIONS.map((option) => (
          <label key={option.value} className={styles.appearanceOption}>
            <input
              type="radio"
              name="theme-preference"
              value={option.value}
              checked={preference === option.value}
              onChange={() => handleChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
    </section>
  )
}
