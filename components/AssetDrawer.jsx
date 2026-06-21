'use client'

import { useState, useEffect } from 'react'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { getStatusMeta } from '@/lib/constants'
import { useAssetTypes } from '@/lib/useAssetTypes'
import { MapPin, Building, Hash, Calendar, FileText, Image as ImageIcon } from 'lucide-react'
import { format } from 'date-fns'

export default function AssetDrawer({ asset, open, onOpenChange }) {
  const { getTypeMeta } = useAssetTypes()
  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [asset?.id])

  if (!asset) return null
  const typeMeta = getTypeMeta(asset.type)
  const statusMeta = getStatusMeta(asset.status)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md bg-[#0c0c0e] border-zinc-900 text-white p-0 overflow-y-auto">
        {/* Photo header */}
        <div className="relative h-56 bg-gradient-to-br from-zinc-900 to-zinc-950 overflow-hidden">
          {asset.photo_url && !imgError ? (
            <img 
              src={asset.photo_url} 
              alt={asset.name} 
              className="w-full h-full object-cover" 
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-950/80 text-zinc-600 border-b border-zinc-900">
              <ImageIcon className="w-12 h-12 mb-3 opacity-50" />
              <span className="text-[10px] uppercase tracking-widest font-semibold opacity-70">Foto belum tersedia</span>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0c0c0e] to-transparent" />
          <Badge className="absolute top-4 left-4 text-white border-0 shadow-lg" style={{ background: typeMeta.color }}>
            {typeMeta.label}
          </Badge>
          <Badge className="absolute top-4 right-4 text-white border-0 shadow-lg" style={{ background: statusMeta.color }}>
            {statusMeta.label}
          </Badge>
        </div>

        <div className="p-6 space-y-5">
          <SheetHeader className="space-y-1 text-left">
            <SheetTitle className="text-white text-2xl leading-tight">{asset.name}</SheetTitle>
            <SheetDescription className="text-zinc-400">
              {asset.area} • {typeMeta.label}
            </SheetDescription>
          </SheetHeader>

          <div className="grid grid-cols-1 gap-3">
            <InfoRow icon={MapPin} label="Address" value={asset.address || '—'} />
            <InfoRow icon={Building} label="Area" value={asset.area || '—'} />
            <div className="grid grid-cols-2 gap-3">
              <InfoRow icon={Hash} label="Latitude" value={asset.latitude?.toFixed(6)} mono />
              <InfoRow icon={Hash} label="Longitude" value={asset.longitude?.toFixed(6)} mono />
            </div>
            <InfoRow icon={Calendar} label="Last Updated" value={asset.updated_at ? format(new Date(asset.updated_at), 'dd MMM yyyy, HH:mm') : '—'} />
          </div>

          {asset.notes && (
            <div className="rounded-lg bg-zinc-900/60 border border-zinc-800 p-4">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-3.5 h-3.5 text-zinc-500" />
                <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Notes</p>
              </div>
              <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">{asset.notes}</p>
            </div>
          )}

          <div className="pt-2">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${asset.latitude},${asset.longitude}`}
              target="_blank" rel="noopener noreferrer"
              className="block text-center text-xs text-red-400 hover:text-red-300 font-semibold py-2 border border-red-900/40 rounded-lg hover:bg-red-600/10 transition"
            >
              View on Google Maps →
            </a>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function InfoRow({ icon: Icon, label, value, mono }) {
  return (
    <div className="rounded-lg bg-zinc-900/60 border border-zinc-800 p-3">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-3 h-3 text-zinc-500" />
        <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">{label}</p>
      </div>
      <p className={`text-sm text-white ${mono ? 'font-mono tabular-nums' : ''}`}>{value}</p>
    </div>
  )
}
