import React, { useState } from 'react';
import { Flame, Clock } from 'lucide-react';
import { LeafletMap } from '../components/map/LeafletMap';
import { MOCK_ROUTES } from '../data/mockRoutes';
import { MOCK_GUARDIANS } from '../data/mockGuardians';
import { useSafety } from '../context/SafetyContext';
import { ReportHazardFAB } from '../components/map/ReportHazardFAB';

export const HeatmapPage: React.FC = () => {
  const [selectedHour, setSelectedHour] = useState<number>(22); // 10:00 PM default
  const [activeFilter, setActiveFilter] = useState<'all' | 'crime' | 'lighting' | 'cctv'>('all');
  
  const { activeRoute, userLocation, globalRoutes, globalIncidents, globalSafePlaces } = useSafety();

  const hourLabels = [
    { hour: 6, label: '06:00 AM (Dawn)' },
    { hour: 12, label: '12:00 PM (Noon)' },
    { hour: 18, label: '06:00 PM (Dusk)' },
    { hour: 21, label: '09:00 PM (Night)' },
    { hour: 22, label: '10:00 PM (Late Night)' },
    { hour: 2, label: '02:00 AM (High Risk)' }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative">
      
      {/* Background Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-emerald-500/10 blur-[100px] pointer-events-none -z-10 rounded-full"></div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-500/10 text-rose-400 text-[10px] font-outfit font-extrabold uppercase tracking-widest border border-rose-500/20 mb-3 shadow-[0_0_15px_rgba(244,63,94,0.15)]">
            <Flame className="w-3.5 h-3.5 animate-pulse" />
            <span>Citywide Risk Telemetry</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-outfit font-extrabold text-white tracking-tight">
            Safety <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">Heatmap Engine</span>
          </h1>
          <p className="text-slate-400 text-sm mt-2 font-mono max-w-xl">
            Visualizing neural crime risk, streetlighting coverage, and verified community hazard spots in real-time.
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 glass-panel p-1.5 rounded-2xl border border-white/10 text-[10px] font-outfit font-bold uppercase tracking-wider">
          {[
            { id: 'all', label: 'All Hazards' },
            { id: 'crime', label: '⚠️ Crime Heat' },
            { id: 'lighting', label: '💡 Low Light' },
            { id: 'cctv', label: '📹 CCTV Blindspots' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id as typeof activeFilter)}
              className={`px-4 py-2 rounded-xl transition-all ${
                activeFilter === tab.id
                  ? 'glass-button bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.2)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Time-of-Day Slider Card */}
      <div className="p-6 rounded-3xl glass-panel border border-white/10 shadow-2xl space-y-6 relative overflow-hidden">
        <div className="absolute -inset-1 bg-gradient-to-r from-emerald-500/5 via-cyan-500/5 to-purple-500/5 blur-xl -z-10"></div>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-outfit font-extrabold uppercase tracking-widest text-emerald-400">
            <Clock className="w-4 h-4 animate-pulse" />
            <span>Time-of-Day Simulator</span>
          </div>
          <span className="text-sm font-bold font-mono text-cyan-400 glass-input px-4 py-1.5 rounded-xl border border-white/10 shadow-inner">
            {selectedHour.toString().padStart(2, '0')}:00 HRS
          </span>
        </div>

        <input
          type="range"
          min="0"
          max="23"
          value={selectedHour}
          onChange={(e) => setSelectedHour(parseInt(e.target.value))}
          className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
        />

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-[10px] text-slate-400 font-mono text-center">
          {hourLabels.map((h) => (
            <button
              key={h.hour}
              onClick={() => setSelectedHour(h.hour)}
              className={`p-2 rounded-xl border transition-all ${
                selectedHour === h.hour
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 font-bold shadow-[0_0_15px_rgba(16,185,129,0.15)] scale-105'
                  : 'border-transparent hover:bg-white/5 hover:text-slate-300'
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* Map View container */}
      <div className="h-[550px] rounded-3xl overflow-hidden glass-panel border border-white/10 shadow-[0_0_30px_rgba(0,0,0,0.5)] relative">
        <div className="absolute inset-0 z-0 bg-[#06070b]"></div>
        <div className="relative z-10 h-full mix-blend-screen opacity-90">
          <LeafletMap
            incidents={globalIncidents}
            safePlaces={globalSafePlaces}
            guardians={MOCK_GUARDIANS.map(g => ({
              ...g,
              coordinates: g.coordinates ? [
                g.coordinates[0] + (userLocation[0] - 40.7128),
                g.coordinates[1] + (userLocation[1] - -74.0060)
              ] as [number, number] : undefined
            }))}
            routes={globalRoutes.length > 0 ? globalRoutes : undefined}
            selectedRouteId={activeRoute?.id}
            userLocation={userLocation}
            showCrimeHeatmap={activeFilter === 'all' || activeFilter === 'crime'}
            showLightingHeatmap={activeFilter === 'all' || activeFilter === 'lighting'}
            selectedHour={selectedHour}
            activeFilter={activeFilter}
            zoom={14}
          />
        </div>

        {/* Legend Overlay */}
        <div className="absolute bottom-6 left-6 z-20 glass-panel border border-white/10 p-5 rounded-2xl shadow-2xl space-y-3 text-xs backdrop-blur-md">
          <h5 className="font-outfit font-extrabold uppercase tracking-widest text-slate-300">Heatmap Legend</h5>
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.8)]" />
              <span className="font-mono text-[10px] text-slate-400 uppercase tracking-wider">High Risk / Crime Heat</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.8)]" />
              <span className="font-mono text-[10px] text-slate-400 uppercase tracking-wider">Moderate Risk</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
              <span className="font-mono text-[10px] text-slate-400 uppercase tracking-wider">Low Light Area</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.8)]" />
              <span className="font-mono text-[10px] text-slate-400 uppercase tracking-wider">CCTV Blindspot</span>
            </div>
          </div>
        </div>

        <ReportHazardFAB />
      </div>

    </div>
  );
};
