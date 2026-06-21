'use client'

import { useState } from 'react'
import { useAssetTypes } from '@/lib/useAssetTypes'
import { ChevronDown, ChevronUp, Filter } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'

export default function FilterPanel({ selectedTypes, onChange }) {
  const [open, setOpen] = useState(true)
  const { activeTypes } = useAssetTypes()

  const toggle = (t) => {
    if (selectedTypes.includes(t)) onChange(selectedTypes.filter(x => x !== t))
    else onChange([...selectedTypes, t])
  }
  const all = () => onChange(activeTypes.map(t => t.value))
  const none = () => onChange([])

  return (
    <div className="absolute top-[72px] md:top-4 left-4 z-[900] w-64 rounded-xl bg-[#0c0c0e]/95 backdrop-blur-xl border border-zinc-800 shadow-2xl overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 hover:bg-zinc-900/60 transition">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-red-500" />
          <span className="text-sm font-semibold text-white">Layer Filters</span>
          <span className="text-xs text-zinc-500 ml-1">({selectedTypes.length}/{activeTypes.length})</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-zinc-400" /> : <ChevronDown className="w-4 h-4 text-zinc-400" />}
      </button>
      {open && (
        <div className="border-t border-zinc-800">
          <div className="flex gap-2 px-4 py-2 border-b border-zinc-800 bg-black/30">
            <button onClick={all} className="text-[11px] text-red-400 hover:text-red-300 font-semibold">Select All</button>
            <span className="text-zinc-700">•</span>
            <button onClick={none} className="text-[11px] text-zinc-400 hover:text-white font-semibold">Clear</button>
          </div>
          <div className="max-h-80 overflow-y-auto p-2">
            {activeTypes.map(t => {
              const checked = selectedTypes.includes(t.value)
              return (
                <label key={t.value} className="flex items-center gap-2.5 px-2 py-2 rounded-md hover:bg-zinc-900 cursor-pointer transition">
                  <Checkbox checked={checked} onCheckedChange={() => toggle(t.value)} className="border-zinc-700 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600" />
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t.color }} />
                  <span className="text-xs text-zinc-200">{t.label}</span>
                </label>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
