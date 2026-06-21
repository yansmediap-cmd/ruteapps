'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { BELITUNG_CENTER } from '@/lib/constants'
import { toast } from 'sonner'
import { Loader2, MapPin, ChevronUp, ChevronDown, Trash2, Plus } from 'lucide-react'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false })

export default function RouteFormDialog({ open, onOpenChange, initial, onSaved }) {
  const editing = !!initial?.id
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [points, setPoints] = useState([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (initial) {
      setName(initial.name || '')
      setDescription(initial.description || '')
      setPoints(initial.points || [])
    } else {
      setName('')
      setDescription('')
      setPoints([])
    }
  }, [initial, open])

  const movePoint = (idx, delta) => {
    const newIdx = idx + delta
    if (newIdx < 0 || newIdx >= points.length) return
    const next = [...points]
    ;[next[idx], next[newIdx]] = [next[newIdx], next[idx]]
    setPoints(next)
  }

  const deletePoint = (idx) => {
    setPoints(points.filter((_, i) => i !== idx))
  }

  const updateLabel = (idx, label) => {
    setPoints(points.map((p, i) => i === idx ? { ...p, label } : p))
  }

  const updateCoord = (idx, field, value) => {
    const num = parseFloat(value)
    if (!Number.isFinite(num)) return
    setPoints(points.map((p, i) => i === idx ? { ...p, [field]: num } : p))
  }

  const addManual = () => {
    setPoints([...points, { lat: BELITUNG_CENTER.lat, lng: BELITUNG_CENTER.lng, label: '' }])
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) { toast.error('Nama rute wajib diisi'); return }
    if (points.length < 2) { toast.error('Minimal 2 titik untuk membuat rute'); return }
    setSaving(true)
    try {
      const url = editing ? `/api/routes/${initial.id}` : '/api/routes'
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, points }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal simpan')
      toast.success(editing ? 'Rute diperbarui' : 'Rute dibuat')
      onSaved?.(data.route)
      onOpenChange(false)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl bg-[#0c0c0e] border-zinc-800 text-white max-h-[94vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{editing ? 'Edit Rute Touring' : 'Buat Rute Touring Baru'}</DialogTitle>
          <DialogDescription className="text-zinc-400">
            Klik peta untuk menambah titik rute, atau drag titik untuk reposisi. Minimal 2 titik.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nama Rute *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="bg-zinc-900 border-zinc-800" required />
            </div>
            <div className="space-y-2">
              <Label>Deskripsi</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} className="bg-zinc-900 border-zinc-800" />
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-500" />
                Map Picker (klik untuk tambah titik)
              </Label>
              <div className="h-[400px] rounded-lg overflow-hidden border border-zinc-800">
                <MapView
                  multiPoint
                  routePoints={points}
                  onRoutePointsChange={setPoints}
                  fitRouteBounds={points.length >= 2}
                />
              </div>
              <p className="text-xs text-zinc-500">Tip: drag titik untuk geser. Titik hijau = start, merah = end, kuning = transit.</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Daftar Titik ({points.length})</Label>
                <Button type="button" size="sm" variant="outline" onClick={addManual} className="border-zinc-800 hover:bg-zinc-900 text-xs">
                  <Plus className="w-3 h-3 mr-1" /> Tambah manual
                </Button>
              </div>
              <div className="h-[400px] overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950/50 p-2 space-y-2">
                {points.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-sm">
                    <MapPin className="w-8 h-8 mb-2 opacity-30" />
                    Belum ada titik. Klik peta untuk mulai.
                  </div>
                ) : points.map((p, i) => {
                  const isStart = i === 0
                  const isEnd = i === points.length - 1
                  const badgeBg = isStart ? '#10B981' : isEnd ? '#DC2626' : '#F59E0B'
                  return (
                    <div key={i} className="flex items-start gap-2 p-2 rounded-md bg-zinc-900 border border-zinc-800">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mt-1" style={{ background: badgeBg }}>
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <Input value={p.label || ''} placeholder={`Titik ${i + 1} (label opsional)`}
                          onChange={(e) => updateLabel(i, e.target.value)}
                          className="bg-zinc-950 border-zinc-800 h-8 text-xs" />
                        <div className="grid grid-cols-2 gap-1.5">
                          <Input type="number" step="any" value={p.lat}
                            onChange={(e) => updateCoord(i, 'lat', e.target.value)}
                            className="bg-zinc-950 border-zinc-800 h-7 text-[11px] font-mono" />
                          <Input type="number" step="any" value={p.lng}
                            onChange={(e) => updateCoord(i, 'lng', e.target.value)}
                            className="bg-zinc-950 border-zinc-800 h-7 text-[11px] font-mono" />
                        </div>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <button type="button" onClick={() => movePoint(i, -1)} disabled={i === 0}
                          className="w-7 h-7 rounded-md hover:bg-zinc-800 disabled:opacity-30 flex items-center justify-center">
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => movePoint(i, 1)} disabled={i === points.length - 1}
                          className="w-7 h-7 rounded-md hover:bg-zinc-800 disabled:opacity-30 flex items-center justify-center">
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => deletePoint(i)}
                          className="w-7 h-7 rounded-md hover:bg-red-600/20 hover:text-red-400 flex items-center justify-center">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Deskripsi Panjang</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="bg-zinc-900 border-zinc-800 min-h-[60px]" placeholder="Detail rute, highlight tempat..." />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="text-zinc-400 hover:text-white">Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-amber-600 hover:bg-amber-700">
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {editing ? 'Update Rute' : 'Buat Rute'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
