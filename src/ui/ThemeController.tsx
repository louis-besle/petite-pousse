import { useEffect } from 'react'
import { useTheme } from '@/lib/themeStore'

/**
 * Applique le thème résolu au document : `data-theme` sur `<html>` et couleur
 * de la barre du navigateur depuis `--paper` quand un meta `theme-color` existe.
 */
export function ThemeController(): null {
  const { resolved } = useTheme()

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved

    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta === null) return

    const paper = getComputedStyle(root).getPropertyValue('--paper').trim()
    if (paper !== '') {
      meta.content = paper
    }
  }, [resolved])

  return null
}
