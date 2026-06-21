'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, Map, Database, LogOut, Route, Palette } from 'lucide-react'
import { toast } from 'sonner'
import { getStoredMapTheme, MAP_THEMES, setStoredMapTheme } from '@/lib/mapTheme'

function NavInner({ user, onNavigate }) {
  const pathname = usePathname()
  const router = useRouter()
  const [mapTheme, setMapTheme] = useState(MAP_THEMES.ASSET_FOCUS)

  useEffect(() => {
    setMapTheme(getStoredMapTheme())
  }, [])

  const items = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { href: '/?view=map', label: 'Map View', icon: Map, query: 'view=map' },
    { href: '/routes', label: 'Route Touring', icon: Route },
    ...(user?.role === 'admin' ? [
      { href: '/assets', label: 'Asset Management', icon: Database },
    ] : []),
  ]

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    toast.success('Logged out')
    router.replace('/login')
  }

  const handleMapThemeChange = (theme) => {
    setMapTheme(theme)
    setStoredMapTheme(theme)
    const label = theme === MAP_THEMES.ASSET_FOCUS ? 'Asset Focus Mode' : theme === MAP_THEMES.DARK ? 'Dark' : 'Light'
    toast.success(`Map Theme: ${label}`)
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
          const active = it.query
            ? typeof window !== 'undefined' && pathname === '/' && window.location.search.includes(it.query)
            : it.exact
              ? pathname === it.href && (typeof window === 'undefined' || !window.location.search)
              : pathname === it.href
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
        <div className="px-2 py-3 mb-2 rounded-xl bg-zinc-950/70 border border-zinc-900">
          <div className="flex items-center gap-2 mb-2">
            <Palette className="w-3.5 h-3.5 text-red-400" />
            <p className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Map Theme</p>
          </div>
          <div className="grid grid-cols-1 gap-1 rounded-lg bg-black/30 p-1">
            <button
              type="button"
              onClick={() => handleMapThemeChange(MAP_THEMES.ASSET_FOCUS)}
              className={`rounded-md px-2 py-1.5 text-xs font-semibold transition ${mapTheme === MAP_THEMES.ASSET_FOCUS ? 'bg-gradient-to-r from-amber-500 to-red-600 text-white shadow shadow-red-950/30' : 'text-zinc-400 hover:text-white hover:bg-zinc-900'}`}
            >
              Asset Focus
            </button>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => handleMapThemeChange(MAP_THEMES.LIGHT)}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold transition ${mapTheme === MAP_THEMES.LIGHT ? 'bg-white text-zinc-950 shadow' : 'text-zinc-400 hover:text-white hover:bg-zinc-900'}`}
              >
                Light
              </button>
              <button
                type="button"
                onClick={() => handleMapThemeChange(MAP_THEMES.DARK)}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold transition ${mapTheme === MAP_THEMES.DARK ? 'bg-red-600 text-white shadow' : 'text-zinc-400 hover:text-white hover:bg-zinc-900'}`}
              >
                Dark
              </button>
            </div>
          </div>
        </div>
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
