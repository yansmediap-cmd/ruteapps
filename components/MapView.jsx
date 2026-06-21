'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { BELITUNG_CENTER } from '@/lib/constants'
import { useAssetTypes } from '@/lib/useAssetTypes'
import { loadGoogleMaps } from '@/lib/googleMapsClient'
import { getStoredMapTheme, MAP_THEMES } from '@/lib/mapTheme'

function safePoint(point) {
  const lat = Number(point?.lat ?? point?.latitude)
  const lng = Number(point?.lng ?? point?.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return { lat, lng }
}

function markerSvg(color = '#DC2626', icon = '•', opacity = 1) {
  const encoded = encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54">
      <filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#000" flood-opacity="0.45"/></filter>
      <path filter="url(#s)" opacity="${opacity}" d="M22 52s17-17.2 17-31A17 17 0 1 0 5 21c0 13.8 17 31 17 31z" fill="${color}" stroke="#fff" stroke-width="3"/>
      <circle cx="22" cy="21" r="10" fill="rgba(255,255,255,.22)" stroke="rgba(0,0,0,.18)" stroke-width="1"/>
      <text x="22" y="26" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="800" fill="#fff">${String(icon || '•').slice(0, 2)}</text>
    </svg>`)
  return `data:image/svg+xml;charset=UTF-8,${encoded}`
}

function routeMarkerSvg(color, label) {
  const encoded = encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 38 38">
      <circle cx="19" cy="19" r="15" fill="${color}" stroke="#fff" stroke-width="3"/>
      <text x="19" y="24" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="900" fill="#fff">${label}</text>
    </svg>`)
  return `data:image/svg+xml;charset=UTF-8,${encoded}`
}

function clearOverlays(ref) {
  ref.current.forEach(item => item?.setMap?.(null))
  ref.current = []
}

const ASSET_FOCUS_MAP_STYLES = [
  // Asset Focus Mode: hide all default Google POIs so app overlays become the focus.
  { featureType: 'poi', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.attraction', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.business', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.government', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.medical', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.place_of_worship', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.school', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.sports_complex', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit.station', elementType: 'all', stylers: [{ visibility: 'off' }] },

  // Remove default map icons that look like POI markers, while keeping useful text labels.
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape.man_made', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape.natural', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },

  // Keep required context visible: roads, administrative names, beaches/coast, rivers, water, borders.
  { featureType: 'road', elementType: 'geometry', stylers: [{ visibility: 'on' }] },
  { featureType: 'road', elementType: 'labels.text', stylers: [{ visibility: 'on' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ visibility: 'on' }, { color: '#94a3b8' }] },
  { featureType: 'administrative', elementType: 'labels.text', stylers: [{ visibility: 'on' }] },
  { featureType: 'administrative.country', elementType: 'labels.text', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative.land_parcel', elementType: 'all', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ visibility: 'on' }] },
  { featureType: 'landscape.natural', elementType: 'labels.text', stylers: [{ visibility: 'on' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#9bd3f1' }] },
  { featureType: 'water', elementType: 'labels.text', stylers: [{ visibility: 'on' }, { color: '#0f5f9d' }] },
]

function googleColorScheme(google, theme) {
  if (!google?.maps?.ColorScheme) return undefined
  return theme === MAP_THEMES.DARK ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT
}

function mapStylesForTheme(theme) {
  return theme === MAP_THEMES.ASSET_FOCUS ? ASSET_FOCUS_MAP_STYLES : null
}

export default function MapView({
  assets = [],
  onMarkerClick = () => { },
  focusAsset,
  onMapClick,
  height = '100%',
  center,
  zoom,
  picker = false,
  multiPoint = false,
  routePoints = null,
  routeGeometry = null,
  fallbackMode = false,
  routeEditable = false,
  onRoutePointsChange,
  coveredIds = null,
  fitRouteBounds = false,
  routeFocusPoint = null,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const overlaysRef = useRef([])
  const routeOverlaysRef = useRef([])
  const pickerMarkerRef = useRef(null)
  const listenersRef = useRef([])
  const [google, setGoogle] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [mapTheme, setMapTheme] = useState(MAP_THEMES.ASSET_FOCUS)
  const [clientRouteGeometry, setClientRouteGeometry] = useState(null)
  const { getTypeMeta } = useAssetTypes()

  const c = center || BELITUNG_CENTER
  const safeLat = Number.isFinite(Number(c.lat)) ? Number(c.lat) : BELITUNG_CENTER.lat
  const safeLng = Number.isFinite(Number(c.lng)) ? Number(c.lng) : BELITUNG_CENTER.lng
  const safeZoom = zoom || c.zoom || BELITUNG_CENTER.zoom
  const safeRoutePoints = useMemo(() => (Array.isArray(routePoints) ? routePoints.map(safePoint).filter(Boolean) : null), [routePoints])
  const safeRouteGeometry = useMemo(() => (Array.isArray(routeGeometry) ? routeGeometry.map(safePoint).filter(Boolean) : null), [routeGeometry])

  // Load Google Maps SDK
  useEffect(() => {
    let alive = true
    setLoadError('')

    loadGoogleMaps()
      .then(g => { if (alive) { setGoogle(g); setLoadError('') } })
      .catch(err => {
        if (!alive) return
        const msg = err?.message || 'Google Maps gagal dimuat'
        console.error('[MapView] Google Maps load error:', msg)
        setLoadError(msg)
      })

    return () => { alive = false }
  }, [retryCount])

  // Listen for Google Maps auth errors at window level
  useEffect(() => {
    const handleAuthError = () => {
      setLoadError('Google Maps API key error. Periksa konfigurasi API key di Google Cloud Console (pastikan HTTP referrer mengizinkan domain ini).')
    }
    // Google Maps emits a global 'gm-authfailure' callback
    window.gm_authFailure = handleAuthError

    return () => {
      if (window.gm_authFailure === handleAuthError) {
        delete window.gm_authFailure
      }
    }
  }, [])

  useEffect(() => {
    setMapTheme(getStoredMapTheme())
    const syncTheme = (event) => setMapTheme(event.detail?.theme || getStoredMapTheme())
    window.addEventListener('honda-babel-map-theme-change', syncTheme)
    window.addEventListener('storage', syncTheme)
    return () => {
      window.removeEventListener('honda-babel-map-theme-change', syncTheme)
      window.removeEventListener('storage', syncTheme)
    }
  }, [])

  // Create map instance
  useEffect(() => {
    if (!google || !containerRef.current) return

    // If mapRef already exists for this container, just update center/zoom
    if (mapRef.current) {
      return
    }

    try {
      mapRef.current = new google.maps.Map(containerRef.current, {
        center: { lat: safeLat, lng: safeLng },
        zoom: safeZoom,
        mapTypeId: 'roadmap',
        clickableIcons: false,
        fullscreenControl: true,
        streetViewControl: false,
        mapTypeControl: false,
        gestureHandling: 'greedy',
        colorScheme: googleColorScheme(google, mapTheme),
        styles: mapStylesForTheme(mapTheme),
      })
    } catch (err) {
      console.error('[MapView] Map creation failed:', err)
      setLoadError('Gagal membuat peta Google Maps. ' + (err?.message || ''))
    }
  }, [google, safeLat, safeLng, safeZoom, mapTheme])

  useEffect(() => {
    const map = mapRef.current
    if (!google || !map) return
    map.setOptions({ styles: mapStylesForTheme(mapTheme), mapTypeId: 'roadmap', colorScheme: googleColorScheme(google, mapTheme) })
  }, [google, mapTheme])

  // Click listeners
  useEffect(() => {
    const map = mapRef.current
    if (!google || !map) return
    listenersRef.current.forEach(listener => listener.remove())
    listenersRef.current = []
    if (picker || multiPoint || onMapClick) {
      const listener = map.addListener('click', (e) => {
        const latlng = { lat: e.latLng.lat(), lng: e.latLng.lng() }
        if (multiPoint && onRoutePointsChange) {
          onRoutePointsChange([...(Array.isArray(routePoints) ? routePoints : []), { ...latlng, label: '' }])
        } else if (onMapClick) {
          onMapClick(latlng)
        }
      })
      listenersRef.current.push(listener)
    }
    return () => {
      listenersRef.current.forEach(listener => listener.remove())
      listenersRef.current = []
    }
  }, [google, picker, multiPoint, onMapClick, onRoutePointsChange, routePoints])

  // Asset markers
  useEffect(() => {
    const map = mapRef.current
    if (!google || !map || picker) return
    clearOverlays(overlaysRef)
    const hasFilter = coveredIds && coveredIds.size > 0
      ; (Array.isArray(assets) ? assets : []).forEach(asset => {
        const pos = safePoint(asset)
        if (!pos) return
        const meta = getTypeMeta(asset.type)
        const dimmed = hasFilter && !coveredIds.has(asset.id)
        const marker = new google.maps.Marker({
          position: pos,
          map,
          title: asset.name || 'Asset',
          opacity: dimmed ? 0.45 : 1,
          icon: {
            url: markerSvg(meta.color, meta.icon, dimmed ? 0.35 : 1),
            scaledSize: new google.maps.Size(44, 54),
            anchor: new google.maps.Point(22, 52),
          },
        })
        marker.addListener('click', () => onMarkerClick(asset))
        overlaysRef.current.push(marker)
      })
    return () => clearOverlays(overlaysRef)
  }, [google, assets, picker, coveredIds, getTypeMeta, onMarkerClick])

  // Picker center sync
  useEffect(() => {
    const map = mapRef.current
    if (!google || !map) return
    if (picker && !multiPoint) {
      map.setCenter({ lat: safeLat, lng: safeLng })
      map.setZoom(safeZoom)
    }
  }, [google, picker, multiPoint, safeLat, safeLng, safeZoom])

  // Focus asset pan
  useEffect(() => {
    const map = mapRef.current
    if (!google || !map) return
    const pos = safePoint(focusAsset)
    if (!pos) return
    map.panTo(pos)
    map.setZoom(15)
  }, [google, focusAsset])

  // Picker marker
  useEffect(() => {
    const map = mapRef.current
    if (!google || !map || !picker || multiPoint) return
    const pos = safePoint(focusAsset)
    if (!pos) return
    if (pickerMarkerRef.current) pickerMarkerRef.current.setMap(null)
    pickerMarkerRef.current = new google.maps.Marker({
      position: pos,
      map,
      draggable: false,
      title: 'Lokasi asset',
      icon: { url: markerSvg('#DC2626', '×'), scaledSize: new google.maps.Size(44, 54), anchor: new google.maps.Point(22, 52) },
    })
    return () => {
      if (pickerMarkerRef.current) pickerMarkerRef.current.setMap(null)
      pickerMarkerRef.current = null
    }
  }, [google, picker, multiPoint, focusAsset])

  // Compute client-side directions if geometry is not provided or in fallback mode
  useEffect(() => {
    if (!google || (!fallbackMode && safeRouteGeometry?.length >= 2) || !safeRoutePoints || safeRoutePoints.length < 2) {
      setClientRouteGeometry(null)
      return
    }

    let active = true
    fetch('/api/google/directions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ points: safeRoutePoints })
    })
      .then(res => res.json())
      .then(data => {
        if (!active) return
        if (data.status === 'OK') {
          if (data.routes?.[0]?.route_geometry) {
            setClientRouteGeometry(data.routes[0].route_geometry)
          } else if (data.routes?.[0]?.overview_polyline?.points && google.maps.geometry?.encoding) {
            const path = google.maps.geometry.encoding.decodePath(data.routes[0].overview_polyline.points)
            setClientRouteGeometry(path.map(p => ({ lat: p.lat(), lng: p.lng() })))
          } else {
            setClientRouteGeometry(null)
          }
        } else {
          setClientRouteGeometry(null)
        }
      })
      .catch(err => {
        if (!active) return
        console.error('[MapView] Directions API proxy error:', err)
        setClientRouteGeometry(null)
      })

    return () => { active = false }
  }, [google, safeRoutePoints, safeRouteGeometry, fallbackMode])

  // Route polyline & markers
  useEffect(() => {
    const map = mapRef.current
    if (!google || !map || !safeRoutePoints) return
    clearOverlays(routeOverlaysRef)
    const validBackendGeometry = !fallbackMode && safeRouteGeometry?.length >= 2
    const display = validBackendGeometry ? safeRouteGeometry : (clientRouteGeometry?.length >= 2 ? clientRouteGeometry : safeRoutePoints)
    if (display.length >= 2) {
      const outline = new google.maps.Polyline({ path: display, geodesic: true, strokeColor: '#FFFFFF', strokeOpacity: 0.95, strokeWeight: 8, map })
      const line = new google.maps.Polyline({ path: display, geodesic: true, strokeColor: '#FF6B00', strokeOpacity: 1, strokeWeight: 6, map })
      routeOverlaysRef.current.push(outline, line)
    }
    safeRoutePoints.forEach((point, i) => {
      const color = i === 0 ? '#10B981' : i === safeRoutePoints.length - 1 ? '#DC2626' : '#F59E0B'
      const marker = new google.maps.Marker({
        position: point,
        map,
        draggable: multiPoint || routeEditable,
        title: routePoints?.[i]?.label || `Titik ${i + 1}`,
        icon: { url: routeMarkerSvg(color, i + 1), scaledSize: new google.maps.Size(38, 38), anchor: new google.maps.Point(19, 19) },
      })
      if ((multiPoint || routeEditable) && onRoutePointsChange) {
        marker.addListener('dragend', (e) => {
          const next = (Array.isArray(routePoints) ? routePoints : []).map((pt, idx) => idx === i ? { ...pt, lat: e.latLng.lat(), lng: e.latLng.lng() } : pt)
          onRoutePointsChange(next)
        })
      }
      routeOverlaysRef.current.push(marker)
    })
    return () => clearOverlays(routeOverlaysRef)
  }, [google, safeRoutePoints, safeRouteGeometry, clientRouteGeometry, fallbackMode, multiPoint, routeEditable, onRoutePointsChange, routePoints])

  // Fit route bounds
  useEffect(() => {
    const map = mapRef.current
    if (!google || !map || !fitRouteBounds) return
    const validBackendGeometry = !fallbackMode && safeRouteGeometry?.length >= 2
    const display = validBackendGeometry ? safeRouteGeometry : (clientRouteGeometry?.length >= 2 ? clientRouteGeometry : safeRoutePoints)
    if (!display?.length) return
    const bounds = new google.maps.LatLngBounds()
    display.forEach(p => bounds.extend(p))
    if (display.length === 1) {
      map.setCenter(display[0])
      map.setZoom(13)
    } else {
      map.fitBounds(bounds, 60)
    }
  }, [google, fitRouteBounds, safeRoutePoints, safeRouteGeometry])

  // Route focus point
  useEffect(() => {
    const map = mapRef.current
    const pos = safePoint(routeFocusPoint)
    if (!google || !map || !pos) return
    map.panTo(pos)
    map.setZoom(routeFocusPoint?.zoom || 15)
  }, [google, routeFocusPoint])

  // Error state with retry
  if (loadError) {
    return (
      <div style={{ height, width: '100%', minHeight: '200px' }} className="flex flex-col items-center justify-center bg-zinc-950 text-zinc-300 text-sm p-4 text-center gap-3">
        <div className="text-red-400 font-semibold">⚠ Google Maps Error</div>
        <p className="max-w-md text-xs text-zinc-500">{loadError}</p>
        {retryCount < 3 && (
          <button
            onClick={() => setRetryCount(c => c + 1)}
            className="px-3 py-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-md text-white transition"
          >
            Coba Lagi
          </button>
        )}
      </div>
    )
  }

  // Loading state
  if (!google) {
    return (
      <div style={{ height, width: '100%', minHeight: '200px' }} className="flex items-center justify-center bg-zinc-950">
        <div className="flex items-center gap-2 text-zinc-500 text-sm">
          <div className="w-5 h-5 border-2 border-zinc-600 border-t-amber-500 rounded-full animate-spin" />
          Memuat Google Maps...
        </div>
      </div>
    )
  }

  return <div ref={containerRef} style={{ height, width: '100%', minHeight: '200px' }} className="bg-zinc-950" />
}
