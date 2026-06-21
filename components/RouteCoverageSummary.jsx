'use client'

import { useAssetTypes } from '@/lib/useAssetTypes'
import { Route, MapPin, Target, Clock, Navigation } from 'lucide-react'

function CoverageInner({ route, coverage }) {
  const { activeTypes, getTypeMeta } = useAssetTypes()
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

  const headlineTypes = activeTypes.map(t => t.value)
  const routeSummary = coverage?.route_summary || route?.route_summary || {}
  const instructions = coverage?.route_instructions || route?.route_instructions || []
  const distanceKm = routeSummary.distance_km ?? route?.length_km ?? 0
  const durationText = routeSummary.duration_text || `${routeSummary.duration_minutes || 0} menit`
  const pointCount = routeSummary.points_count || route?.points?.length || 0
  const routingStatus = coverage?.routing_status || route?.routing_status
  const routingProvider = coverage?.routing_provider || route?.routing_provider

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
            <p className="text-2xl font-black text-amber-400 leading-none">{pointCount}</p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">Titik Route</p>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-blue-600/20 to-blue-900/5 border border-blue-900/40 p-3">
            <Route className="w-4 h-4 text-blue-400 mb-2 opacity-80" />
            <p className="text-2xl font-black text-blue-400 leading-none">{Number(distanceKm || 0).toFixed(1)}</p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">Km Total</p>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-emerald-600/20 to-emerald-900/5 border border-emerald-900/40 p-3 flex flex-col justify-center">
            <Clock className="w-4 h-4 text-emerald-400 mb-2 opacity-80" />
            <p className="text-lg font-black text-emerald-400 leading-none whitespace-normal break-words">{durationText}</p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">Estimasi</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3">
            <Target className="w-4 h-4 text-red-400 mb-2 opacity-80" />
            <p className="text-2xl font-black text-white leading-none">{coverage.total}</p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">Asset 500m</p>
          </div>
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3">
            <Navigation className="w-4 h-4 text-amber-400 mb-2 opacity-80" />
            <p className="text-xs font-bold text-white leading-tight truncate">
              {(coverage?.route_source || route?.route_source) === 'google_directions' ? 'Google Directions' : 
               (coverage?.route_source || route?.route_source) === 'osrm_directions' ? 'Directions API' : 'Fallback - Directions Error'}
            </p>
            <p className="text-[9px] text-zinc-500 mt-1 uppercase tracking-wider font-semibold">{routingStatus || 'ready'}</p>
          </div>
        </div>

        <div className="rounded-lg bg-amber-600/10 border border-amber-900/40 p-3">
          <p className="text-[11px] text-amber-300 font-semibold">Radius pencarian: {coverage.radius_km} km / 500 m dari geometri jalan rute</p>
          {(coverage.routing_warning || route?.routing_warning) && (
            <details className="mt-2 group">
              <summary className="text-[10px] text-amber-400 font-semibold cursor-pointer select-none flex items-center gap-1 hover:text-amber-300">
                Directions API error
                <span className="text-[9px] text-amber-500/60 group-open:hidden">(Detail)</span>
              </summary>
              <p className="text-[9px] text-amber-200/70 mt-1 pl-2 border-l border-amber-500/30 leading-relaxed">{coverage.routing_warning || route.routing_warning}</p>
            </details>
          )}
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

        {instructions.length > 0 && (
          <div>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-3">Turn By Turn Summary</p>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {instructions.slice(0, 12).map((instruction, i) => (
                <div key={`${instruction}-${i}`} className="flex gap-2.5 p-2 rounded-md bg-zinc-900/50 border border-zinc-800/70">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black bg-amber-500 text-black shrink-0">{i + 1}</span>
                  <span className="text-xs text-zinc-200 leading-relaxed">{instruction}</span>
                </div>
              ))}
            </div>
          </div>
        )}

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
