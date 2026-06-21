'use client'

import { useState, useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { BELITUNG_CENTER } from '@/lib/constants'
import { toast } from 'sonner'
import { Loader2, MapPin, ChevronUp, ChevronDown, Trash2, Plus, Search } from 'lucide-react'
import { parseGoogleMapsCoordinates } from '@/lib/googleMapsLink'
import { getGooglePlaceDetails, reverseGoogleGeocode, searchGooglePlaces } from '@/lib/googleMapsClient'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false })

function primaryName(place) {
  return place?.structured_formatting?.main_text || place?.description?.split(',')?.[0]?.trim() || place?.label || 'Lokasi'
}

function shortAddress(place) {
  return place?.structured_formatting?.secondary_text || place?.description || place?.address || 'Alamat tidak tersedia'
}

export default function RouteFormDialog({ open, onOpenChange, initial, onSaved }) {
  const editing = !!initial?.id
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [points, setPoints] = useState([])
  const [saving, setSaving] = useState(false)
  const [activeSearchIdx, setActiveSearchIdx] = useState(null)
  const [autocomplete, setAutocomplete] = useState({})
  const [routeFocusPoint, setRouteFocusPoint] = useState(null)
  const [resolvingMapsIdx, setResolvingMapsIdx] = useState(null)
  const selectedLabelRef = useRef({})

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
    setAutocomplete({})
    setActiveSearchIdx(null)
    setRouteFocusPoint(null)
    setResolvingMapsIdx(null)
    selectedLabelRef.current = {}
  }, [initial, open])

  useEffect(() => {
    if (!open || activeSearchIdx === null) return
    const point = points[activeSearchIdx]
    const query = (point?.label || '').trim()

    if (query.length < 3) {
      setAutocomplete(prev => ({ ...prev, [activeSearchIdx]: { open: false, loading: false, results: [], error: null, empty: false } }))
      return
    }

    if (selectedLabelRef.current[activeSearchIdx] === query) return

    let cancelled = false
    const timer = setTimeout(async () => {
      setAutocomplete(prev => ({ ...prev, [activeSearchIdx]: { open: true, loading: true, results: [], error: null, empty: false } }))
      try {
        const results = await searchGooglePlaces(query)
        if (cancelled) return
        setAutocomplete(prev => ({
          ...prev,
          [activeSearchIdx]: {
            open: true,
            loading: false,
            results,
            error: null,
            empty: results.length === 0,
          },
        }))
      } catch (err) {
        if (cancelled) return
        setAutocomplete(prev => ({ ...prev, [activeSearchIdx]: { open: true, loading: false, results: [], error: err.message || 'Gagal mencari lokasi', empty: false } }))
      }
    }, 350)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, activeSearchIdx, points])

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
    delete selectedLabelRef.current[idx]
    setActiveSearchIdx(idx)
    setPoints(points.map((p, i) => i === idx ? { ...p, label } : p))
  }

  const updateCoord = (idx, field, value) => {
    const num = parseFloat(value)
    if (!Number.isFinite(num)) return
    setPoints(points.map((p, i) => i === idx ? { ...p, [field]: num } : p))
  }

  const updateGoogleMapsLink = (idx, google_maps_link) => {
    setPoints(points.map((p, i) => i === idx ? { ...p, google_maps_link } : p))
  }

  const applyGoogleMapsCoordinate = (idx, { latitude, longitude }) => {
    const lat = latitude
    const lng = longitude
    setPoints(points.map((p, i) => i === idx ? { ...p, lat, lng } : p))
    setRouteFocusPoint({ lat, lng, zoom: 15, key: Date.now() })
  }

  const handleGoogleMapsImport = async (idx) => {
    const link = (points[idx]?.google_maps_link || '').trim()
    if (!link) {
      toast.error('Google Maps Link wajib diisi')
      return
    }

    const direct = parseGoogleMapsCoordinates(link)
    if (direct) {
      applyGoogleMapsCoordinate(idx, direct)
      toast.success('Koordinat berhasil diambil dari Google Maps')
      return
    }

    setResolvingMapsIdx(idx)
    try {
      const res = await fetch('/api/google-maps/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ link }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Koordinat tidak ditemukan dari link Google Maps')
      applyGoogleMapsCoordinate(idx, data)
      toast.success('Koordinat berhasil diambil dari Google Maps')
    } catch (err) {
      toast.error(err.message || 'Koordinat tidak ditemukan dari link Google Maps')
    } finally {
      setResolvingMapsIdx(null)
    }
  }

  const selectSuggestion = async (idx, place) => {
    try {
      const detail = await getGooglePlaceDetails(place.place_id)
      const lat = Number(detail.lat)
      const lng = Number(detail.lng)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
      const label = detail.label || primaryName(place)
      selectedLabelRef.current[idx] = label
      setPoints(points.map((p, i) => i === idx ? { ...p, label, lat, lng } : p))
      setAutocomplete(prev => ({ ...prev, [idx]: { ...(prev[idx] || {}), open: false, loading: false, results: [] } }))
      setRouteFocusPoint({ lat, lng, zoom: 15, key: Date.now() })
    } catch (err) {
      toast.error(err.message || 'Gagal mengambil detail lokasi')
    }
  }

  const addManual = () => {
    setPoints([...points, { lat: BELITUNG_CENTER.lat, lng: BELITUNG_CENTER.lng, label: '', google_maps_link: '' }])
  }

  const handleRoutePointsChange = async (nextPoints) => {
    setPoints(nextPoints)
    if (!Array.isArray(nextPoints) || nextPoints.length <= points.length) return
    const idx = nextPoints.length - 1
    const point = nextPoints[idx]
    if (point?.label) return
    const geo = await reverseGoogleGeocode(point).catch(() => null)
    if (!geo?.label) return
    setPoints(current => current.map((p, i) => i === idx && !p.label ? { ...p, label: geo.label } : p))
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
                  routeFocusPoint={routeFocusPoint}
                  onRoutePointsChange={handleRoutePointsChange}
                  fitRouteBounds={points.length >= 2 && !routeFocusPoint}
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
                  const state = autocomplete[i] || {}
                  return (
                    <div key={i} className="flex items-start gap-2 p-2 rounded-md bg-zinc-900 border border-zinc-800">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mt-1" style={{ background: badgeBg }}>
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="relative">
                          <Input value={p.label || ''} placeholder={`Titik ${i + 1} (ketik nama lokasi)`}
                            onFocus={() => setActiveSearchIdx(i)}
                            onChange={(e) => updateLabel(i, e.target.value)}
                            className="bg-zinc-950 border-zinc-800 h-8 text-xs pr-8" />
                          {state.loading && <Loader2 className="absolute right-2 top-2 w-4 h-4 animate-spin text-amber-500" />}
                          {!state.loading && <Search className="absolute right-2 top-2 w-4 h-4 text-zinc-600" />}
                          {state.open && activeSearchIdx === i && (
                            <div className="absolute z-[1200] mt-1 w-full overflow-hidden rounded-lg border border-zinc-800 bg-[#09090b] shadow-2xl">
                              {state.error ? (
                                <div className="px-3 py-2 text-xs text-red-400">Gagal mencari lokasi</div>
                              ) : state.empty ? (
                                <div className="px-3 py-2 text-xs text-zinc-500">Lokasi tidak ditemukan</div>
                              ) : state.loading ? (
                                <div className="px-3 py-2 text-xs text-zinc-500">Mencari lokasi...</div>
                              ) : (
                                state.results?.map((place) => {
                                  return (
                                    <button
                                      key={place.place_id}
                                      type="button"
                                      onMouseDown={(e) => e.preventDefault()}
                                      onClick={() => selectSuggestion(i, place)}
                                      className="w-full px-3 py-2 text-left hover:bg-zinc-800 border-b border-zinc-900 last:border-0"
                                    >
                                      <p className="text-xs font-semibold text-white truncate">{primaryName(place)}</p>
                                      <p className="text-[11px] text-zinc-400 truncate">{shortAddress(place)}</p>
                                      <p className="text-[10px] font-mono text-amber-400">Google Places</p>
                                    </button>
                                  )
                                })
                              )}
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <Input type="number" step="any" value={p.lat}
                            onChange={(e) => updateCoord(i, 'lat', e.target.value)}
                            className="bg-zinc-950 border-zinc-800 h-7 text-[11px] font-mono" />
                          <Input type="number" step="any" value={p.lng}
                            onChange={(e) => updateCoord(i, 'lng', e.target.value)}
                            className="bg-zinc-950 border-zinc-800 h-7 text-[11px] font-mono" />
                        </div>
                        <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-2 space-y-1.5">
                          <Label className="text-[10px] text-zinc-500">Google Maps Link</Label>
                          <Input
                            value={p.google_maps_link || ''}
                            onChange={(e) => updateGoogleMapsLink(i, e.target.value)}
                            onPaste={(e) => setTimeout(() => updateGoogleMapsLink(i, e.currentTarget.value), 0)}
                            placeholder="Paste link Google Maps"
                            className="bg-zinc-950 border-zinc-800 h-7 text-[11px]"
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleGoogleMapsImport(i)}
                            disabled={resolvingMapsIdx === i}
                            className="w-full h-7 bg-amber-600 hover:bg-amber-700 text-[11px]"
                          >
                            {resolvingMapsIdx === i ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <MapPin className="w-3 h-3 mr-1" />}
                            Ambil dari Google Maps
                          </Button>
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
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={resolvingMapsIdx !== null} className="text-zinc-400 hover:text-white">Cancel</Button>
            <Button type="submit" disabled={saving || resolvingMapsIdx !== null} className="bg-amber-600 hover:bg-amber-700">
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              {editing ? 'Update Rute' : 'Buat Rute'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
