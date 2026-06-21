'use client'

import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Route, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function RouteSelector({ routes = [], selectedId, onChange }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl">
      <Route className="w-4 h-4 text-amber-500" />
      <Select value={selectedId || 'none'} onValueChange={(v) => onChange(v === 'none' ? null : v)}>
        <SelectTrigger className="w-56 bg-transparent border-0 h-8 px-2 text-white focus:ring-0">
          <SelectValue placeholder="Pilih rute touring..." />
        </SelectTrigger>
        <SelectContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <SelectItem value="none">
            <span className="text-zinc-400">Tanpa rute</span>
          </SelectItem>
          {routes.map(r => (
            <SelectItem key={r.id} value={r.id}>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="font-medium">{r.name}</span>
                <span className="text-[10px] text-zinc-500">• {r.points?.length || 0} titik</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedId && (
        <Button size="sm" variant="ghost" onClick={() => onChange(null)} className="h-8 w-8 p-0 text-zinc-400 hover:text-white">
          <X className="w-4 h-4" />
        </Button>
      )}
    </div>
  )
}
