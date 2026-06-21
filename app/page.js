'use client'

import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import SidebarNav, { NavInner } from '@/components/SidebarNav'
import SummaryPanel, { PanelInner } from '@/components/SummaryPanel'
import RouteCoverageSummary, { CoverageInner } from '@/components/RouteCoverageSummary'
import RouteSelector from '@/components/RouteSelector'
import FilterPanel from '@/components/FilterPanel'
import AssetDrawer from '@/components/AssetDrawer'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Search, X, Loader2, Menu, BarChart3, Route as RouteIcon, MapPin, Clock, Trash2, Eye, ToggleLeft, ToggleRight } from 'lucide-react'
import { useAssetTypes } from '@/lib/useAssetTypes'
import { getStoredActiveRouteId, setStoredActiveRouteId } from '@/lib/activeRoute'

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
  const [selectedTypes, setSelectedTypes] = useState([])
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [showResults, setShowResults] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [focusAsset, setFocusAsset] = useState(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false)
  const assetTypeSelectionInitialized = useRef(false)
  const { activeTypes } = useAssetTypes()

  const [routes, setRoutes] = useState([])
  const [selectedRouteId, setSelectedRouteId] = useState(null)
  const [coverage, setCoverage] = useState(null)
  const [fitBoundsKey, setFitBoundsKey] = useState(0)
  const [showActiveRoute, setShowActiveRoute] = useState(true)

  const activeRoute = useMemo(() => routes.find(r => r.id === selectedRouteId) || null, [routes, selectedRouteId])
  const coveredIds = useMemo(() => {
    if (!coverage?.assets) return null
    return new Set(coverage.assets.map(a => a.id))
  }, [coverage])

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
      .catch(() => { if (mounted) router.replace('/login') })
    return () => { mounted = false }
  }, [router])

  useEffect(() => {
    if (!authChecked) return
    const storedRouteId = getStoredActiveRouteId()
    setSelectedRouteId(storedRouteId)
    fetch('/api/assets')
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`Assets API ${r.status}`)))
      .then(d => setAssets(Array.isArray(d.assets) ? d.assets : []))
      .catch((err) => { if (process.env.NODE_ENV !== 'production') console.error('[Dashboard] assets load failed', err); setAssets([]) })
    fetch('/api/assets/stats')
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`Stats API ${r.status}`)))
      .then(d => setStats(d || { total: 0, byType: {}, byStatus: {} }))
      .catch((err) => { if (process.env.NODE_ENV !== 'production') console.error('[Dashboard] stats load failed', err); setStats({ total: 0, byType: {}, byStatus: {} }) })
    fetch('/api/routes')
      .then(r => r.ok ? r.json() : Promise.reject(new Error(`Routes API ${r.status}`)))
      .then(d => setRoutes(Array.isArray(d.routes) ? d.routes : []))
      .catch((err) => { if (process.env.NODE_ENV !== 'production') console.error('[Dashboard] routes load failed', err); setRoutes([]) })
  }, [authChecked])

  useEffect(() => {
    const syncActiveRoute = (event) => setSelectedRouteId(event.detail?.routeId || getStoredActiveRouteId())
    if (typeof window === 'undefined') return
    window.addEventListener('honda-babel-active-route-change', syncActiveRoute)
    window.addEventListener('storage', syncActiveRoute)
    return () => {
      window.removeEventListener('honda-babel-active-route-change', syncActiveRoute)
      window.removeEventListener('storage', syncActiveRoute)
    }
  }, [])

  useEffect(() => {
    if (!selectedRouteId || routes.length === 0) return
    if (!routes.some(r => r.id === selectedRouteId)) {
      if (process.env.NODE_ENV !== 'production') console.error('[Dashboard] Invalid activeRouteId cleared', selectedRouteId)
      setStoredActiveRouteId(null)
      setSelectedRouteId(null)
    }
  }, [routes, selectedRouteId])

  // Fetch coverage when route changes
  useEffect(() => {
    if (!selectedRouteId) { setCoverage(null); return }
    fetch(`/api/routes/${selectedRouteId}/coverage?radius_km=0.5`)
      .then(r => r.json())
      .then(d => setCoverage(d))
      .catch(() => setCoverage(null))
    setFitBoundsKey(k => k + 1) // trigger fit bounds
  }, [selectedRouteId])

  useEffect(() => {
    if (!activeTypes.length) return
    const activeValues = activeTypes.map(t => t.value)
    if (!assetTypeSelectionInitialized.current) {
      setSelectedTypes(activeValues)
      assetTypeSelectionInitialized.current = true
      return
    }
    setSelectedTypes(prev => prev.filter(type => activeValues.includes(type)))
  }, [activeTypes])

  const filteredAssets = useMemo(() => {
    return (Array.isArray(assets) ? assets : []).filter(a => a && selectedTypes.includes(a.type))
  }, [assets, selectedTypes])

  useEffect(() => {
    if (!search) { setSearchResults([]); setShowResults(false); return }
    const q = search.toLowerCase()
    const results = (Array.isArray(assets) ? assets : []).filter(a =>
      a?.name?.toLowerCase().includes(q) ||
      a?.address?.toLowerCase().includes(q) ||
      a?.area?.toLowerCase().includes(q)
    ).slice(0, 8)
    setSearchResults(results)
    setShowResults(true)
  }, [search, assets])

  const onMarkerClick = useCallback((asset) => {
    setSelectedAsset(asset)
    setDrawerOpen(true)
  }, [])

  const pickFromSearch = (a) => {
    if (!a) return
    setFocusAsset({ ...a, _ts: Date.now() })
    setSelectedAsset(a)
    setDrawerOpen(true)
    setShowResults(false)
    setSearch(a.name)
  }

  const handleActiveRouteChange = (routeId) => {
    setStoredActiveRouteId(routeId)
    setSelectedRouteId(routeId)
    setShowActiveRoute(true)
  }

  const clearActiveRoute = () => {
    setStoredActiveRouteId(null)
    setSelectedRouteId(null)
    setCoverage(null)
  }

  if (!authChecked) {
    return <div className="min-h-screen flex items-center justify-center bg-[#0a0a0b]"><Loader2 className="w-8 h-8 text-red-500 animate-spin" /></div>
  }

  const routeActive = !!activeRoute
  const displayRoute = routeActive && showActiveRoute
  const summaryToShow = routeActive ? (
    <RouteCoverageSummary route={activeRoute} coverage={coverage} />
  ) : (
    <SummaryPanel stats={stats} />
  )

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0a0a0b]">
      <SidebarNav user={user} />

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-64 p-0 bg-[#0c0c0e] border-zinc-900 text-white">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main menu</SheetDescription>
          <NavInner user={user} onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <main className="flex-1 relative min-w-0">
        {/* Mobile top bar */}
        <div className="md:hidden absolute top-3 left-3 right-3 z-[1000] flex items-center gap-2">
          <button onClick={() => setMobileNavOpen(true)} aria-label="Open menu"
            className="shrink-0 w-11 h-11 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 flex items-center justify-center shadow-xl">
            <Menu className="w-5 h-5 text-white" />
          </button>
          <MobileSearch
            search={search} setSearch={setSearch}
            showResults={showResults} setShowResults={setShowResults}
            searchResults={searchResults} pickFromSearch={pickFromSearch}
          />
          <button onClick={() => setMobileSummaryOpen(true)} aria-label="Open summary"
            className="xl:hidden shrink-0 w-11 h-11 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 flex items-center justify-center shadow-xl">
            <BarChart3 className="w-5 h-5 text-red-500" />
          </button>
        </div>

        {/* Desktop search */}
        <div className="hidden md:block absolute top-4 right-4 z-[1000] w-96">
          <DesktopSearch search={search} setSearch={setSearch} showResults={showResults} setShowResults={setShowResults} searchResults={searchResults} pickFromSearch={pickFromSearch} />
        </div>

        {/* Summary toggle button (md->xl) */}
        <button onClick={() => setMobileSummaryOpen(true)} aria-label="Open summary"
          className="hidden md:flex xl:hidden absolute top-4 right-[26rem] z-[1000] w-11 h-11 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 items-center justify-center shadow-xl">
          <BarChart3 className={`w-5 h-5 ${routeActive ? 'text-amber-500' : 'text-red-500'}`} />
        </button>

        <FilterPanel selectedTypes={selectedTypes} onChange={setSelectedTypes} />

        {/* Route selector (top center) */}
        <div className="absolute top-[72px] md:top-4 left-1/2 -translate-x-1/2 z-[1000] w-[90%] md:w-auto max-w-[320px]">
          <RouteSelector routes={routes} selectedId={selectedRouteId} onChange={handleActiveRouteChange} />
        </div>

        {routeActive && (
          <button
            onClick={() => setShowActiveRoute(v => !v)}
            className="absolute top-[130px] md:top-20 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 text-xs font-semibold text-white shadow-2xl transition"
          >
            {showActiveRoute ? <ToggleRight className="w-4 h-4 text-emerald-400" /> : <ToggleLeft className="w-4 h-4 text-zinc-500" />}
            Tampilkan Rute Aktif {showActiveRoute ? 'ON' : 'OFF'}
          </button>
        )}

        <ActiveRouteCard route={activeRoute} coverage={coverage} onDetail={() => router.push('/routes')} onClear={clearActiveRoute} />

        <MapView
          assets={filteredAssets}
          onMarkerClick={onMarkerClick}
          focusAsset={focusAsset}
          routePoints={displayRoute ? activeRoute.points : null}
          routeGeometry={displayRoute ? activeRoute.route_geometry : null}
          fallbackMode={displayRoute && activeRoute.routing_status === 'fallback'}
          coveredIds={displayRoute ? coveredIds : null}
          fitRouteBounds={displayRoute}
          key={`map-${fitBoundsKey}`}
        />

        {/* Floating stats badge */}
        <div className="absolute bottom-[90px] md:bottom-8 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl">
          {routeActive ? (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="text-xs text-zinc-300 font-medium whitespace-nowrap">
                Route: <span className="text-white font-bold">{coverage?.total || 0}</span> assets dalam 500 m
              </span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs text-zinc-300 font-medium whitespace-nowrap">
                <span className="text-white font-bold">{filteredAssets.length}</span> / {assets.length} assets visible
              </span>
            </>
          )}
        </div>
      </main>

      {summaryToShow}

      {/* Mobile summary drawer */}
      <Sheet open={mobileSummaryOpen} onOpenChange={setMobileSummaryOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 bg-[#0c0c0e] border-zinc-900 text-white overflow-y-auto">
          <SheetTitle className="sr-only">{routeActive ? 'Route Coverage' : 'Executive Summary'}</SheetTitle>
          <SheetDescription className="sr-only">Metrics and breakdown</SheetDescription>
          {routeActive ? (
            <CoverageInner route={activeRoute} coverage={coverage} />
          ) : (
            stats && <PanelInner stats={stats} />
          )}
        </SheetContent>
      </Sheet>

      <AssetDrawer asset={selectedAsset} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  )
}

function ActiveRouteCard({ route, coverage, onDetail, onClear }) {
  if (!route) return null

  return (
    <div className="hidden md:flex absolute left-4 bottom-8 z-[900] w-[300px] flex-col rounded-2xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-amber-900/40 shadow-2xl overflow-hidden">
      <div className="p-4 border-b border-zinc-900 bg-gradient-to-r from-amber-500/10 to-red-500/10">
        <div className="flex items-center gap-2 mb-2">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <p className="text-[10px] uppercase tracking-widest font-bold text-amber-300">Rute Aktif</p>
        </div>
        <h2 className="text-base font-black text-white leading-tight line-clamp-2">{route.name}</h2>
      </div>
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-zinc-950/80 border border-zinc-900 p-2 text-center flex flex-col justify-center">
            <MapPin className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <p className="text-base font-black text-white leading-none">{route.points?.length || 0}</p>
            <p className="text-[9px] text-zinc-500 mt-1">Titik</p>
          </div>
          <div className="rounded-xl bg-zinc-950/80 border border-zinc-900 p-2 text-center flex flex-col justify-center">
            <RouteIcon className="w-4 h-4 text-blue-400 mx-auto mb-1" />
            <p className="text-base font-black text-white leading-none">{(route.length_km || 0).toFixed(1)}</p>
            <p className="text-[9px] text-zinc-500 mt-1">KM</p>
          </div>
          <div className="rounded-xl bg-zinc-950/80 border border-zinc-900 p-2 text-center flex flex-col justify-center">
            <Clock className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <p className="text-sm font-black text-white leading-none whitespace-normal break-words">{route.route_summary?.duration_text || '-'}</p>
            <p className="text-[9px] text-zinc-500 mt-1">Estimasi</p>
          </div>
        </div>
        <div className="rounded-xl bg-amber-500/10 border border-amber-900/30 p-3">
          <p className="text-xs text-zinc-400">Coverage asset 500 m</p>
          <p className="text-2xl font-black text-white">{coverage?.total ?? 0}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={onDetail} size="sm" className="flex-1 bg-amber-600 hover:bg-amber-700 text-xs">
            <Eye className="w-3.5 h-3.5 mr-1" /> Lihat Detail Rute
          </Button>
          <Button onClick={onClear} size="sm" variant="outline" className="border-zinc-800 hover:bg-red-600/10 hover:text-red-400 text-xs">
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )
}

function DesktopSearch({ search, setSearch, showResults, setShowResults, searchResults, pickFromSearch }) {
  const ref = useRef(null)
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setShowResults(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [setShowResults])

  return (
    <div ref={ref} className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
      <Input value={search} onChange={(e) => setSearch(e.target.value)} onFocus={() => search && setShowResults(true)}
        placeholder="Search assets, area, address..."
        className="pl-9 pr-9 h-11 bg-[#0c0c0e]/95 backdrop-blur-xl border-zinc-800 text-white shadow-2xl focus:border-red-600" />
      {search && (
        <button onClick={() => { setSearch(''); setShowResults(false) }} className="absolute right-3 top-1/2 -translate-y-1/2">
          <X className="w-4 h-4 text-zinc-500 hover:text-white" />
        </button>
      )}
      {showResults && searchResults.length > 0 && <SearchResults results={searchResults} onPick={pickFromSearch} />}
    </div>
  )
}

function MobileSearch({ search, setSearch, showResults, setShowResults, searchResults, pickFromSearch }) {
  const ref = useRef(null)
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setShowResults(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [setShowResults])

  return (
    <div ref={ref} className="relative flex-1">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search assets..."
        className="pl-9 pr-9 h-11 bg-[#0c0c0e]/95 backdrop-blur-xl border-zinc-800 text-white shadow-xl" />
      {search && (
        <button onClick={() => { setSearch(''); setShowResults(false) }} className="absolute right-3 top-1/2 -translate-y-1/2">
          <X className="w-4 h-4 text-zinc-500" />
        </button>
      )}
      {showResults && searchResults.length > 0 && <SearchResults results={searchResults} onPick={pickFromSearch} />}
    </div>
  )
}

function SearchResults({ results, onPick }) {
  const { getTypeMeta } = useAssetTypes()

  return (
    <div className="absolute top-12 left-0 right-0 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl overflow-hidden max-h-80 overflow-y-auto">
      {results.map(a => {
        const m = getTypeMeta(a.type)
        return (
          <button key={a.id} onClick={() => onPick(a)} className="w-full flex items-start gap-3 px-4 py-3 hover:bg-zinc-900 text-left border-b border-zinc-900 last:border-0 transition">
            <span className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0" style={{ background: m.color }} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{a.name}</p>
              <p className="text-xs text-zinc-500 truncate">{m.label} • {a.area || a.address}</p>
            </div>
          </button>
        )
      })}
    </div>
  )
}
