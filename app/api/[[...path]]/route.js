import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { signToken, verifyToken, COOKIE_NAME, COOKIE_OPTIONS } from '@/lib/auth'
import { ASSET_TYPES as DEFAULT_ASSET_TYPES } from '@/lib/constants'
import Papa from 'papaparse'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { minDistanceToRouteKm, routeLengthKm } from '@/lib/distance'
import { parseGoogleMapsCoordinates } from '@/lib/googleMapsLink'

const ROUTE_RADIUS_KM = 0.5
const ROUTING_PROVIDER = 'google-directions'

let client
let db
let defaultUsersEnsured = false

function matchesQuery(doc, query = {}) {
  return Object.entries(query).every(([key, value]) => {
    if (key === '$or') return value.some(condition => matchesQuery(doc, condition))
    if (value && typeof value === 'object' && '$regex' in value) {
      return new RegExp(value.$regex, value.$options || '').test(String(doc[key] || ''))
    }
    if (value && typeof value === 'object' && '$in' in value) {
      return value.$in.includes(doc[key])
    }
    return doc[key] === value
  })
}

function createLocalDb() {
  const store = { profiles: [], assets: [], routes: [], asset_types: [] }
  return {
    collection(name) {
      if (!store[name]) store[name] = []
      return {
        async countDocuments(query = {}) {
          return store[name].filter(doc => matchesQuery(doc, query)).length
        },
        async insertMany(docs) {
          store[name].push(...docs.map(doc => ({ ...doc })))
          return { insertedCount: docs.length }
        },
        async insertOne(doc) {
          store[name].push({ ...doc })
          return { insertedId: doc.id }
        },
        async findOne(query = {}) {
          return store[name].find(doc => matchesQuery(doc, query)) || null
        },
        find(query = {}) {
          const result = store[name].filter(doc => matchesQuery(doc, query))
          return {
            sort(sortSpec = {}) {
              const [[field, direction] = []] = Object.entries(sortSpec)
              if (field) {
                result.sort((a, b) => {
                  const av = a[field] instanceof Date ? a[field].getTime() : new Date(a[field]).getTime() || a[field]
                  const bv = b[field] instanceof Date ? b[field].getTime() : new Date(b[field]).getTime() || b[field]
                  if (av === bv) return 0
                  return av > bv ? direction : -direction
                })
              }
              return this
            },
            async toArray() {
              return result.map(doc => ({ ...doc }))
            },
          }
        },
        async findOneAndUpdate(query, update) {
          const index = store[name].findIndex(doc => matchesQuery(doc, query))
          if (index === -1) return null
          store[name][index] = { ...store[name][index], ...(update.$set || {}) }
          return { ...store[name][index] }
        },
        async deleteOne(query) {
          const index = store[name].findIndex(doc => matchesQuery(doc, query))
          if (index === -1) return { deletedCount: 0 }
          store[name].splice(index, 1)
          return { deletedCount: 1 }
        },
      }
    },
  }
}

async function connectToMongo() {
  if (db) return db

  const mongoUrl = process.env.MONGODB_URI || process.env.MONGO_URL
  const dbName = process.env.DB_NAME || 'honda_babel_db'

  if (mongoUrl) {
    try {
      client = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 3000 })
      await client.connect()
      db = client.db(dbName)
      return db
    } catch (error) {
      console.warn(`MongoDB unavailable (${error.message}). Falling back to in-memory local DB for localhost.`)
      client = null
    }
  }

  db = createLocalDb()
  return db
}

function handleCORS(response) {
  response.headers.set('Access-Control-Allow-Origin', process.env.CORS_ORIGINS || '*')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.headers.set('Access-Control-Allow-Credentials', 'true')
  return response
}

export async function OPTIONS() {
  return handleCORS(new NextResponse(null, { status: 200 }))
}

function getUser(request) {
  const token = request.cookies.get(COOKIE_NAME)?.value
  if (!token) return null
  return verifyToken(token)
}

function stripId(doc) {
  if (!doc) return doc
  const { _id, password, ...rest } = doc
  return rest
}

function sanitizeRoutePoints(points = []) {
  return points
    .map(p => ({ lat: Number(p?.lat), lng: Number(p?.lng), label: p?.label || '' }))
    .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng))
}

function routeCacheKey(points = []) {
  return sanitizeRoutePoints(points)
    .map(p => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`)
    .join('|')
}

function formatDuration(seconds = 0) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes < 60) return `${minutes} menit`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} jam ${rest} menit` : `${hours} jam`
}

function buildFallbackRouting(points = [], warning = 'Google Directions tidak tersedia; route fallback garis lurus.') {
  const sanitized = sanitizeRoutePoints(points)
  const distanceKm = Number(routeLengthKm(sanitized).toFixed(2))
  const estimatedMinutes = Math.max(1, Math.round((distanceKm / 45) * 60))
  return {
    route_geometry: sanitized,
    distance_meters: distanceKm * 1000,
    duration_seconds: estimatedMinutes * 60,
    route_source: 'fallback_straight',
    route_summary: {
      distance_km: distanceKm,
      duration_minutes: estimatedMinutes,
      duration_text: formatDuration(estimatedMinutes * 60),
      points_count: sanitized.length,
    },
    route_instructions: sanitized.map((p, i) => {
      if (i === 0) return `Keluar ${p.label || 'titik awal'}`
      if (i === sanitized.length - 1) return `Tiba di ${p.label || 'tujuan akhir'}`
      return `Menuju ${p.label || `titik ${i + 1}`}`
    }),
    routing_provider: 'fallback-straight-line',
    routing_status: 'fallback',
    routing_warning: warning,
    routing_cached_at: new Date(),
  }
}

function decodeGooglePolyline(encoded = '') {
  const points = []
  let index = 0
  let lat = 0
  let lng = 0

  while (index < encoded.length) {
    let b
    let shift = 0
    let result = 0
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    lat += (result & 1) ? ~(result >> 1) : (result >> 1)

    shift = 0
    result = 0
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    lng += (result & 1) ? ~(result >> 1) : (result >> 1)

    points.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }

  return points
}

function stripHtml(value = '') {
  return String(value).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim()
}

async function fetchGoogleDirections(points = []) {
  const sanitized = sanitizeRoutePoints(points)
  if (sanitized.length < 2) throw new Error('Minimal 2 titik untuk routing')

  const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  if (!apiKey) throw new Error('GOOGLE_MAPS_API_KEY belum tersedia')

  const origin = sanitized[0]
  const destination = sanitized[sanitized.length - 1]
  const waypoints = sanitized.slice(1, -1).map(p => `${p.lat},${p.lng}`).join('|')
  const params = new URLSearchParams({
    origin: `${origin.lat},${origin.lng}`,
    destination: `${destination.lat},${destination.lng}`,
    mode: 'driving',
    language: 'id',
    region: 'id',
    key: apiKey,
  })
  if (waypoints) params.set('waypoints', waypoints)

  const res = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15000),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Google Directions gagal (${res.status}) ${detail}`.trim())
  }

  const data = await res.json()
  if (data.status === 'REQUEST_DENIED') {
    throw new Error('Backend key belum diizinkan untuk Directions API atau restriction key salah.')
  }
  if (data.status !== 'OK' || !data.routes?.length) {
    throw new Error(`Google Directions response: ${data.status || 'Unknown error'} ${data.error_message || ''}`.trim())
  }

  const route = data.routes[0]
  const geometry = decodeGooglePolyline(route.overview_polyline?.points || '')
  if (!geometry.length) throw new Error('Geometry route kosong dari Google Directions')

  const legs = route.legs || []
  const totalDistanceMeters = legs.reduce((sum, leg) => sum + Number(leg.distance?.value || 0), 0)
  const totalDurationSeconds = legs.reduce((sum, leg) => sum + Number(leg.duration?.value || 0), 0)
  const instructions = legs
    .flatMap(leg => leg.steps || [])
    .map(step => {
      const text = stripHtml(step.html_instructions)
      const dist = step.distance?.value ? ` (${(step.distance.value / 1000).toFixed(1)} km)` : ''
      return text ? `${text}${dist}` : ''
    })
    .filter(Boolean)
    .slice(0, 30)

  return {
    route_geometry: geometry,
    distance_meters: totalDistanceMeters,
    duration_seconds: totalDurationSeconds,
    route_source: 'google_directions',
    route_summary: {
      distance_km: Number((totalDistanceMeters / 1000).toFixed(2)),
      duration_minutes: Math.max(1, Math.round(totalDurationSeconds / 60)),
      duration_text: formatDuration(totalDurationSeconds),
      points_count: sanitized.length,
    },
    route_instructions: instructions.length ? instructions : buildFallbackRouting(points).route_instructions,
    routing_provider: ROUTING_PROVIDER,
    routing_status: 'ok',
    routing_warning: null,
    routing_cached_at: new Date(),
  }
}

async function fetchOSRMDirections(points = []) {
  const sanitized = sanitizeRoutePoints(points)
  if (sanitized.length < 2) throw new Error('Minimal 2 titik untuk routing')

  const coordinates = sanitized.map(p => `${p.lng},${p.lat}`).join(';')
  const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`
  
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) })
  if (!res.ok) throw new Error(`OSRM gagal (${res.status})`)
  
  const data = await res.json()
  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error(`OSRM error: ${data.code}`)
  }

  const route = data.routes[0]
  const geometry = (route.geometry?.coordinates || []).map(coord => ({ lat: coord[1], lng: coord[0] }))
  if (!geometry.length) throw new Error('Geometry route kosong dari OSRM')

  const totalDistanceMeters = route.distance || 0
  const totalDurationSeconds = route.duration || 0

  return {
    route_geometry: geometry,
    distance_meters: totalDistanceMeters,
    duration_seconds: totalDurationSeconds,
    route_source: 'osrm_directions',
    route_summary: {
      distance_km: Number((totalDistanceMeters / 1000).toFixed(2)),
      duration_minutes: Math.max(1, Math.round(totalDurationSeconds / 60)),
      duration_text: formatDuration(totalDurationSeconds),
      points_count: sanitized.length,
    },
    route_instructions: buildFallbackRouting(points).route_instructions,
    routing_provider: 'osrm',
    routing_status: 'ok',
    routing_warning: null,
    routing_cached_at: new Date(),
  }
}

async function ensureRouteRouting(db, routeDoc) {
  if (!routeDoc) return routeDoc
  const points = sanitizeRoutePoints(routeDoc.points || [])
  const cacheKey = routeCacheKey(points)
  if (routeDoc.route_cache_key === cacheKey && routeDoc.route_geometry?.length >= 2 && routeDoc.route_summary) {
    return routeDoc
  }

  let routing
  try {
    routing = await fetchGoogleDirections(points)
  } catch (error) {
    try {
      routing = await fetchOSRMDirections(points)
      routing.routing_warning = null // Hide warning if OSRM succeeds
    } catch (osrmError) {
      routing = buildFallbackRouting(points, error.message + ' | OSRM Error: ' + osrmError.message)
    }
  }

  const update = {
    ...routing,
    route_cache_key: cacheKey,
    updated_at: routeDoc.updated_at || new Date(),
  }
  const result = await db.collection('routes').findOneAndUpdate(
    { id: routeDoc.id },
    { $set: update },
    { returnDocument: 'after' }
  )
  return result || { ...routeDoc, ...update }
}

function serializeRoute(routeDoc) {
  const rest = stripId(routeDoc)
  const fallback = buildFallbackRouting(rest.points || [])
  return {
    ...rest,
    length_km: rest.route_summary?.distance_km ?? fallback.route_summary.distance_km,
    route_geometry: rest.route_geometry || fallback.route_geometry,
    distance_meters: rest.distance_meters ?? fallback.distance_meters,
    duration_seconds: rest.duration_seconds ?? fallback.duration_seconds,
    route_source: rest.route_source || fallback.route_source,
    route_summary: rest.route_summary || fallback.route_summary,
    route_instructions: rest.route_instructions || fallback.route_instructions,
    routing_status: rest.routing_status || fallback.routing_status,
    routing_provider: rest.routing_provider || fallback.routing_provider,
    routing_warning: rest.routing_warning !== undefined ? rest.routing_warning : fallback.routing_warning,
  }
}

async function resolveGoogleMapsLink(link) {
  const direct = parseGoogleMapsCoordinates(link)
  if (direct) return direct

  let url
  try {
    url = new URL(link)
  } catch {
    return null
  }

  const isShortLink = url.hostname === 'maps.app.goo.gl' || url.hostname.endsWith('.maps.app.goo.gl')
  if (!isShortLink) return null

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'HondaBabelDashboard/1.0 (+https://honda-babel.local)',
      },
      signal: AbortSignal.timeout(8000),
    })

    const finalUrl = res.url || ''
    const fromFinalUrl = parseGoogleMapsCoordinates(finalUrl)
    if (fromFinalUrl) return fromFinalUrl

    const html = await res.text().catch(() => '')
    return parseGoogleMapsCoordinates(html)
  } catch (error) {
    console.warn('[google-maps/resolve] Failed to resolve short link:', error?.message || error)
    return null
  }
}

async function ensureSeed(db) {
  if (!defaultUsersEnsured) {
    const profileCount = await db.collection('profiles').countDocuments()
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim()
    const adminPassword = process.env.ADMIN_PASSWORD
    const adminName = process.env.ADMIN_NAME?.trim() || 'Administrator'

    if (profileCount === 0 && adminEmail && adminPassword) {
      const password = await bcrypt.hash(adminPassword, 10)
      await db.collection('profiles').insertOne({
        id: uuidv4(),
        email: adminEmail,
        password,
        full_name: adminName,
        role: 'admin',
        created_at: new Date(),
        updated_at: new Date(),
      })
    }

    defaultUsersEnsured = true
  }

  // Seed only required production configuration. Never seed fake assets/routes/users.
  const typeCount = await db.collection('asset_types').countDocuments()
  if (typeCount === 0) {
    const typeDocs = DEFAULT_ASSET_TYPES.map(t => ({
      id: uuidv4(),
      key: t.value,
      label: t.label,
      color: t.color,
      icon: t.icon || '●',
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    }))
    await db.collection('asset_types').insertMany(typeDocs)
  }
}

async function handleRoute(request, { params }) {
  const { path: pathArr = [] } = await params
  const route = `/${pathArr.join('/')}`
  const method = request.method

  try {
    const db = await connectToMongo()
    await ensureSeed(db)

    // ===== AUTH =====
    if (route === '/auth/login' && method === 'POST') {
      const { email, password } = await request.json()
      if (!email || !password) {
        return handleCORS(NextResponse.json({ error: 'Email dan password wajib diisi' }, { status: 400 }))
      }
      const user = await db.collection('profiles').findOne({ email: email.toLowerCase().trim() })
      if (!user) {
        return handleCORS(NextResponse.json({ error: 'Email atau password salah' }, { status: 401 }))
      }
      const valid = await bcrypt.compare(password, user.password)
      if (!valid) {
        return handleCORS(NextResponse.json({ error: 'Email atau password salah' }, { status: 401 }))
      }
      const token = signToken({ id: user.id, email: user.email, role: user.role, full_name: user.full_name })
      const res = NextResponse.json({ user: stripId(user) })
      res.cookies.set(COOKIE_NAME, token, COOKIE_OPTIONS)
      return handleCORS(res)
    }

    if (route === '/auth/logout' && method === 'POST') {
      const res = NextResponse.json({ ok: true })
      res.cookies.set(COOKIE_NAME, '', { ...COOKIE_OPTIONS, maxAge: 0 })
      return handleCORS(res)
    }

    if (route === '/auth/me' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ user: null }, { status: 200 }))
      return handleCORS(NextResponse.json({ user: u }))
    }

    // ===== GOOGLE MAPS LINK RESOLVER =====
    if (route === '/google-maps/resolve' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const { link } = await request.json()
      const coordinate = await resolveGoogleMapsLink(link || '')
      if (!coordinate) {
        return handleCORS(NextResponse.json({ error: 'Koordinat tidak ditemukan dari link Google Maps' }, { status: 404 }))
      }
      return handleCORS(NextResponse.json(coordinate))
    }

    // ===== ASSETS =====
    if (route === '/assets' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const url = new URL(request.url)
      const search = url.searchParams.get('search')
      const types = url.searchParams.get('types')
      const status = url.searchParams.get('status')
      const query = {}
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { address: { $regex: search, $options: 'i' } },
          { area: { $regex: search, $options: 'i' } },
        ]
      }
      if (types) {
        query.type = { $in: types.split(',') }
      }
      if (status) {
        query.status = status
      }
      const assets = await db.collection('assets').find(query).sort({ created_at: -1 }).toArray()
      return handleCORS(NextResponse.json({ assets: assets.map(stripId) }))
    }

    if (route === '/assets' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const body = await request.json()
      const doc = {
        id: uuidv4(),
        name: body.name,
        type: body.type,
        latitude: parseFloat(body.latitude),
        longitude: parseFloat(body.longitude),
        address: body.address || '',
        area: body.area || '',
        status: body.status || 'active',
        photo_url: body.photo_url || null,
        notes: body.notes || '',
        created_at: new Date(),
        updated_at: new Date(),
      }
      await db.collection('assets').insertOne(doc)
      return handleCORS(NextResponse.json({ asset: stripId(doc) }))
    }

    // /assets/stats
    if (route === '/assets/stats' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const assets = await db.collection('assets').find({}).toArray()
      const byType = {}
      const byStatus = {}
      assets.forEach(a => {
        byType[a.type] = (byType[a.type] || 0) + 1
        byStatus[a.status] = (byStatus[a.status] || 0) + 1
      })
      return handleCORS(NextResponse.json({
        total: assets.length,
        byType,
        byStatus,
      }))
    }

    // /assets/export (CSV)
    if (route === '/assets/export' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const assets = await db.collection('assets').find({}).toArray()
      const cleaned = assets.map(({ _id, created_at, updated_at, ...rest }) => ({
        ...rest,
        created_at: created_at?.toISOString?.() || '',
        updated_at: updated_at?.toISOString?.() || '',
      }))
      const csv = Papa.unparse(cleaned)
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="honda-babel-assets.csv"',
        },
      })
    }

    // /assets/import
    if (route === '/assets/import' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const { csv } = await request.json()
      if (!csv) return handleCORS(NextResponse.json({ error: 'CSV content required' }, { status: 400 }))
      const parsed = Papa.parse(csv, { header: true, skipEmptyLines: true })
      let inserted = 0
      for (const row of parsed.data) {
        if (!row.name || !row.type || !row.latitude || !row.longitude) continue
        await db.collection('assets').insertOne({
          id: row.id || uuidv4(),
          name: row.name,
          type: row.type,
          latitude: parseFloat(row.latitude),
          longitude: parseFloat(row.longitude),
          address: row.address || '',
          area: row.area || '',
          status: row.status || 'active',
          photo_url: row.photo_url || null,
          notes: row.notes || '',
          created_at: new Date(),
          updated_at: new Date(),
        })
        inserted++
      }
      return handleCORS(NextResponse.json({ inserted }))
    }

    // /assets/[id]
    if (route.startsWith('/assets/') && pathArr.length === 2) {
      const id = pathArr[1]
      if (method === 'GET') {
        const u = getUser(request)
        if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
        const asset = await db.collection('assets').findOne({ id })
        if (!asset) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
        return handleCORS(NextResponse.json({ asset: stripId(asset) }))
      }
      if (method === 'PUT') {
        const u = getUser(request)
        if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
        const body = await request.json()
        const update = {
          ...(body.name !== undefined && { name: body.name }),
          ...(body.type !== undefined && { type: body.type }),
          ...(body.latitude !== undefined && { latitude: parseFloat(body.latitude) }),
          ...(body.longitude !== undefined && { longitude: parseFloat(body.longitude) }),
          ...(body.address !== undefined && { address: body.address }),
          ...(body.area !== undefined && { area: body.area }),
          ...(body.status !== undefined && { status: body.status }),
          ...(body.photo_url !== undefined && { photo_url: body.photo_url }),
          ...(body.notes !== undefined && { notes: body.notes }),
          updated_at: new Date(),
        }
        const result = await db.collection('assets').findOneAndUpdate(
          { id },
          { $set: update },
          { returnDocument: 'after' }
        )
        if (!result) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
        return handleCORS(NextResponse.json({ asset: stripId(result) }))
      }
      if (method === 'DELETE') {
        const u = getUser(request)
        if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
        await db.collection('assets').deleteOne({ id })
        return handleCORS(NextResponse.json({ ok: true }))
      }
    }

    // ===== UPLOAD =====
    if (route === '/upload' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const formData = await request.formData()
      const file = formData.get('file')
      if (!file) return handleCORS(NextResponse.json({ error: 'No file' }, { status: 400 }))
      // Validate mime type
      const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
      if (file.type && !allowedMime.includes(file.type)) {
        return handleCORS(NextResponse.json({ error: `Tipe file tidak didukung. Hanya: ${allowedMime.join(', ')}` }, { status: 400 }))
      }
      const maxUploadSizeMb = Number(process.env.MAX_UPLOAD_SIZE_MB || 5)
      const MAX = maxUploadSizeMb * 1024 * 1024
      if (file.size && file.size > MAX) {
        return handleCORS(NextResponse.json({ error: `Ukuran file maksimal ${maxUploadSizeMb}MB (file Anda ${(file.size / 1024 / 1024).toFixed(1)}MB)` }, { status: 400 }))
      }
      const bytes = await file.arrayBuffer()
      const buffer = Buffer.from(bytes)
      const rawExt = (file.name || 'photo.jpg').split('.').pop().toLowerCase()
      const ext = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg'
      const filename = `${uuidv4()}.${ext}`
      const uploadRoot = process.env.UPLOAD_DIR || 'public/uploads'
      const uploadDir = path.isAbsolute(uploadRoot) ? uploadRoot : path.join(process.cwd(), uploadRoot)
      await mkdir(uploadDir, { recursive: true })
      await writeFile(path.join(uploadDir, filename), buffer)
      return handleCORS(NextResponse.json({ url: `/uploads/${filename}` }))
    }

    // ===== ASSET TYPES =====
    if (route === '/asset-types' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const types = await db.collection('asset_types').find({}).sort({ created_at: 1 }).toArray()
      return handleCORS(NextResponse.json({ asset_types: types.map(stripId) }))
    }

    if (route === '/asset-types' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const body = await request.json()
      const key = (body.key || '').toLowerCase().replace(/[^a-z0-9_]/g, '').trim()
      if (!key) return handleCORS(NextResponse.json({ error: 'Key wajib diisi (huruf kecil, tanpa spasi)' }, { status: 400 }))
      if (!body.label?.trim()) return handleCORS(NextResponse.json({ error: 'Label wajib diisi' }, { status: 400 }))
      if (!body.color || !/^#[0-9A-Fa-f]{6}$/.test(body.color)) return handleCORS(NextResponse.json({ error: 'Warna harus format hex valid (#RRGGBB)' }, { status: 400 }))
      const existing = await db.collection('asset_types').findOne({ key })
      if (existing) return handleCORS(NextResponse.json({ error: `Key "${key}" sudah digunakan` }, { status: 409 }))
      const doc = {
        id: uuidv4(),
        key,
        label: body.label.trim(),
        color: body.color,
        icon: body.icon || '●',
        is_active: body.is_active !== false,
        created_at: new Date(),
        updated_at: new Date(),
      }
      await db.collection('asset_types').insertOne(doc)
      return handleCORS(NextResponse.json({ asset_type: stripId(doc) }))
    }

    if (pathArr[0] === 'asset-types' && pathArr.length === 2) {
      const id = pathArr[1]
      if (method === 'PUT') {
        const u = getUser(request)
        if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
        const body = await request.json()
        const update = { updated_at: new Date() }
        if (body.label !== undefined) {
          if (!body.label?.trim()) return handleCORS(NextResponse.json({ error: 'Label wajib diisi' }, { status: 400 }))
          update.label = body.label.trim()
        }
        if (body.color !== undefined) {
          if (!/^#[0-9A-Fa-f]{6}$/.test(body.color)) return handleCORS(NextResponse.json({ error: 'Warna harus format hex valid (#RRGGBB)' }, { status: 400 }))
          update.color = body.color
        }
        if (body.icon !== undefined) update.icon = body.icon || '●'
        if (body.is_active !== undefined) update.is_active = !!body.is_active
        const result = await db.collection('asset_types').findOneAndUpdate(
          { id }, { $set: update }, { returnDocument: 'after' }
        )
        if (!result) return handleCORS(NextResponse.json({ error: 'Asset type tidak ditemukan' }, { status: 404 }))
        return handleCORS(NextResponse.json({ asset_type: stripId(result) }))
      }
      if (method === 'DELETE') {
        const u = getUser(request)
        if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
        const typeDoc = await db.collection('asset_types').findOne({ id })
        if (!typeDoc) return handleCORS(NextResponse.json({ error: 'Asset type tidak ditemukan' }, { status: 404 }))
        const usedCount = await db.collection('assets').countDocuments({ type: typeDoc.key })
        if (usedCount > 0) {
          return handleCORS(NextResponse.json({ error: `Tidak bisa hapus: jenis asset "${typeDoc.label}" sedang digunakan oleh ${usedCount} asset. Hapus atau ubah jenis asset tersebut terlebih dahulu.` }, { status: 409 }))
        }
        await db.collection('asset_types').deleteOne({ id })
        return handleCORS(NextResponse.json({ ok: true }))
      }
    }

    if (route === '/' && method === 'GET') {
      return handleCORS(NextResponse.json({ message: 'Honda Babel API', version: '1.0.0' }))
    }

    // ===== GOOGLE DIRECTIONS PROXY =====
    if (route === '/google/test' && method === 'GET') {
      const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
      if (!apiKey) return handleCORS(NextResponse.json({ success: false, backend_key_exists: false, directions_ok: false, status: 'NO_KEY', error_message: 'No API key' }))
      
      const params = new URLSearchParams({
        origin: '-2.740258,107.630706',
        destination: '-2.740258,107.630706',
        mode: 'driving',
        key: apiKey,
      })
      try {
        const res = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`)
        const data = await res.json()
        const isValid = data.status === 'OK' || data.status === 'ZERO_RESULTS' || data.status === 'NOT_FOUND'
        return handleCORS(NextResponse.json({
          success: isValid,
          backend_key_exists: true,
          directions_ok: isValid,
          status: data.status,
          error_message: data.error_message || null,
        }))
      } catch (err) {
        return handleCORS(NextResponse.json({ success: false, backend_key_exists: true, directions_ok: false, status: 'EXCEPTION', error_message: err.message }))
      }
    }

    if (route === '/google/directions' && method === 'POST') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const { points } = await request.json()
      if (!Array.isArray(points) || points.length < 2) {
        return handleCORS(NextResponse.json({ error: 'Minimal 2 points diperlukan' }, { status: 400 }))
      }
      try {
        const sanitized = sanitizeRoutePoints(points)
        let data = {}
        let googleFailed = false

        try {
          const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
          if (!apiKey) throw new Error('GOOGLE_MAPS_API_KEY belum tersedia')
          const origin = sanitized[0]
          const destination = sanitized[sanitized.length - 1]
          const waypoints = sanitized.slice(1, -1).map(p => `${p.lat},${p.lng}`).join('|')
          const params = new URLSearchParams({
            origin: `${origin.lat},${origin.lng}`,
            destination: `${destination.lat},${destination.lng}`,
            mode: 'driving',
            language: 'id',
            region: 'id',
            key: apiKey,
          })
          if (waypoints) params.set('waypoints', waypoints)

          const res = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(10000),
          })
          
          data = await res.json()
          if (!res.ok || data.status === 'REQUEST_DENIED') {
            googleFailed = true
          }
        } catch (e) {
          googleFailed = true
        }

        if (googleFailed) {
          // Transparent fallback to OSRM to ensure curved lines and real distances in preview
          const osrm = await fetchOSRMDirections(points)
          data = {
            status: 'OK',
            routes: [{
              legs: [{
                distance: { value: osrm.distance_meters },
                duration: { value: osrm.duration_seconds }
              }],
              route_geometry: osrm.route_geometry
            }]
          }
        }

        return handleCORS(NextResponse.json(data))
      } catch (err) {
        return handleCORS(NextResponse.json({ error: err.message }, { status: 500 }))
      }
    }

    // ===== ROUTES (Touring Planner) =====
    if (route === '/routes' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const routes = await db.collection('routes').find({}).sort({ created_at: -1 }).toArray()
      const hydrated = await Promise.all(routes.map(r => ensureRouteRouting(db, r)))
      const cleaned = hydrated.map(serializeRoute)
      return handleCORS(NextResponse.json({ routes: cleaned }))
    }

    if (route === '/routes' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const body = await request.json()
      if (!body.name?.trim()) {
        return handleCORS(NextResponse.json({ error: 'Nama rute wajib diisi' }, { status: 400 }))
      }
      const sanitized = sanitizeRoutePoints(body.points || [])
      const doc = {
        id: uuidv4(),
        name: body.name.trim(),
        description: body.description || '',
        points: sanitized,
        route_cache_key: null,
        created_at: new Date(),
        updated_at: new Date(),
      }
      await db.collection('routes').insertOne(doc)
      const routed = await ensureRouteRouting(db, doc)
      return handleCORS(NextResponse.json({ route: serializeRoute(routed) }))
    }

    // /routes/:id/coverage
    if (pathArr[0] === 'routes' && pathArr.length === 3 && pathArr[2] === 'coverage' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const r = await ensureRouteRouting(db, await db.collection('routes').findOne({ id: pathArr[1] }))
      if (!r) return handleCORS(NextResponse.json({ error: 'Route not found' }, { status: 404 }))
      const url = new URL(request.url)
      const radiusKm = parseFloat(url.searchParams.get('radius_km') || String(ROUTE_RADIUS_KM))
      const routeGeometry = r.route_geometry?.length >= 2 ? r.route_geometry : sanitizeRoutePoints(r.points || [])
      const assets = await db.collection('assets').find({}).toArray()
      const covered = []
      const byType = {}
      const byStatus = {}
      for (const a of assets) {
        const dist = minDistanceToRouteKm({ lat: a.latitude, lng: a.longitude }, routeGeometry)
        if (dist <= radiusKm) {
          const { _id, ...rest } = a
          covered.push({ 
            ...rest, 
            distance_km: Number(dist.toFixed(3)),
            asset_id: a.id,
            distance_to_route_meters: Math.round(dist * 1000)
          })
          byType[a.type] = (byType[a.type] || 0) + 1
          byStatus[a.status] = (byStatus[a.status] || 0) + 1
        }
      }
      return handleCORS(NextResponse.json({
        route_id: r.id,
        radius_km: radiusKm,
        radius_meters: radiusKm * 1000,
        total: covered.length,
        total_assets_along_route: covered.length,
        by_type: byType,
        byType,
        byStatus,
        assets: covered,
        route_summary: serializeRoute(r).route_summary,
        route_instructions: serializeRoute(r).route_instructions,
        routing_status: r.routing_status,
        routing_provider: r.routing_provider,
        routing_warning: r.routing_warning,
      }))
    }

    // /routes/:id/regenerate (POST) — Force re-fetch Google Directions, clear fallback cache
    if (pathArr[0] === 'routes' && pathArr.length === 3 && pathArr[2] === 'regenerate' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const routeDoc = await db.collection('routes').findOne({ id: pathArr[1] })
      if (!routeDoc) return handleCORS(NextResponse.json({ error: 'Route not found' }, { status: 404 }))

      // Clear cached routing to force re-fetch
      await db.collection('routes').findOneAndUpdate(
        { id: routeDoc.id },
        { $set: { route_cache_key: null, route_geometry: null, route_summary: null, route_instructions: null, routing_status: 'pending', routing_warning: null, updated_at: new Date() } }
      )
      const cleared = await db.collection('routes').findOne({ id: routeDoc.id })
      const routed = await ensureRouteRouting(db, cleared)
      return handleCORS(NextResponse.json({ route: serializeRoute(routed) }))
    }

    // /routes/:id (GET, PUT, DELETE)
    if (pathArr[0] === 'routes' && pathArr.length === 2) {
      const id = pathArr[1]
      if (method === 'GET') {
        const u = getUser(request)
        if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
        const r = await ensureRouteRouting(db, await db.collection('routes').findOne({ id }))
        if (!r) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
        return handleCORS(NextResponse.json({ route: serializeRoute(r) }))
      }
      if (method === 'PUT') {
        const u = getUser(request)
        if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
        const body = await request.json()
        const update = { updated_at: new Date() }
        if (body.name !== undefined) {
          if (!body.name?.trim()) return handleCORS(NextResponse.json({ error: 'Nama rute wajib diisi' }, { status: 400 }))
          update.name = body.name.trim()
        }
        if (body.description !== undefined) update.description = body.description
        if (body.points !== undefined) {
          update.points = sanitizeRoutePoints(body.points || [])
          update.route_cache_key = null
          update.route_geometry = null
          update.route_summary = null
          update.route_instructions = null
          update.routing_status = 'pending'
          update.routing_warning = null
        }
        const result = await db.collection('routes').findOneAndUpdate(
          { id }, { $set: update }, { returnDocument: 'after' }
        )
        if (!result) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
        const routed = await ensureRouteRouting(db, result)
        return handleCORS(NextResponse.json({ route: serializeRoute(routed) }))
      }
      if (method === 'DELETE') {
        const u = getUser(request)
        if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
        const res = await db.collection('routes').deleteOne({ id })
        if (res.deletedCount === 0) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
        return handleCORS(NextResponse.json({ ok: true }))
      }
    }

    return handleCORS(NextResponse.json({ error: `Route ${route} not found` }, { status: 404 }))
  } catch (error) {
    console.error('API Error:', error)
    return handleCORS(NextResponse.json({ error: 'Internal server error', detail: String(error?.message || error) }, { status: 500 }))
  }
}

export const GET = handleRoute
export const POST = handleRoute
export const PUT = handleRoute
export const DELETE = handleRoute
export const PATCH = handleRoute
