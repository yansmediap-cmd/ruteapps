const COORD_PATTERN = '(-?\\d{1,2}(?:\\.\\d+)?),\\s*(-?\\d{1,3}(?:\\.\\d+)?)'

function validCoordinate(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

function toCoordinate(latValue, lngValue) {
  const lat = parseFloat(latValue)
  const lng = parseFloat(lngValue)
  if (!validCoordinate(lat, lng)) return null
  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
  }
}

function decodeRepeated(value = '') {
  let current = String(value)
  for (let i = 0; i < 3; i += 1) {
    try {
      const decoded = decodeURIComponent(current)
      if (decoded === current) break
      current = decoded
    } catch {
      break
    }
  }
  return current
}

function parseFromSearchParams(url) {
  const candidates = [
    url.searchParams.get('q'),
    url.searchParams.get('query'),
    url.searchParams.get('ll'),
    url.searchParams.get('center'),
  ].filter(Boolean)

  for (const value of candidates) {
    const coord = parseGoogleMapsCoordinates(value)
    if (coord) return coord
  }
  return null
}

export function parseGoogleMapsCoordinates(input = '') {
  if (!input || typeof input !== 'string') return null

  const text = decodeRepeated(input.trim())
  if (!text) return null

  try {
    const url = new URL(text)
    const fromParams = parseFromSearchParams(url)
    if (fromParams) return fromParams
  } catch {
    // Input may be a raw coordinate string or a partially encoded URL.
  }

  const patterns = [
    new RegExp(`@${COORD_PATTERN}`),
    new RegExp(`!3d(-?\\d{1,2}(?:\\.\\d+)?)!4d(-?\\d{1,3}(?:\\.\\d+)?)`),
    new RegExp(`[?&](?:q|query|ll|center)=${COORD_PATTERN}`),
    new RegExp(COORD_PATTERN),
  ]

  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (!match) continue
    const coord = toCoordinate(match[1], match[2])
    if (coord) return coord
  }

  return null
}

export function isGoogleMapsShortLink(input = '') {
  try {
    const url = new URL(input.trim())
    return url.hostname === 'maps.app.goo.gl' || url.hostname.endsWith('.maps.app.goo.gl')
  } catch {
    return false
  }
}
