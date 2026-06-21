'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import SidebarNav from '@/components/SidebarNav'
import SummaryPanel from '@/components/SummaryPanel'
import FilterPanel from '@/components/FilterPanel'
import AssetDrawer from '@/components/AssetDrawer'
import { Input } from '@/components/ui/input'
import { ASSET_TYPES, getTypeMeta } from '@/lib/constants'
import { Search, X, Loader2 } from 'lucide-react'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => (
  <div className="w-full h-full flex items-center justify-center bg-[#0a0a0b]">
    <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
  </div>
)})

export default function App() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [assets, setAssets] = useState([])
  const [stats, setStats] = useState(null)
  const [selectedTypes, setSelectedTypes] = useState(ASSET_TYPES.map(t => t.value))
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [showResults, setShowResults] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [focusAsset, setFocusAsset] = useState(null)

  // Auth check
  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => {
      if (!d.user) { router.replace('/login'); return }
      setUser(d.user)
      setAuthChecked(true)
    })
  }, [router])

  // Fetch data
  useEffect(() => {
    if (!authChecked) return
    fetch('/api/assets').then(r => r.json()).then(d => setAssets(d.assets || []))
    fetch('/api/assets/stats').then(r => r.json()).then(d => setStats(d))
  }, [authChecked])

  // Filter assets by selected types
  const filteredAssets = useMemo(() => {
    return assets.filter(a => selectedTypes.includes(a.type))
  }, [assets, selectedTypes])

  // Search
  useEffect(() => {
    if (!search) { setSearchResults([]); setShowResults(false); return }
    const q = search.toLowerCase()
    const results = assets.filter(a =>
      a.name.toLowerCase().includes(q) ||
      a.address?.toLowerCase().includes(q) ||
      a.area?.toLowerCase().includes(q)
    ).slice(0, 8)
    setSearchResults(results)
    setShowResults(true)
  }, [search, assets])

  const onMarkerClick = useCallback((asset) => {
    setSelectedAsset(asset)
    setDrawerOpen(true)
  }, [])

  const pickFromSearch = (a) => {
    setFocusAsset({ ...a, _ts: Date.now() })
    setSelectedAsset(a)
    setDrawerOpen(true)
    setShowResults(false)
    setSearch(a.name)
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0b]">
        <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
      </div>
    )
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0a0a0b]">
      <SidebarNav user={user} />

      {/* Main map area */}
      <main className="flex-1 relative">
        {/* Search bar overlay */}
        <div className="absolute top-4 right-4 z-[1000] w-96">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assets, area, address..."
              className="pl-9 pr-9 h-11 bg-[#0c0c0e]/95 backdrop-blur-xl border-zinc-800 text-white shadow-2xl focus:border-red-600"
            />
            {search && (
              <button onClick={() => { setSearch(''); setShowResults(false) }} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="w-4 h-4 text-zinc-500 hover:text-white" />
              </button>
            )}
            {showResults && searchResults.length > 0 && (
              <div className="absolute top-12 left-0 right-0 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl overflow-hidden max-h-80 overflow-y-auto">
                {searchResults.map(a => {
                  const m = getTypeMeta(a.type)
                  return (
                    <button key={a.id} onClick={() => pickFromSearch(a)} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-zinc-900 text-left border-b border-zinc-900 last:border-0 transition">
                      <span className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0" style={{ background: m.color }} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">{a.name}</p>
                        <p className="text-xs text-zinc-500 truncate">{m.label} • {a.area || a.address}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <FilterPanel selectedTypes={selectedTypes} onChange={setSelectedTypes} />

        <MapView assets={filteredAssets} onMarkerClick={onMarkerClick} focusAsset={focusAsset} />

        {/* Floating stats badge */}
        <div className="absolute bottom-6 left-6 z-[1000] flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs text-zinc-300 font-medium">
            <span className="text-white font-bold">{filteredAssets.length}</span> / {assets.length} assets visible
          </span>
        </div>
      </main>

      <SummaryPanel stats={stats} />

      <AssetDrawer asset={selectedAsset} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  )
}
