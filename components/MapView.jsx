'use client'

import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet.markercluster'
import { BELITUNG_CENTER, getTypeMeta, getStatusMeta } from '@/lib/constants'

// Build a teardrop marker icon for a given type
function buildIcon(type) {
  const meta = getTypeMeta(type)
  const html = `<div class="hb-marker" style="background:${meta.color}"><span>${meta.icon}</span></div>`
  return L.divIcon({
    html,
    className: 'hb-marker-wrapper',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  })
}

function MarkerLayer({ assets, onMarkerClick, focusAsset }) {
  const map = useMap()
  const clusterRef = useRef(null)

  useEffect(() => {
    if (clusterRef.current) {
      map.removeLayer(clusterRef.current)
    }
    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 50,
      spiderfyOnMaxZoom: true,
    })
    assets.forEach(a => {
      const marker = L.marker([a.latitude, a.longitude], { icon: buildIcon(a.type) })
      marker.on('click', () => onMarkerClick(a))
      cluster.addLayer(marker)
    })
    map.addLayer(cluster)
    clusterRef.current = cluster
    return () => {
      if (clusterRef.current) map.removeLayer(clusterRef.current)
    }
  }, [assets, map, onMarkerClick])

  // Focus on selected asset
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

export default function MapView({ assets = [], onMarkerClick = () => {}, focusAsset, onMapClick, height = '100%', center, zoom, picker = false }) {
  const c = center || BELITUNG_CENTER
  const safeLat = Number.isFinite(c.lat) ? c.lat : BELITUNG_CENTER.lat
  const safeLng = Number.isFinite(c.lng) ? c.lng : BELITUNG_CENTER.lng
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
      {picker && <SetViewOnChange center={{ lat: safeLat, lng: safeLng }} zoom={zoom} />}
      {!picker && <MarkerLayer assets={assets} onMarkerClick={onMarkerClick} focusAsset={focusAsset} />}
      {picker && <MapClickHandler onMapClick={onMapClick} />}
      {picker && focusAsset && <PickerMarker pos={focusAsset} />}
    </MapContainer>
  )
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
