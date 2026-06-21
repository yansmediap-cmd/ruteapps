'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import SidebarNav, { NavInner } from '@/components/SidebarNav'
import RouteFormDialog from '@/components/RouteFormDialog'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Plus, Search, Edit, Trash2, Loader2, Route as RouteIcon, MapPin, Menu, Eye, CheckCircle2, RefreshCw, AlertTriangle } from 'lucide-react'
import { getStoredActiveRouteId, setStoredActiveRouteId } from '@/lib/activeRoute'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false })

export default function RoutesPage() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [routes, setRoutes] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editRoute, setEditRoute] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [previewRoute, setPreviewRoute] = useState(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [activeRouteId, setActiveRouteId] = useState(null)
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => {
      if (!d.user) { router.replace('/login'); return }
      setUser(d.user)
      setActiveRouteId(getStoredActiveRouteId())
      loadRoutes()
    }).catch(() => router.replace('/login'))
  }, [router])

  const loadRoutes = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/routes')
      if (!res.ok) throw new Error(`Routes API ${res.status}`)
      const d = await res.json()
      setRoutes(Array.isArray(d.routes) ? d.routes : [])
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[RoutesPage] routes load failed', err)
      setRoutes([])
    } finally {
      setLoading(false)
    }
  }

  const filtered = useMemo(() => {
    if (!search) return Array.isArray(routes) ? routes : []
    const q = search.toLowerCase()
    return (Array.isArray(routes) ? routes : []).filter(r => r?.name?.toLowerCase().includes(q) || r?.description?.toLowerCase().includes(q))
  }, [routes, search])

  const handleSetActiveRoute = (route) => {
    if ((route.points || []).length < 2) {
      toast.error('Rute aktif minimal membutuhkan 2 titik')
      return
    }
    setStoredActiveRouteId(route.id)
    setActiveRouteId(route.id)
    toast.success(`Rute aktif: ${route.name}`)
  }

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      const res = await fetch(`/api/routes/${deleteId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Gagal hapus')
      if (activeRouteId === deleteId) {
        setStoredActiveRouteId(null)
        setActiveRouteId(null)
      }
      toast.success('Rute dihapus')
      setDeleteId(null)
      loadRoutes()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleRegenerate = async (routeId) => {
    try {
      toast.info('Regenerating route geometry...')
      const res = await fetch(`/api/routes/${routeId}/regenerate`, { method: 'POST' })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Gagal regenerate')
      if (d.route?.routing_status === 'fallback') {
        toast.warning(`Route masih fallback: ${d.route.routing_warning || 'Google Directions API error'}`)
      } else {
        toast.success('Route geometry berhasil diperbarui!')
      }
      loadRoutes()
    } catch (err) {
      toast.error(err.message)
    }
  }

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center bg-[#0a0a0b]"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
  }

  return (
    <div className="flex h-screen bg-[#0a0a0b]">
      <SidebarNav user={user} />

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-64 p-0 bg-[#0c0c0e] border-zinc-900 text-white">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main menu</SheetDescription>
          <NavInner user={user} onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <main className="flex-1 overflow-y-auto min-w-0">
        <div className="sticky top-0 z-10 bg-[#0a0a0b]/95 backdrop-blur-xl border-b border-zinc-900 px-4 md:px-8 py-5">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => setMobileNavOpen(true)} aria-label="Open menu" className="md:hidden shrink-0 w-10 h-10 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <Menu className="w-5 h-5 text-white" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <RouteIcon className="w-5 h-5 text-amber-500 shrink-0" />
                  <h1 className="text-xl md:text-2xl font-bold text-white truncate">Route Touring Planner</h1>
                </div>
                <p className="text-xs md:text-sm text-zinc-500 hidden sm:block">Kelola dan pilih rute touring aktif Honda Babel</p>
              </div>
            </div>
            {isAdmin && (
              <Button onClick={() => { setEditRoute(null); setDialogOpen(true) }} className="bg-amber-600 hover:bg-amber-700 shrink-0">
                <Plus className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Buat Rute</span>
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <Input placeholder="Cari rute..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-zinc-950 border-zinc-800" />
            </div>
            <div className="text-sm text-zinc-500 ml-auto whitespace-nowrap">
              <span className="text-white font-bold">{filtered.length}</span> / {routes.length} rute
            </div>
          </div>
        </div>

        <div className="p-4 md:p-8">
          {loading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 text-zinc-500">Belum ada rute.</div>
          ) : (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map(r => {
                const isActive = activeRouteId === r.id
                return (
                  <div key={r.id} className={`rounded-xl bg-[#0c0c0e] border overflow-hidden transition group ${isActive ? 'border-amber-500/70 shadow-lg shadow-amber-950/30' : 'border-zinc-900 hover:border-amber-900/40'}`}>
                    <div className="h-40 bg-zinc-950 relative">
                      <MapView routePoints={r.points} routeGeometry={r.route_geometry} fitRouteBounds height="100%" />
                      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/60 to-transparent" />
                      {isActive && <Badge className="absolute top-3 left-3 bg-amber-500 text-black border-0"><CheckCircle2 className="w-3 h-3 mr-1" /> Aktif</Badge>}
                    </div>
                    <div className="p-4">
                      <h3 className="font-bold text-white text-base mb-1 truncate">{r.name}</h3>
                      <p className="text-xs text-zinc-500 line-clamp-2 mb-3 min-h-[2rem]">{r.description || 'Tanpa deskripsi'}</p>
                      <div className="flex items-center gap-3 text-xs text-zinc-400 mb-3">
                        <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-amber-500" /> {r.points?.length || 0} titik</span>
                        <span className="flex items-center gap-1"><RouteIcon className="w-3 h-3 text-blue-500" /> {(r.length_km || 0).toFixed(1)} km</span>
                        {r.route_source === 'google_directions' || r.route_source === 'osrm_directions' ? (
                          <span className="flex items-center gap-1 text-blue-400"><RouteIcon className="w-3 h-3" /> Google Directions</span>
                        ) : (
                          <span className="flex items-center gap-1 text-yellow-500"><AlertTriangle className="w-3 h-3" /> Fallback</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-900">
                        <Button size="sm" onClick={() => handleSetActiveRoute(r)} className={`flex-1 text-xs ${isActive ? 'bg-amber-500 text-black hover:bg-amber-400' : 'bg-amber-600 hover:bg-amber-700'}`}>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Jadikan Rute Aktif
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setPreviewRoute(r)} className="flex-1 border-zinc-800 hover:bg-zinc-900 text-xs">
                          <Eye className="w-3.5 h-3.5 mr-1" /> Preview
                        </Button>
                        {isAdmin && (
                          <>
                            {r.routing_status === 'fallback' && (
                              <Button size="sm" variant="ghost" onClick={() => handleRegenerate(r.id)} title="Regenerate route dari Google Directions" className="text-yellow-400 hover:text-yellow-300 hover:bg-yellow-600/10">
                                <RefreshCw className="w-4 h-4" />
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => { setEditRoute(r); setDialogOpen(true) }} className="text-zinc-400 hover:text-white hover:bg-zinc-900">
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setDeleteId(r.id)} className="text-zinc-400 hover:text-red-400 hover:bg-red-600/10">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </main>

      {isAdmin && <RouteFormDialog open={dialogOpen} onOpenChange={setDialogOpen} initial={editRoute} onSaved={loadRoutes} />}

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent className="bg-[#0c0c0e] border-zinc-800 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Rute?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">Rute akan dihapus permanen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-zinc-900 border-zinc-800 text-white hover:bg-zinc-800">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Sheet open={!!previewRoute} onOpenChange={(o) => !o && setPreviewRoute(null)}>
        <SheetContent side="right" className="w-full sm:max-w-2xl p-0 bg-[#0c0c0e] border-zinc-900 text-white overflow-y-auto">
          <SheetTitle className="sr-only">Preview Route</SheetTitle>
          <SheetDescription className="sr-only">Route preview map</SheetDescription>
          {previewRoute && (
            <div>
              <div className="h-72"><MapView routePoints={previewRoute.points} routeGeometry={previewRoute.route_geometry} fitRouteBounds height="100%" /></div>
              <div className="p-6 space-y-3">
                <h2 className="text-2xl font-bold text-white">{previewRoute.name}</h2>
                <p className="text-sm text-zinc-400">{previewRoute.description || 'Tanpa deskripsi'}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge className="bg-amber-600/20 border-amber-900/40 text-amber-400">{previewRoute.points?.length || 0} titik</Badge>
                  <Badge className="bg-blue-600/20 border-blue-900/40 text-blue-400">{(previewRoute.length_km || 0).toFixed(1)} km</Badge>
                  <Badge className="bg-emerald-600/20 border-emerald-900/40 text-emerald-400">{previewRoute.route_summary?.duration_text || 'Estimasi tersedia'}</Badge>
                  {previewRoute.route_source === 'google_directions' || previewRoute.route_source === 'osrm_directions' ? (
                    <Badge className="bg-blue-600/20 border-blue-900/40 text-blue-400">Google Directions</Badge>
                  ) : (
                    <Badge className="bg-yellow-600/20 border-yellow-900/40 text-yellow-400"><AlertTriangle className="w-3 h-3 mr-1" />Fallback - periksa API</Badge>
                  )}
                </div>
                {previewRoute.routing_warning && (
                  <div className="rounded-lg bg-yellow-950/30 border border-yellow-900/40 p-3 text-xs text-yellow-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold mb-1">Route Warning</p>
                      <p>{previewRoute.routing_warning}</p>
                      {isAdmin && (
                        <Button size="sm" variant="outline" onClick={() => handleRegenerate(previewRoute.id)} className="mt-2 border-yellow-800 text-yellow-400 hover:bg-yellow-600/10 text-xs">
                          <RefreshCw className="w-3 h-3 mr-1" /> Regenerate Route
                        </Button>
                      )}
                    </div>
                  </div>
                )}
                <div className="space-y-1.5 pt-3">
                  {(previewRoute.points || []).map((p, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <span className="w-6 h-6 rounded-full bg-amber-600 text-white text-xs font-bold flex items-center justify-center shrink-0">{i+1}</span>
                      <span className="text-zinc-300">{p.label || `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
