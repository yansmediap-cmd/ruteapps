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
  const [email, setEmail] = useState('admin@honda-babel.com')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => {
      if (d.user) router.replace('/')
    })
  }, [router])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Login gagal')
      toast.success(`Selamat datang, ${data.user.full_name}`)
      router.replace('/')
    } catch (err) {
      toast.error(err.message)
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
                className="bg-zinc-900 border-zinc-800 text-white focus:ring-red-600 focus:border-red-600"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-zinc-300">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                className="bg-zinc-900 border-zinc-800 text-white focus:ring-red-600 focus:border-red-600"
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold h-11">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
              {loading ? 'Memverifikasi...' : 'Masuk Dashboard'}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-800/80">
            <p className="text-xs text-zinc-500 uppercase tracking-wider mb-3 font-semibold">Default Credentials</p>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span className="font-mono">admin@honda-babel.com</span>
                <span className="font-mono text-red-400">admin123</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span className="font-mono">viewer@honda-babel.com</span>
                <span className="font-mono text-blue-400">viewer123</span>
              </div>
            </div>
          </div>
        </Card>

        <p className="text-center text-xs text-zinc-600 mt-6">
          © 2025 Honda Babel • Belitung Island Branding Coverage
        </p>
      </div>
    </div>
  )
}
