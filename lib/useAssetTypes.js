'use client'

import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { ASSET_TYPES as FALLBACK_TYPES } from '@/lib/constants'

const AssetTypesContext = createContext(null)

export function AssetTypesProvider({ children }) {
  const [types, setTypes] = useState([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    try {
      const res = await fetch('/api/asset-types')
      if (!res.ok) throw new Error('Failed to load')
      const data = await res.json()
      const list = (data.asset_types || []).map(t => ({
        id: t.id,
        value: t.key,
        key: t.key,
        label: t.label,
        color: t.color,
        icon: t.icon || '●',
        is_active: t.is_active !== false,
      }))
      setTypes(list.length > 0 ? list : FALLBACK_TYPES.map(t => ({ ...t, id: t.value, key: t.value, is_active: true })))
    } catch {
      setTypes(FALLBACK_TYPES.map(t => ({ ...t, id: t.value, key: t.value, is_active: true })))
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  const getTypeMeta = useCallback((type) => {
    return types.find(t => t.value === type || t.key === type) || { value: type, key: type, label: type, color: '#6B7280', icon: '●', is_active: true }
  }, [types])

  const activeTypes = types.filter(t => t.is_active)

  return (
    <AssetTypesContext.Provider value={{ types, activeTypes, loaded, reload, getTypeMeta }}>
      {children}
    </AssetTypesContext.Provider>
  )
}

export function useAssetTypes() {
  const ctx = useContext(AssetTypesContext)
  if (!ctx) {
    // Fallback if used outside provider
    return {
      types: FALLBACK_TYPES.map(t => ({ ...t, id: t.value, key: t.value, is_active: true })),
      activeTypes: FALLBACK_TYPES.map(t => ({ ...t, id: t.value, key: t.value, is_active: true })),
      loaded: true,
      reload: async () => {},
      getTypeMeta: (type) => FALLBACK_TYPES.find(t => t.value === type) || FALLBACK_TYPES[0],
    }
  }
  return ctx
}
