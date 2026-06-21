'use client'

import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import SidebarNav, { NavInner } from '@/components/SidebarNav'
import SummaryPanel, { PanelInner } from '@/components/SummaryPanel'
import FilterPanel from '@/components/FilterPanel'
import AssetDrawer from '@/components/AssetDrawer'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { ASSET_TYPES, getTypeMeta } from '@/lib/constants'
import { Search, X, Loader2, Menu, BarChart3 } from 'lucide-react'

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
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false)
  const searchRef = useRef(null)

  // Auth check with proper error handling
  useEffect(() => {
    let mounted = true
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(d => {
        if (!mounted) return
        if (!d.user) { router.replace('/login'); return }
        setUser(d.user)
        setAuthChecked(true)
      })
      .catch(() => {
        if (mounted) router.replace('/login')
      })
    return () => { mounted = false }
  }, [router])

  // Fetch data
  useEffect(() => {
    if (!authChecked) return
    fetch('/api/assets')
      .then(r => r.json())
      .then(d => setAssets(d.assets || []))
      .catch(() => setAssets([]))
    fetch('/api/assets/stats')
      .then(r => r.json())
      .then(d => setStats(d))
      .catch(() => setStats({ total: 0, byType: {}, byStatus: {} }))
  }, [authChecked])

  const filteredAssets = useMemo(() => {
    return assets.filter(a => selectedTypes.includes(a.type))
  }, [assets, selectedTypes])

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

  // Click-outside to close search results
  useEffect(() => {
    const handler = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowResults(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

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
      {/* Desktop sidebar */}
      <SidebarNav user={user} />

      {/* Mobile sidebar drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-64 p-0 bg-[#0c0c0e] border-zinc-900 text-white">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main menu</SheetDescription>
          <NavInner user={user} onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main map area */}
      <main className="flex-1 relative min-w-0">
        {/* Mobile top bar */}
        <div className="md:hidden absolute top-3 left-3 right-3 z-[1000] flex items-center gap-2">
          <button onClick={() => setMobileNavOpen(true)} aria-label="Open menu"
            className="shrink-0 w-11 h-11 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 flex items-center justify-center shadow-xl">
            <Menu className="w-5 h-5 text-white" />
          </button>
          <div ref={searchRef} className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search assets..."
              className="pl-9 pr-9 h-11 bg-[#0c0c0e]/95 backdrop-blur-xl border-zinc-800 text-white shadow-xl" />
            {search && (
              <button onClick={() => { setSearch(''); setShowResults(false) }} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="w-4 h-4 text-zinc-500" />
              </button>
            )}
            {showResults && searchResults.length > 0 && (
              <div className="absolute top-12 left-0 right-0 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl overflow-hidden max-h-80 overflow-y-auto">
                {searchResults.map(a => {
                  const m = getTypeMeta(a.type)
                  return (
                    <button key={a.id} onClick={() => pickFromSearch(a)} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-zinc-900 text-left border-b border-zinc-900 last:border-0">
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
          <button onClick={() => setMobileSummaryOpen(true)} aria-label="Open summary"
            className="xl:hidden shrink-0 w-11 h-11 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 flex items-center justify-center shadow-xl">
            <BarChart3 className="w-5 h-5 text-red-500" />
          </button>
        </div>

        {/* Desktop search */}
        <div ref={null} className="hidden md:block absolute top-4 right-4 z-[1000] w-96">
          <DesktopSearch
            search={search}
            setSearch={setSearch}
            showResults={showResults}
            setShowResults={setShowResults}
            searchResults={searchResults}
            pickFromSearch={pickFromSearch}
          />
        </div>

        {/* Summary toggle button (desktop tablet - between md and xl) */}
        <button onClick={() => setMobileSummaryOpen(true)} aria-label="Open summary"
          className="hidden md:flex xl:hidden absolute top-4 right-[26rem] z-[1000] w-11 h-11 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 items-center justify-center shadow-xl">
          <BarChart3 className="w-5 h-5 text-red-500" />
        </button>

        <FilterPanel selectedTypes={selectedTypes} onChange={setSelectedTypes} />

        <MapView assets={filteredAssets} onMarkerClick={onMarkerClick} focusAsset={focusAsset} />

        {/* Floating stats badge */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 md:left-6 md:translate-x-0 z-[1000] flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="text-xs text-zinc-300 font-medium whitespace-nowrap">
            <span className="text-white font-bold">{filteredAssets.length}</span> / {assets.length} assets visible
          </span>
        </div>
      </main>

      <SummaryPanel stats={stats} />

      {/* Mobile summary drawer */}
      <Sheet open={mobileSummaryOpen} onOpenChange={setMobileSummaryOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 bg-[#0c0c0e] border-zinc-900 text-white overflow-y-auto">
          <SheetTitle className="sr-only">Executive Summary</SheetTitle>
          <SheetDescription className="sr-only">Asset metrics and breakdown</SheetDescription>
          {stats && <PanelInner stats={stats} />}
        </SheetContent>
      </Sheet>

      <AssetDrawer asset={selectedAsset} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  )
}

function DesktopSearch({ search, setSearch, showResults, setShowResults, searchResults, pickFromSearch }) {
  const ref = useRef(null)
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setShowResults(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [setShowResults])

  return (
    <div ref={ref} className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onFocus={() => search && setShowResults(true)}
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
  )
}
