import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { signToken, verifyToken, COOKIE_NAME, COOKIE_OPTIONS } from '@/lib/auth'
import { SEED_ASSETS } from '@/lib/seed-data'
import Papa from 'papaparse'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { minDistanceToRouteKm, routeLengthKm } from '@/lib/distance'

let client
let db

async function connectToMongo() {
  if (!client) {
    client = new MongoClient(process.env.MONGO_URL)
    await client.connect()
    db = client.db(process.env.DB_NAME)
  }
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

async function ensureSeed(db) {
  const profileCount = await db.collection('profiles').countDocuments()
  if (profileCount === 0) {
    const adminPass = await bcrypt.hash('admin123', 10)
    const viewerPass = await bcrypt.hash('viewer123', 10)
    await db.collection('profiles').insertMany([
      { id: uuidv4(), email: 'admin@honda-babel.com', password: adminPass, full_name: 'Honda Admin Executive', role: 'admin', created_at: new Date() },
      { id: uuidv4(), email: 'viewer@honda-babel.com', password: viewerPass, full_name: 'Executive Viewer', role: 'viewer', created_at: new Date() },
    ])
  }
  const assetCount = await db.collection('assets').countDocuments()
  if (assetCount === 0) {
    const docs = SEED_ASSETS.map(a => ({
      id: uuidv4(),
      ...a,
      photo_url: null,
      created_at: new Date(),
      updated_at: new Date(),
    }))
    await db.collection('assets').insertMany(docs)
  }
  const routeCount = await db.collection('routes').countDocuments()
  if (routeCount === 0) {
    await db.collection('routes').insertMany([
      {
        id: uuidv4(),
        name: 'North Coast Heritage Tour',
        description: 'Rute touring eksekutif dari Bandara H.A.S Hanandjoeddin menuju pantai-pantai ikonik Belitung utara (Laskar Pelangi).',
        points: [
          { lat: -2.7458, lng: 107.7549, label: 'Bandara H.A.S Hanandjoeddin' },
          { lat: -2.7459, lng: 107.6512, label: 'Tanjung Pandan Kota' },
          { lat: -2.5708, lng: 107.6889, label: 'Pantai Tanjung Kelayang' },
          { lat: -2.5582, lng: 107.7064, label: 'Pantai Tanjung Tinggi' },
          { lat: -2.6189, lng: 107.6675, label: 'Sijuk' },
        ],
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'East Belitung Beach Tour',
        description: 'Rute touring melintasi pesisir timur Belitung dari Tanjung Pandan menuju Manggar dan Pantai Burung Mandi.',
        points: [
          { lat: -2.7459, lng: 107.6512, label: 'Tanjung Pandan' },
          { lat: -2.8853, lng: 108.2748, label: 'Manggar Kota' },
          { lat: -2.8267, lng: 108.2456, label: 'Pantai Burung Mandi' },
        ],
        created_at: new Date(),
        updated_at: new Date(),
      },
    ])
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
      // Validate size <= 5MB
      const MAX = 5 * 1024 * 1024
      if (file.size && file.size > MAX) {
        return handleCORS(NextResponse.json({ error: `Ukuran file maksimal 5MB (file Anda ${(file.size / 1024 / 1024).toFixed(1)}MB)` }, { status: 400 }))
      }
      const bytes = await file.arrayBuffer()
      const buffer = Buffer.from(bytes)
      const rawExt = (file.name || 'photo.jpg').split('.').pop().toLowerCase()
      const ext = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg'
      const filename = `${uuidv4()}.${ext}`
      const uploadDir = path.join(process.cwd(), 'public', 'uploads')
      await mkdir(uploadDir, { recursive: true })
      await writeFile(path.join(uploadDir, filename), buffer)
      return handleCORS(NextResponse.json({ url: `/uploads/${filename}` }))
    }

    if (route === '/' && method === 'GET') {
      return handleCORS(NextResponse.json({ message: 'Honda Babel API', version: '1.0.0' }))
    }

    // ===== ROUTES (Touring Planner) =====
    if (route === '/routes' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const routes = await db.collection('routes').find({}).sort({ created_at: -1 }).toArray()
      const cleaned = routes.map(r => {
        const { _id, ...rest } = r
        return { ...rest, length_km: routeLengthKm(rest.points || []) }
      })
      return handleCORS(NextResponse.json({ routes: cleaned }))
    }

    if (route === '/routes' && method === 'POST') {
      const u = getUser(request)
      if (!u || u.role !== 'admin') return handleCORS(NextResponse.json({ error: 'Admin only' }, { status: 403 }))
      const body = await request.json()
      if (!body.name?.trim()) {
        return handleCORS(NextResponse.json({ error: 'Nama rute wajib diisi' }, { status: 400 }))
      }
      const sanitized = (body.points || [])
        .filter(p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng))
        .map(p => ({ lat: p.lat, lng: p.lng, label: p.label || '' }))
      const doc = {
        id: uuidv4(),
        name: body.name.trim(),
        description: body.description || '',
        points: sanitized,
        created_at: new Date(),
        updated_at: new Date(),
      }
      await db.collection('routes').insertOne(doc)
      const { _id, ...rest } = doc
      return handleCORS(NextResponse.json({ route: { ...rest, length_km: routeLengthKm(sanitized) } }))
    }

    // /routes/:id/coverage
    if (pathArr[0] === 'routes' && pathArr.length === 3 && pathArr[2] === 'coverage' && method === 'GET') {
      const u = getUser(request)
      if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
      const r = await db.collection('routes').findOne({ id: pathArr[1] })
      if (!r) return handleCORS(NextResponse.json({ error: 'Route not found' }, { status: 404 }))
      const url = new URL(request.url)
      const radiusKm = parseFloat(url.searchParams.get('radius_km') || '1')
      const assets = await db.collection('assets').find({}).toArray()
      const covered = []
      const byType = {}
      const byStatus = {}
      for (const a of assets) {
        const dist = minDistanceToRouteKm({ lat: a.latitude, lng: a.longitude }, r.points || [])
        if (dist <= radiusKm) {
          const { _id, ...rest } = a
          covered.push({ ...rest, distance_km: Number(dist.toFixed(3)) })
          byType[a.type] = (byType[a.type] || 0) + 1
          byStatus[a.status] = (byStatus[a.status] || 0) + 1
        }
      }
      return handleCORS(NextResponse.json({
        route_id: r.id,
        radius_km: radiusKm,
        total: covered.length,
        byType,
        byStatus,
        assets: covered,
      }))
    }

    // /routes/:id (GET, PUT, DELETE)
    if (pathArr[0] === 'routes' && pathArr.length === 2) {
      const id = pathArr[1]
      if (method === 'GET') {
        const u = getUser(request)
        if (!u) return handleCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
        const r = await db.collection('routes').findOne({ id })
        if (!r) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
        const { _id, ...rest } = r
        return handleCORS(NextResponse.json({ route: { ...rest, length_km: routeLengthKm(rest.points || []) } }))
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
          update.points = (body.points || [])
            .filter(p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng))
            .map(p => ({ lat: p.lat, lng: p.lng, label: p.label || '' }))
        }
        const result = await db.collection('routes').findOneAndUpdate(
          { id }, { $set: update }, { returnDocument: 'after' }
        )
        if (!result) return handleCORS(NextResponse.json({ error: 'Not found' }, { status: 404 }))
        const { _id, ...rest } = result
        return handleCORS(NextResponse.json({ route: { ...rest, length_km: routeLengthKm(rest.points || []) } }))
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
