import jwt from 'jsonwebtoken'
import { cookies } from 'next/headers'

const JWT_SECRET = process.env.JWT_SECRET || 'honda_babel_dev_secret'
const COOKIE_NAME = 'hb_session'

export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' })
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch {
    return null
  }
}

export async function getCurrentUser() {
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return null
  return verifyToken(token)
}

export function getUserFromRequest(request) {
  const cookie = request.cookies.get('hb_session')?.value
  if (!cookie) return null
  return verifyToken(cookie)
}

const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || ''
const isHttps = appUrl.startsWith('https://')

export const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: isHttps ? 'none' : 'lax',
  secure: isHttps,
  path: '/',
  maxAge: 60 * 60 * 24 * 7,
}

export { COOKIE_NAME }
