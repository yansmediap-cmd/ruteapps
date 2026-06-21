export const ACTIVE_ROUTE_STORAGE_KEY = 'honda_babel_active_route_id'

export function getStoredActiveRouteId() {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(ACTIVE_ROUTE_STORAGE_KEY) || null
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') console.error('[activeRoute] Failed to read localStorage', err)
    return null
  }
}

export function setStoredActiveRouteId(routeId) {
  if (typeof window === 'undefined') return
  try {
    if (routeId) {
      window.localStorage.setItem(ACTIVE_ROUTE_STORAGE_KEY, routeId)
    } else {
      window.localStorage.removeItem(ACTIVE_ROUTE_STORAGE_KEY)
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('honda-babel-active-route-change', { detail: { routeId: routeId || null } }))
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') console.error('[activeRoute] Failed to write localStorage', err)
  }
}
