'use client'

import { ASSET_TYPES, getTypeMeta } from '@/lib/constants'
import { Route, MapPin, Target } from 'lucide-react'

function CoverageInner({ route, coverage }) {
  if (!coverage) {
    return (
      <div className="h-full overflow-y-auto p-5 space-y-3">
        <div className="animate-pulse space-y-3">
          <div className="h-20 bg-zinc-900 rounded-lg" />
          <div className="h-40 bg-zinc-900 rounded-lg" />
        </div>
      </div>
    )
  }

  const headlineTypes = ['billboard', 'neonbox', 'umbul_umbul', 'dealer', 'ahass', 'restaurant', 'tourism', 'hotel', 'spbu']

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-5 border-b border-zinc-900 sticky top-0 bg-[#0c0c0e]/95 backdrop-blur z-10">
        <div className="flex items-center gap-2 mb-1">
          <Route className="w-4 h-4 text-amber-500" />
          <p className="text-[10px] text-amber-500 uppercase tracking-widest font-bold">Route Coverage</p>
        </div>
        <h2 className="text-base font-bold text-white leading-tight">{route?.name}</h2>
        {route?.description && <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{route.description}</p>}
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-gradient-to-br from-amber-600/20 to-amber-900/5 border border-amber-900/40 p-3">
            <MapPin className="w-4 h-4 text-amber-400 mb-2 opacity-80" />
            <p className="text-2xl font-black text-amber-400 leading-none">{route?.points?.length || 0}</p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">Waypoints</p>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-blue-600/20 to-blue-900/5 border border-blue-900/40 p-3">
            <Route className="w-4 h-4 text-blue-400 mb-2 opacity-80" />
            <p className="text-2xl font-black text-blue-400 leading-none">{(route?.length_km || 0).toFixed(1)}</p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">Km Total</p>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-emerald-600/20 to-emerald-900/5 border border-emerald-900/40 p-3">
            <Target className="w-4 h-4 text-emerald-400 mb-2 opacity-80" />
            <p className="text-2xl font-black text-emerald-400 leading-none">{coverage.total}</p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">Asset Cover</p>
          </div>
        </div>

        <div className="rounded-lg bg-amber-600/10 border border-amber-900/40 p-3">
          <p className="text-[11px] text-amber-300 font-semibold">Radius pencarian: {coverage.radius_km} km dari garis rute</p>
        </div>

        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-3">Branding yang Dilewati</p>
          <div className="space-y-2">
            {headlineTypes.map(t => {
              const meta = getTypeMeta(t)
              const count = coverage.byType?.[t] || 0
              return (
                <div key={t} className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold" style={{ background: `${meta.color}25`, color: meta.color }}>{meta.icon}</span>
                    <span className="text-sm font-medium text-white">{meta.label}</span>
                  </div>
                  <span className="text-base font-black text-white tabular-nums">{count}</span>
                </div>
              )
            })}
          </div>
        </div>

        <div>
          <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-3">Daftar Titik</p>
          <div className="space-y-1.5">
            {(route?.points || []).map((p, i) => {
              const isStart = i === 0
              const isEnd = i === (route.points.length - 1)
              const bg = isStart ? '#10B981' : isEnd ? '#DC2626' : '#F59E0B'
              return (
                <div key={i} className="flex items-center gap-2.5 p-2 rounded-md bg-zinc-900/40 border border-zinc-800/60">
                  <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0" style={{ background: bg }}>{i + 1}</span>
                  <span className="text-xs text-zinc-200 flex-1 truncate">{p.label || `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function RouteCoverageSummary({ route, coverage }) {
  return (
    <aside className="hidden xl:block w-80 shrink-0 h-screen border-l border-zinc-900 bg-[#0c0c0e]">
      <CoverageInner route={route} coverage={coverage} />
    </aside>
  )
}

export { CoverageInner }
