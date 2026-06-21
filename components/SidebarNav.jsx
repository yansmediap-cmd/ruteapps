'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, Map, Database, LogOut, Route } from 'lucide-react'
import { toast } from 'sonner'

function NavInner({ user, onNavigate }) {
  const pathname = usePathname()
  const router = useRouter()

  const items = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/?view=map', label: 'Map View', icon: Map, match: '/' },
    ...(user?.role === 'admin' ? [
      { href: '/assets', label: 'Asset Management', icon: Database },
      { href: '/routes', label: 'Route Touring', icon: Route },
    ] : []),
  ]

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    toast.success('Logged out')
    router.replace('/login')
  }

  return (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-zinc-900">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center shadow-md shadow-red-900/40">
            <span className="text-white font-black text-lg">H</span>
          </div>
          <div>
            <h2 className="text-sm font-bold text-white leading-tight">Honda Babel</h2>
            <p className="text-[10px] text-zinc-500 uppercase tracking-wider">Executive Touring</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 text-[10px] text-zinc-600 uppercase tracking-widest font-semibold mb-2">Main</p>
        {items.map((it) => {
          const active = (it.match || it.href) === pathname
          const Icon = it.icon
          return (
            <Link key={it.label} href={it.href} onClick={onNavigate}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${active ? 'bg-red-600/15 text-red-400 border border-red-900/40' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white border border-transparent'}`}>
              <Icon className="w-4 h-4" />
              {it.label}
            </Link>
          )
        })}
      </nav>

      <div className="p-3 border-t border-zinc-900">
        <div className="px-2 py-2 mb-2">
          <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
          <p className="text-[10px] text-zinc-500 capitalize">{user?.role}</p>
        </div>
        <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-400 hover:bg-red-600/10 hover:text-red-400 transition">
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  )
}

export default function SidebarNav({ user }) {
  return (
    <aside className="hidden md:flex w-64 shrink-0 h-screen border-r border-zinc-900 bg-[#0c0c0e] flex-col">
      <NavInner user={user} />
    </aside>
  )
}

export { NavInner }
