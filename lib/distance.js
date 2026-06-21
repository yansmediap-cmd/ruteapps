// Geographic distance helpers (km). Good accuracy for ~island-scale routes (<200km).

const R = 6371 // Earth radius km

function toRad(deg) { return deg * Math.PI / 180 }

export function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// Distance from point p to segment a->b in km using flat-earth projection.
// Accurate enough for distances within an island (~tens of km).
export function pointToSegmentKm(p, a, b) {
  // Convert lat/lng to local meters using equirectangular approximation around segment midpoint
  const midLat = (a.lat + b.lat) / 2
  const kmPerDegLat = 111.32
  const kmPerDegLng = 111.32 * Math.cos(toRad(midLat))
  const ax = a.lng * kmPerDegLng, ay = a.lat * kmPerDegLat
  const bx = b.lng * kmPerDegLng, by = b.lat * kmPerDegLat
  const px = p.lng * kmPerDegLng, py = p.lat * kmPerDegLat
  const dx = bx - ax, dy = by - ay
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-12) {
    return haversineKm(p.lat, p.lng, a.lat, a.lng)
  }
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  const cx = ax + t * dx, cy = ay + t * dy
  const ddx = px - cx, ddy = py - cy
  return Math.sqrt(ddx * ddx + ddy * ddy)
}

export function minDistanceToRouteKm(point, points) {
  if (!points || points.length === 0) return Infinity
  if (points.length === 1) {
    return haversineKm(point.lat, point.lng, points[0].lat, points[0].lng)
  }
  let min = Infinity
  for (let i = 0; i < points.length - 1; i++) {
    const d = pointToSegmentKm(point, points[i], points[i + 1])
    if (d < min) min = d
  }
  return min
}

// Total length of a route polyline in km
export function routeLengthKm(points) {
  if (!points || points.length < 2) return 0
  let total = 0
  for (let i = 0; i < points.length - 1; i++) {
    total += haversineKm(points[i].lat, points[i].lng, points[i + 1].lat, points[i + 1].lng)
  }
  return total
}
