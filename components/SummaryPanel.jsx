'use client'

import { STATUSES } from '@/lib/constants'
import { useAssetTypes } from '@/lib/useAssetTypes'
import { TrendingUp, AlertTriangle, Activity, Layers } from 'lucide-react'

function PanelInner({ stats }) {
  const { types, activeTypes, getTypeMeta } = useAssetTypes()
  const headlineStats = [
    { label: 'Total Assets', value: stats.total, icon: Layers, color: 'text-white', bg: 'from-red-600/20 to-red-900/5', border: 'border-red-900/40' },
    { label: 'Active', value: stats.byStatus?.active || 0, icon: Activity, color: 'text-emerald-400', bg: 'from-emerald-600/15 to-emerald-900/5', border: 'border-emerald-900/40' },
    { label: 'Damaged', value: stats.byStatus?.damaged || 0, icon: AlertTriangle, color: 'text-red-400', bg: 'from-red-600/15 to-red-900/5', border: 'border-red-900/40' },
    { label: 'Expired', value: stats.byStatus?.expired || 0, icon: TrendingUp, color: 'text-zinc-400', bg: 'from-zinc-600/15 to-zinc-900/5', border: 'border-zinc-700/60' },
  ]
  const primaryTypes = activeTypes.slice(0, 5).map(t => t.value)

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-5 border-b border-zinc-900 sticky top-0 bg-[#0c0c0e]/95 backdrop-blur z-10">
        <p className="text-[10px] text-red-500 uppercase tracking-widest font-bold mb-1">Executive Summary</p>
        <h2 className="text-lg font-bold text-white">Belitung Coverage</h2>
        <p className="text-xs text-zinc-500 mt-0.5">Real-time branding metrics</p>
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-2 gap-3">
          {headlineStats.map(s => {
            const Icon = s.icon
            return (
              <div key={s.label} className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${s.bg} border ${s.border} p-3.5`}>
                <Icon className={`w-4 h-4 ${s.color} mb-2 opacity-80`} />
                <p className={`text-2xl font-black ${s.color} leading-none`}>{s.value}</p>
                <p className="text-[10px] text-zinc-500 mt-1.5 uppercase tracking-wider font-semibold">{s.label}</p>
              </div>
            )
          })}
        </div>

        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-3">Primary Branding</p>
          <div className="space-y-2">
            {primaryTypes.map(t => {
              const meta = getTypeMeta(t)
              const count = stats.byType?.[t] || 0
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0
              return (
                <div key={t} className="bg-zinc-900/60 rounded-lg border border-zinc-800/80 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: meta.color }} />
                      <span className="text-xs font-semibold text-white">{meta.label}</span>
                    </div>
                    <span className="text-xs font-bold text-white tabular-nums">{count}</span>
                  </div>
                  <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: meta.color }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-3">All Asset Types</p>
          <div className="grid grid-cols-2 gap-2">
            {types.map(t => (
              <div key={t.value} className="flex items-center justify-between p-2 rounded-md bg-zinc-900/50 border border-zinc-800/60">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: t.color }} />
                  <span className="text-[11px] text-zinc-300 truncate">{t.label}</span>
                </div>
                <span className="text-xs font-bold text-white tabular-nums">{stats.byType?.[t.value] || 0}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-3">Status Distribution</p>
          <div className="space-y-2">
            {STATUSES.map(s => (
              <div key={s.value} className="flex items-center justify-between p-2 rounded-md bg-zinc-900/50 border border-zinc-800/60">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                  <span className="text-xs text-zinc-300">{s.label}</span>
                </div>
                <span className="text-xs font-bold text-white tabular-nums">{stats.byStatus?.[s.value] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SummaryPanel({ stats }) {
  if (!stats) return (
    <aside className="hidden xl:block w-80 shrink-0 h-screen border-l border-zinc-900 bg-[#0c0c0e] p-5">
      <div className="animate-pulse space-y-3">
        <div className="h-20 bg-zinc-900 rounded-lg" />
        <div className="h-20 bg-zinc-900 rounded-lg" />
        <div className="h-40 bg-zinc-900 rounded-lg" />
      </div>
    </aside>
  )
  return (
    <aside className="hidden xl:block w-80 shrink-0 h-screen border-l border-zinc-900 bg-[#0c0c0e]">
      <PanelInner stats={stats} />
    </aside>
  )
}

export { PanelInner }
