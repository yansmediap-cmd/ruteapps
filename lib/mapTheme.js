const MAP_THEME_STORAGE_KEY = 'honda-babel-map-theme'

export const MAP_THEMES = {
  ASSET_FOCUS: 'asset-focus',
  LIGHT: 'light',
  DARK: 'dark',
}

export function normalizeMapTheme(theme) {
  if (theme === MAP_THEMES.ASSET_FOCUS || theme === MAP_THEMES.LIGHT || theme === MAP_THEMES.DARK) return theme
  return MAP_THEMES.ASSET_FOCUS
}

export function getStoredMapTheme() {
  if (typeof window === 'undefined') return MAP_THEMES.ASSET_FOCUS
  try {
    return normalizeMapTheme(window.localStorage.getItem(MAP_THEME_STORAGE_KEY))
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') console.error('[mapTheme] Failed to read localStorage', err)
    return MAP_THEMES.ASSET_FOCUS
  }
}

export function setStoredMapTheme(theme) {
  if (typeof window === 'undefined') return
  const nextTheme = normalizeMapTheme(theme)
  try {
    window.localStorage.setItem(MAP_THEME_STORAGE_KEY, nextTheme)
    window.dispatchEvent(new CustomEvent('honda-babel-map-theme-change', { detail: { theme: nextTheme } }))
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') console.error('[mapTheme] Failed to write localStorage', err)
  }
}
