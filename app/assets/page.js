'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import SidebarNav, { NavInner } from '@/components/SidebarNav'
import AssetFormDialog from '@/components/AssetFormDialog'
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { STATUSES, getStatusMeta } from '@/lib/constants'
import { useAssetTypes } from '@/lib/useAssetTypes'
import AssetTypeManager from '@/components/AssetTypeManager'
import { toast } from 'sonner'
import { Plus, Search, Edit, Trash2, Download, Upload, Loader2, Database, Menu, RotateCcw, Tags } from 'lucide-react'

export default function AssetsPage() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [assets, setAssets] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editAsset, setEditAsset] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [typeManagerOpen, setTypeManagerOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [importing, setImporting] = useState(false)
  const fileInputRef = useRef(null)
  const { types, getTypeMeta, reload: reloadAssetTypes } = useAssetTypes()
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => {
      if (!d.user) { router.replace('/login'); return }
      setUser(d.user)
      loadAssets()
    })
  }, [router])

  const loadAssets = async () => {
    try {
      const res = await fetch('/api/assets')
      if (!res.ok) throw new Error(`Assets API ${res.status}`)
      const d = await res.json()
      setAssets(Array.isArray(d.assets) ? d.assets : [])
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[AssetsPage] assets load failed', err)
      setAssets([])
      toast.error('Gagal memuat data asset')
    } finally {
      setLoading(false)
    }
  }

  const filtered = useMemo(() => {
    let r = Array.isArray(assets) ? assets.filter(Boolean) : []
    if (search) {
      const q = search.toLowerCase()
      r = r.filter(a => a?.name?.toLowerCase().includes(q) || a?.address?.toLowerCase().includes(q) || a?.area?.toLowerCase().includes(q))
    }
    if (filterType !== 'all') r = r.filter(a => a?.type === filterType)
    if (filterStatus !== 'all') r = r.filter(a => a?.status === filterStatus)
    return r
  }, [assets, search, filterType, filterStatus])

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      setDeleting(true)
      const res = await fetch(`/api/assets/${deleteId}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Gagal hapus')
      toast.success('Asset dihapus')
      setDeleteId(null)
      loadAssets()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeleting(false)
    }
  }

  const handleExport = () => {
    window.open('/api/assets/export', '_blank')
  }

  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      setImporting(true)
      const csv = await file.text()
      const res = await fetch('/api/assets/import', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      toast.success(`${data.inserted} assets imported`)
      loadAssets()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setImporting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const resetFilters = () => {
    setSearch('')
    setFilterType('all')
    setFilterStatus('all')
    toast.success('Filter direset')
  }

  if (!user) {
    return <div className="min-h-screen flex items-center justify-center bg-[#0a0a0b]"><Loader2 className="w-8 h-8 text-red-500 animate-spin" /></div>
  }

  return (
    <div className="flex h-screen bg-[#0a0a0b]">
      <SidebarNav user={user} />

      {/* Mobile sidebar drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-64 p-0 bg-[#0c0c0e] border-zinc-900 text-white">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main menu</SheetDescription>
          <NavInner user={user} onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <main className="flex-1 overflow-y-auto min-w-0">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0a0a0b]/95 backdrop-blur-xl border-b border-zinc-900 px-4 md:px-8 py-5">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button onClick={() => setMobileNavOpen(true)} aria-label="Open menu" className="md:hidden shrink-0 w-10 h-10 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <Menu className="w-5 h-5 text-white" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Database className="w-5 h-5 text-red-500 shrink-0" />
                  <h1 className="text-xl md:text-2xl font-bold text-white truncate">Asset Management</h1>
                </div>
                <p className="text-xs md:text-sm text-zinc-500 hidden sm:block">Kelola seluruh asset branding Honda di Pulau Belitung</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input type="file" ref={fileInputRef} accept=".csv" onChange={handleImport} className="hidden" />
              {isAdmin && (
                <>
                  <Button variant="outline" onClick={() => setTypeManagerOpen(true)} className="border-zinc-800 text-zinc-300 hover:bg-zinc-900">
                    <Tags className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Asset Type</span>
                  </Button>
                  <Button variant="outline" disabled={importing} onClick={() => fileInputRef.current?.click()} className="border-zinc-800 text-zinc-300 hover:bg-zinc-900">
                    {importing ? <Loader2 className="w-4 h-4 sm:mr-2 animate-spin" /> : <Upload className="w-4 h-4 sm:mr-2" />} <span className="hidden sm:inline">Import CSV</span>
                  </Button>
                </>
              )}
              <Button variant="outline" onClick={handleExport} className="border-zinc-800 text-zinc-300 hover:bg-zinc-900">
                <Download className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Export CSV</span>
              </Button>
              {isAdmin && (
                <Button onClick={() => { setEditAsset(null); setDialogOpen(true) }} className="bg-red-600 hover:bg-red-700">
                  <Plus className="w-4 h-4 sm:mr-2" /> <span className="hidden sm:inline">Add Asset</span>
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <Input placeholder="Search assets..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-zinc-950 border-zinc-800" />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-36 md:w-44 bg-zinc-950 border-zinc-800"><SelectValue placeholder="All Types" /></SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                <SelectItem value="all">All Types</SelectItem>
                {types.map(t => (<SelectItem key={t.value} value={t.value}>{t.label}{t.is_active === false ? ' (Inactive)' : ''}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-32 md:w-40 bg-zinc-950 border-zinc-800"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                <SelectItem value="all">All Status</SelectItem>
                {STATUSES.map(s => (<SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={resetFilters} className="border-zinc-800 text-zinc-300 hover:bg-zinc-900">
              <RotateCcw className="w-4 h-4 md:mr-2" /> <span className="hidden md:inline">Reset Filter</span>
            </Button>
            <div className="text-sm text-zinc-500 ml-auto whitespace-nowrap">
              <span className="text-white font-bold">{filtered.length}</span> / {(Array.isArray(assets) ? assets : []).length}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="p-4 md:p-8">
          <div className="rounded-xl border border-zinc-900 bg-[#0c0c0e] overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-900 hover:bg-transparent">
                  <TableHead className="text-zinc-500 uppercase text-[10px] tracking-widest font-bold">Asset</TableHead>
                  <TableHead className="text-zinc-500 uppercase text-[10px] tracking-widest font-bold">Type</TableHead>
                  <TableHead className="text-zinc-500 uppercase text-[10px] tracking-widest font-bold">Status</TableHead>
                  <TableHead className="text-zinc-500 uppercase text-[10px] tracking-widest font-bold">Area</TableHead>
                  <TableHead className="text-zinc-500 uppercase text-[10px] tracking-widest font-bold">Coordinates</TableHead>
                  <TableHead className="text-zinc-500 uppercase text-[10px] tracking-widest font-bold text-right">{isAdmin ? 'Actions' : 'View Only'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-12"><Loader2 className="w-6 h-6 text-red-500 animate-spin inline" /></TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-12 text-zinc-500">No assets found</TableCell></TableRow>
                ) : filtered.map(a => {
                  const tm = getTypeMeta(a.type)
                  const sm = getStatusMeta(a.status)
                  return (
                    <TableRow key={a.id} className="border-zinc-900 hover:bg-zinc-900/40">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {a.photo_url ? (
                            <img src={a.photo_url} alt="" className="w-10 h-10 rounded-md object-cover border border-zinc-800" />
                          ) : (
                            <div className="w-10 h-10 rounded-md flex items-center justify-center text-sm font-bold" style={{ background: `${tm.color}25`, color: tm.color }}>{tm.icon}</div>
                          )}
                          <div>
                            <p className="text-sm font-semibold text-white">{a.name || 'Untitled asset'}</p>
                            <p className="text-xs text-zinc-500 truncate max-w-[260px]">{a.address || '-'}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className="text-white border-0" style={{ background: tm.color }}>{tm.label}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className="text-white border-0" style={{ background: sm.color }}>{sm.label}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-zinc-300">{a.area || '-'}</TableCell>
                      <TableCell className="text-xs font-mono text-zinc-400">{Number.isFinite(Number(a.latitude)) ? Number(a.latitude).toFixed(4) : '-'}, {Number.isFinite(Number(a.longitude)) ? Number(a.longitude).toFixed(4) : '-'}</TableCell>
                      <TableCell className="text-right">
                        {isAdmin ? (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => { setEditAsset(a); setDialogOpen(true) }} className="text-zinc-400 hover:text-white hover:bg-zinc-800">
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setDeleteId(a.id)} className="text-zinc-400 hover:text-red-400 hover:bg-red-600/10">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-zinc-500">Read only</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      </main>

      {isAdmin && <AssetFormDialog open={dialogOpen} onOpenChange={setDialogOpen} initial={editAsset} onSaved={loadAssets} />}
      {isAdmin && <AssetTypeManager open={typeManagerOpen} onOpenChange={(open) => { setTypeManagerOpen(open); if (!open) { reloadAssetTypes(); loadAssets() } }} />}

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent className="bg-[#0c0c0e] border-zinc-800 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Asset?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              Tindakan ini tidak dapat dibatalkan. Asset akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="bg-zinc-900 border-zinc-800 text-white hover:bg-zinc-800">Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              {deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
