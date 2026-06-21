'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { Loader2, ShieldCheck } from 'lucide-react'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetch('/api/auth/me')
      .then(r => r.ok ? r.json() : { user: null })
      .then(d => {
        if (active && d?.user) router.replace('/')
      })
      .catch((err) => {
        if (process.env.NODE_ENV !== 'production') console.error('[LoginPage] auth check failed', err)
      })
    return () => { active = false }
  }, [router])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const message = data?.error || 'Email atau password salah'
        setError(message)
        toast.error(message)
        return
      }
      toast.success(`Selamat datang, ${data?.user?.full_name || 'User'}`)
      router.replace('/')
    } catch (err) {
      const message = 'Login gagal. Periksa koneksi server lalu coba lagi.'
      if (process.env.NODE_ENV !== 'production') console.error('[LoginPage] login failed', err)
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-[#0a0a0b] via-[#16040a] to-[#0a0a0b] p-6">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] bg-red-600/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-[600px] h-[600px] bg-red-600/5 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center shadow-lg shadow-red-900/40 mb-4">
            <span className="text-white font-black text-2xl tracking-tight">H</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Honda Babel</h1>
          <p className="text-sm text-zinc-400 mt-1">Executive Touring Dashboard</p>
        </div>

        <Card className="border-zinc-800 bg-zinc-950/60 backdrop-blur-xl p-8 shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-zinc-300">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                autoComplete="email"
                className="bg-zinc-900 border-zinc-800 text-white focus:ring-red-600 focus:border-red-600"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-zinc-300">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                autoComplete="current-password"
                className="bg-zinc-900 border-zinc-800 text-white focus:ring-red-600 focus:border-red-600"
              />
            </div>
            {error && (
              <div
                id="login-error"
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-200"
              >
                {error}
              </div>
            )}
            <Button type="submit" disabled={loading} className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold h-11">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
              {loading ? 'Memverifikasi...' : 'Masuk Dashboard'}
            </Button>
          </form>
        </Card>

        <p className="text-center text-xs text-zinc-600 mt-6">
          © 2025 Honda Babel • Belitung Island Branding Coverage
        </p>
      </div>
    </div>
  )
}
