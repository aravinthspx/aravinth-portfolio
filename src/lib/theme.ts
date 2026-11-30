import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'aravinth-theme'
const mq = () => window.matchMedia('(prefers-color-scheme: dark)')

/** The saved choice, or null when the visitor hasn't chosen (then the night theme is used). */
function saved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

// Night is the site's default look; only an explicit choice from the theme switch changes it.
const effective = (): Theme => saved() ?? 'dark'

/** Applies a theme to <html> and the browser chrome colour. */
export function applyTheme(t: Theme) {
  document.documentElement.setAttribute('data-theme', t)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0b0b0b' : '#fbfbfa')
}

/** Current theme plus a toggle that saves the choice. Kept in sync across components and tabs. */
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(effective)

  const setTheme = useCallback((t: Theme) => {
    try {
      localStorage.setItem(KEY, t)
    } catch {
      /* storage unavailable: still apply for this visit */
    }
    applyTheme(t)
    setThemeState(t)
    window.dispatchEvent(new CustomEvent('themechange'))
  }, [])

  useEffect(() => {
    const sync = () => setThemeState(effective())
    const onSystem = () => {
      if (saved()) return
      applyTheme(effective())
      sync()
    }
    const m = mq()
    window.addEventListener('themechange', sync)
    window.addEventListener('storage', sync)
    m.addEventListener('change', onSystem)
    return () => {
      window.removeEventListener('themechange', sync)
      window.removeEventListener('storage', sync)
      m.removeEventListener('change', onSystem)
    }
  }, [])

  return { theme, setTheme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}
