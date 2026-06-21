'use client'

import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet.markercluster'
import { BELITUNG_CENTER, getTypeMeta } from '@/lib/constants'

function buildIcon(type, dimmed = false) {
  const meta = getTypeMeta(type)
  const opacity = dimmed ? 0.25 : 1
  const html = `<div class="hb-marker" style="background:${meta.color};opacity:${opacity}"><span>${meta.icon}</span></div>`
  return L.divIcon({
    html,
    className: 'hb-marker-wrapper',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  })
}

function MarkerLayer({ assets, onMarkerClick, focusAsset, coveredIds }) {
  const map = useMap()
  const clusterRef = useRef(null)

  useEffect(() => {
    if (clusterRef.current) map.removeLayer(clusterRef.current)
    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 50,
      spiderfyOnMaxZoom: true,
    })
    const hasFilter = coveredIds && coveredIds.size > 0
    assets.forEach(a => {
      const dimmed = hasFilter && !coveredIds.has(a.id)
      const marker = L.marker([a.latitude, a.longitude], { icon: buildIcon(a.type, dimmed), opacity: dimmed ? 0.5 : 1 })
      marker.on('click', () => onMarkerClick(a))
      cluster.addLayer(marker)
    })
    map.addLayer(cluster)
    clusterRef.current = cluster
    return () => {
      if (clusterRef.current) map.removeLayer(clusterRef.current)
    }
  }, [assets, map, onMarkerClick, coveredIds])

  useEffect(() => {
    if (focusAsset) {
      map.flyTo([focusAsset.latitude, focusAsset.longitude], 15, { duration: 1 })
    }
  }, [focusAsset, map])

  return null
}

function MapClickHandler({ onMapClick }) {
  const map = useMap()
  useEffect(() => {
    if (!onMapClick) return
    const handler = (e) => onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng })
    map.on('click', handler)
    return () => map.off('click', handler)
  }, [map, onMapClick])
  return null
}

function SetViewOnChange({ center, zoom }) {
  const map = useMap()
  useEffect(() => {
    if (center && Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
      map.setView([center.lat, center.lng], zoom || map.getZoom(), { animate: false })
    }
  }, [center?.lat, center?.lng, zoom, map])
  return null
}

function InvalidateOnMount() {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200)
    return () => clearTimeout(t)
  }, [map])
  return null
}

function PickerMarker({ pos }) {
  const map = useMap()
  const markerRef = useRef(null)
  useEffect(() => {
    if (!pos) return
    if (markerRef.current) map.removeLayer(markerRef.current)
    const icon = L.divIcon({
      html: `<div class="hb-marker" style="background:#DC2626"><span>×</span></div>`,
      className: 'hb-marker-wrapper',
      iconSize: [32, 32],
      iconAnchor: [16, 32],
    })
    const m = L.marker([pos.latitude || pos.lat, pos.longitude || pos.lng], { icon })
    m.addTo(map)
    markerRef.current = m
    return () => { if (markerRef.current) map.removeLayer(markerRef.current) }
  }, [pos, map])
  return null
}

function RouteLayer({ points, editable = false, onPointsChange }) {
  const map = useMap()
  const lineRef = useRef(null)
  const markersRef = useRef([])

  useEffect(() => {
    if (lineRef.current) { map.removeLayer(lineRef.current); lineRef.current = null }
    markersRef.current.forEach(m => map.removeLayer(m))
    markersRef.current = []

    if (!points || points.length === 0) return

    if (points.length >= 2) {
      const latlngs = points.map(p => [p.lat, p.lng])
      const shadow = L.polyline(latlngs, { color: '#000000', weight: 8, opacity: 0.35 })
      shadow.addTo(map)
      const line = L.polyline(latlngs, { color: '#F59E0B', weight: 4, opacity: 0.95, dashArray: '0' })
      line.addTo(map)
      lineRef.current = L.layerGroup([shadow, line])
    }

    points.forEach((p, i) => {
      const isStart = i === 0
      const isEnd = i === points.length - 1
      const bg = isStart ? '#10B981' : isEnd ? '#DC2626' : '#F59E0B'
      const icon = L.divIcon({
        html: `<div style="background:${bg};color:white;border:2px solid white;border-radius:50%;width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;box-shadow:0 4px 10px rgba(0,0,0,0.5);font-family:system-ui">${i + 1}</div>`,
        className: '',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      })
      const m = L.marker([p.lat, p.lng], { icon, draggable: editable, title: p.label || `Titik ${i + 1}` })
      if (p.label) m.bindTooltip(p.label, { direction: 'top', offset: [0, -10] })
      if (editable && onPointsChange) {
        m.on('dragend', () => {
          const ll = m.getLatLng()
          const next = points.map((pt, idx) => idx === i ? { ...pt, lat: ll.lat, lng: ll.lng } : pt)
          onPointsChange(next)
        })
      }
      m.addTo(map)
      markersRef.current.push(m)
    })

    return () => {
      if (lineRef.current) map.removeLayer(lineRef.current)
      markersRef.current.forEach(m => map.removeLayer(m))
    }
  }, [points, editable, map, onPointsChange])

  return null
}

function FitRouteBounds({ points, enabled }) {
  const map = useMap()
  useEffect(() => {
    if (!enabled || !points || points.length < 1) return
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 13, { animate: true })
    } else {
      const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng]))
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 13 })
    }
  }, [points, enabled, map])
  return null
}

export default function MapView({
  assets = [],
  onMarkerClick = () => {},
  focusAsset,
  onMapClick,
  height = '100%',
  center,
  zoom,
  picker = false,
  // Multi-point picker (route editor)
  multiPoint = false,
  // Route display
  routePoints = null,
  routeEditable = false,
  onRoutePointsChange,
  coveredIds = null, // Set of asset ids to highlight (others dimmed)
  fitRouteBounds = false,
}) {
  const c = center || BELITUNG_CENTER
  const safeLat = Number.isFinite(c.lat) ? c.lat : BELITUNG_CENTER.lat
  const safeLng = Number.isFinite(c.lng) ? c.lng : BELITUNG_CENTER.lng

  // In multiPoint picker mode, click should ADD a new point
  const handleMapClick = (latlng) => {
    if (multiPoint && onRoutePointsChange) {
      const next = [...(routePoints || []), { lat: latlng.lat, lng: latlng.lng, label: '' }]
      onRoutePointsChange(next)
    } else if (onMapClick) {
      onMapClick(latlng)
    }
  }

  return (
    <MapContainer
      center={[safeLat, safeLng]}
      zoom={zoom || c.zoom || BELITUNG_CENTER.zoom}
      scrollWheelZoom={true}
      style={{ height, width: '100%' }}
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <InvalidateOnMount />
      {picker && !multiPoint && <SetViewOnChange center={{ lat: safeLat, lng: safeLng }} zoom={zoom} />}
      {!picker && <MarkerLayer assets={assets} onMarkerClick={onMarkerClick} focusAsset={focusAsset} coveredIds={coveredIds} />}
      {(picker || multiPoint) && <MapClickHandler onMapClick={handleMapClick} />}
      {picker && !multiPoint && focusAsset && <PickerMarker pos={focusAsset} />}
      {routePoints && <RouteLayer points={routePoints} editable={multiPoint || routeEditable} onPointsChange={onRoutePointsChange} />}
      {fitRouteBounds && <FitRouteBounds points={routePoints} enabled={true} />}
    </MapContainer>
  )
}
