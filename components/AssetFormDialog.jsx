'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { STATUSES, AREAS, BELITUNG_CENTER } from '@/lib/constants'
import { useAssetTypes } from '@/lib/useAssetTypes'
import { toast } from 'sonner'
import { Loader2, Upload, MapPin, X } from 'lucide-react'
import { parseGoogleMapsCoordinates } from '@/lib/googleMapsLink'
import { reverseGoogleGeocode } from '@/lib/googleMapsClient'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false })

export default function AssetFormDialog({ open, onOpenChange, initial, onSaved }) {
  const editing = !!initial?.id
  const { activeTypes } = useAssetTypes()
  const defaultType = activeTypes[0]?.value || 'billboard'
  const [form, setForm] = useState({
    name: '', type: defaultType, latitude: BELITUNG_CENTER.lat, longitude: BELITUNG_CENTER.lng,
    address: '', area: 'Tanjung Pandan', status: 'active', photo_url: '', notes: ''
  })
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [mapsLink, setMapsLink] = useState('')
  const [resolvingMapsLink, setResolvingMapsLink] = useState(false)

  useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name || '',
        type: initial.type || defaultType,
        latitude: initial.latitude ?? BELITUNG_CENTER.lat,
        longitude: initial.longitude ?? BELITUNG_CENTER.lng,
        address: initial.address || '',
        area: initial.area || 'Tanjung Pandan',
        status: initial.status || 'active',
        photo_url: initial.photo_url || '',
        notes: initial.notes || '',
      })
    } else {
      setForm({
        name: '', type: defaultType, latitude: BELITUNG_CENTER.lat, longitude: BELITUNG_CENTER.lng,
        address: '', area: 'Tanjung Pandan', status: 'active', photo_url: '', notes: ''
      })
    }
    setMapsLink('')
  }, [initial, open, defaultType])

  const handleMapClick = async ({ lat, lng }) => {
    const nextLat = parseFloat(lat.toFixed(6))
    const nextLng = parseFloat(lng.toFixed(6))
    setForm(f => ({ ...f, latitude: nextLat, longitude: nextLng }))
    const geo = await reverseGoogleGeocode({ lat: nextLat, lng: nextLng }).catch(() => null)
    if (geo?.address) setForm(f => ({ ...f, address: f.address || geo.address }))
  }

  const applyGoogleMapsCoordinate = ({ latitude, longitude }) => {
    setForm(f => ({ ...f, latitude, longitude }))
  }

  const handleGoogleMapsImport = async () => {
    const link = mapsLink.trim()
    if (!link) {
      toast.error('Google Maps Link wajib diisi')
      return
    }

    const direct = parseGoogleMapsCoordinates(link)
    if (direct) {
      applyGoogleMapsCoordinate(direct)
      toast.success('Koordinat berhasil diambil dari Google Maps')
      return
    }

    setResolvingMapsLink(true)
    try {
      const res = await fetch('/api/google-maps/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ link }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Koordinat tidak ditemukan dari link Google Maps')
      applyGoogleMapsCoordinate(data)
      toast.success('Koordinat berhasil diambil dari Google Maps')
    } catch (err) {
      toast.error(err.message || 'Koordinat tidak ditemukan dari link Google Maps')
    } finally {
      setResolvingMapsLink(false)
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    // Client-side validation
    const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!allowedMime.includes(file.type)) {
      toast.error('Format file tidak didukung. Gunakan JPG/PNG/WEBP/GIF')
      e.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(`Ukuran file maksimal 5MB (file ${(file.size/1024/1024).toFixed(1)}MB)`)
      e.target.value = ''
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setForm(f => ({ ...f, photo_url: data.url }))
      toast.success('Foto berhasil diupload')
    } catch (err) {
      toast.error(err.message || 'Upload gagal')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name?.trim()) { toast.error('Nama asset wajib diisi'); return }
    if (!form.type || !activeTypes.some(t => t.value === form.type)) { toast.error('Jenis asset wajib dipilih dan harus aktif'); return }
    if (!STATUSES.some(s => s.value === form.status)) { toast.error('Status asset tidak valid'); return }
    const lat = parseFloat(form.latitude)
    const lng = parseFloat(form.longitude)
    if (!Number.isFinite(lat)) { toast.error('Latitude wajib diisi'); return }
    if (!Number.isFinite(lng)) { toast.error('Longitude wajib diisi'); return }
    if (lat < -90 || lat > 90) { toast.error('Latitude tidak valid (-90 sampai 90)'); return }
    if (lng < -180 || lng > 180) { toast.error('Longitude tidak valid (-180 sampai 180)'); return }
    setSaving(true)
    try {
      const url = editing ? `/api/assets/${initial.id}` : '/api/assets'
      const method = editing ? 'PUT' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, latitude: lat, longitude: lng })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.detail || data.error || 'Save gagal')
      toast.success(editing ? 'Asset diperbarui' : 'Asset ditambahkan')
      onSaved?.(data.asset)
      onOpenChange(false)
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') console.error('[AssetFormDialog] save failed', err)
      toast.error(err.message || 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-[#0c0c0e] border-zinc-800 text-white max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{editing ? 'Edit Asset' : 'Tambah Asset Baru'}</DialogTitle>
          <DialogDescription className="text-zinc-400">
            {editing ? 'Update informasi asset Honda branding' : 'Klik peta untuk menentukan lokasi koordinat'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Asset Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bg-zinc-900 border-zinc-800" required />
            </div>
            <div className="space-y-2">
              <Label>Asset Type *</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger className="bg-zinc-900 border-zinc-800"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                  {activeTypes.map(t => (
                    <SelectItem key={t.value} value={t.value}>
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: t.color }} />
                        {t.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger className="bg-zinc-900 border-zinc-800"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                  {STATUSES.map(s => (<SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Area</Label>
              <Select value={form.area} onValueChange={(v) => setForm({ ...form, area: v })}>
                <SelectTrigger className="bg-zinc-900 border-zinc-800"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                  {AREAS.map(a => (<SelectItem key={a} value={a}>{a}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Address</Label>
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="bg-zinc-900 border-zinc-800" />
          </div>

          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
            <Label>Google Maps Link</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={mapsLink}
                onChange={(e) => setMapsLink(e.target.value)}
                onPaste={(e) => setTimeout(() => setMapsLink(e.currentTarget.value), 0)}
                placeholder="Paste link Google Maps di sini"
                className="bg-zinc-900 border-zinc-800 text-sm"
              />
              <Button type="button" onClick={handleGoogleMapsImport} disabled={resolvingMapsLink} className="bg-red-600 hover:bg-red-700 shrink-0">
                {resolvingMapsLink ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <MapPin className="w-4 h-4 mr-2" />}
                Ambil dari Google Maps
              </Button>
            </div>
            <p className="text-xs text-zinc-500">Support link maps.google.com, google.com/maps/place, dan maps.app.goo.gl.</p>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-red-500" />
              Lokasi (klik pada peta untuk set koordinat)
            </Label>
            <div className="h-64 rounded-lg overflow-hidden border border-zinc-800">
              <MapView picker focusAsset={{ latitude: form.latitude, longitude: form.longitude }}
                onMapClick={handleMapClick}
                center={{ lat: form.latitude, lng: form.longitude, zoom: 12 }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-zinc-500">Latitude</Label>
                <Input type="number" step="any" min="-90" max="90" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value === '' ? '' : parseFloat(e.target.value) })} className="bg-zinc-900 border-zinc-800 font-mono text-sm" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-zinc-500">Longitude</Label>
                <Input type="number" step="any" min="-180" max="180" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value === '' ? '' : parseFloat(e.target.value) })} className="bg-zinc-900 border-zinc-800 font-mono text-sm" />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Photo</Label>
            <div className="flex items-center gap-3">
              {form.photo_url && (
                <div className="relative">
                  <img src={form.photo_url} alt="Preview foto asset" className="w-20 h-20 object-cover rounded-lg border border-zinc-800" />
                  <button type="button" onClick={() => setForm(f => ({ ...f, photo_url: '' }))} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center" title="Hapus foto">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <label className={`flex-1 ${uploading ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}>
                <input type="file" accept="image/*" onChange={handleFileChange} disabled={uploading} className="hidden" />
                <div className="flex items-center justify-center gap-2 h-11 rounded-lg border border-dashed border-zinc-700 hover:border-red-600 hover:bg-red-600/5 transition text-sm text-zinc-400">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploading ? 'Uploading...' : form.photo_url ? 'Change Photo' : 'Upload Photo'}
                </div>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="bg-zinc-900 border-zinc-800 min-h-[80px]" />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving || uploading || resolvingMapsLink} className="text-zinc-400 hover:text-white">
              Cancel
            </Button>
            <Button type="submit" disabled={saving || uploading || resolvingMapsLink} className="bg-red-600 hover:bg-red-700">
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {editing ? 'Update Asset' : 'Create Asset'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
