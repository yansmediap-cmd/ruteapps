'use client'

let googleMapsPromise = null

export function getGoogleMapsApiKey() {
  return process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ''
}

export function loadGoogleMaps() {
  if (typeof window === 'undefined') return Promise.reject(new Error('Google Maps hanya tersedia di browser'))

  // Already fully loaded — return immediately
  if (window.google?.maps?.Map) return Promise.resolve(window.google)

  const apiKey = getGoogleMapsApiKey()
  if (!apiKey) return Promise.reject(new Error('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY belum tersedia'))

  if (!googleMapsPromise) {
    googleMapsPromise = new Promise((resolve, reject) => {
      // Check if script tag already exists (injected by another component/page)
      const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]')
      if (existing) {
        // Script already in DOM — check if it finished loading
        if (window.google?.maps?.Map) {
          resolve(window.google)
          return
        }
        // Wait for it to finish
        const onLoad = () => {
          if (window.google?.maps?.Map) resolve(window.google)
          else reject(new Error('Google Maps JavaScript API gagal dimuat'))
          existing.removeEventListener('load', onLoad)
          existing.removeEventListener('error', onError)
        }
        const onError = () => {
          googleMapsPromise = null // allow retry
          reject(new Error('Gagal memuat Google Maps JavaScript API'))
          existing.removeEventListener('load', onLoad)
          existing.removeEventListener('error', onError)
        }
        existing.addEventListener('load', onLoad)
        existing.addEventListener('error', onError)
        return
      }

      // Define a global callback for reliable detection
      const callbackName = '__googleMapsCallback_' + Date.now()
      window[callbackName] = () => {
        delete window[callbackName]
        if (window.google?.maps?.Map) {
          resolve(window.google)
        } else {
          googleMapsPromise = null
          reject(new Error('Google Maps JavaScript API loaded but Maps object not available'))
        }
      }

      const script = document.createElement('script')
      script.async = true
      script.defer = true
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,geometry&v=weekly&auth_referrer_policy=origin&callback=${callbackName}`
      script.onerror = () => {
        delete window[callbackName]
        googleMapsPromise = null // allow retry
        reject(new Error('Gagal memuat Google Maps JavaScript API'))
      }
      document.head.appendChild(script)
    })
  }

  return googleMapsPromise
}

export function searchGooglePlaces(input) {
  const query = String(input || '').trim()
  if (query.length < 3) return Promise.resolve([])

  return loadGoogleMaps().then((google) => new Promise((resolve, reject) => {
    const service = new google.maps.places.AutocompleteService()
    service.getPlacePredictions({
      input: query,
      componentRestrictions: { country: 'id' },
      locationBias: {
        center: { lat: -2.7459, lng: 107.6512 },
        radius: 90000,
      },
    }, (predictions, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK) {
        resolve(predictions || [])
        return
      }
      if (status === google.maps.places.PlacesServiceStatus.ZERO_RESULTS) {
        resolve([])
        return
      }
      reject(new Error(`Google Places gagal: ${status}`))
    })
  }))
}

export function getGooglePlaceDetails(placeId) {
  return loadGoogleMaps().then((google) => new Promise((resolve, reject) => {
    const node = document.createElement('div')
    const service = new google.maps.places.PlacesService(node)
    service.getDetails({
      placeId,
      fields: ['place_id', 'name', 'formatted_address', 'geometry'],
    }, (place, status) => {
      if (status !== google.maps.places.PlacesServiceStatus.OK || !place?.geometry?.location) {
        reject(new Error(`Google Place detail gagal: ${status}`))
        return
      }
      resolve({
        id: place.place_id,
        label: place.name || place.formatted_address || 'Lokasi',
        address: place.formatted_address || '',
        lat: place.geometry.location.lat(),
        lng: place.geometry.location.lng(),
      })
    })
  }))
}

export function reverseGoogleGeocode({ lat, lng }) {
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return Promise.resolve(null)

  return loadGoogleMaps().then((google) => new Promise((resolve) => {
    const geocoder = new google.maps.Geocoder()
    geocoder.geocode({ location: { lat: latitude, lng: longitude }, region: 'id', language: 'id' }, (results, status) => {
      if (status !== google.maps.GeocoderStatus.OK || !results?.length) {
        resolve(null)
        return
      }
      const result = results[0]
      resolve({
        label: result.address_components?.[0]?.long_name || result.formatted_address || 'Lokasi',
        address: result.formatted_address || '',
        lat: latitude,
        lng: longitude,
      })
    })
  }))
}
