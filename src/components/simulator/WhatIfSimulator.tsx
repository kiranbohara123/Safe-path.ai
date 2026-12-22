import React, { useState, useEffect, useRef } from 'react';
import { X, Clock, Navigation, ShieldAlert, Navigation2 } from 'lucide-react';
import { useSimulator } from '../../hooks/useSimulator';
import { SimulatorStateRenderer } from './SimulatorStateRenderer';

interface WhatIfSimulatorProps {
  onClose: () => void;
  onApplySuccess: () => void;
  activeRoute: any;
  mapCenter: [number, number];
}

export const WhatIfSimulator: React.FC<WhatIfSimulatorProps> = ({
  onClose,
  onApplySuccess,
  activeRoute,
  mapCenter
}) => {
  const { simulationData, isLoading, error, isStale, simulate, applySimulation, reset } = useSimulator();
  
  const [departureTime, setDepartureTime] = useState<string>('');
  const [routePreference, setRoutePreference] = useState<string>('balanced');
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [applyLoading, setApplyLoading] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    // Auto-focus container for screen readers
    containerRef.current?.focus();
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    // If scenario changes, it becomes dirty
    if (simulationData) {
      setIsDirty(true);
    }
  }, [departureTime, routePreference]);

  const handleSimulate = async () => {
    if (!activeRoute) return;
    const originCoords = activeRoute.coordinates ? activeRoute.coordinates[0] : mapCenter;
    const destCoords = activeRoute.coordinates ? activeRoute.coordinates[activeRoute.coordinates.length - 1] : mapCenter;
    
    // Create ISO string for departureTime if set
    let departureTimeISO = undefined;
    if (departureTime) {
      const now = new Date();
      const [hours, minutes] = departureTime.split(':');
      now.setHours(parseInt(hours, 10));
      now.setMinutes(parseInt(minutes, 10));
      departureTimeISO = now.toISOString();
    }

    try {
      await simulate(originCoords[0], originCoords[1], destCoords[0], destCoords[1], {
        departureTime: departureTimeISO,
        routePreference
      });
      setIsDirty(false);
    } catch (e) {
      console.error("Simulation failed", e);
    }
  };

  const handleApply = async () => {
    setApplyLoading(true);
    try {
      await applySimulation();
      onApplySuccess(); // Close and reset, apply route
    } catch (e) {
      console.error("Apply failed", e);
    } finally {
      setApplyLoading(false);
    }
  };

  return (
    <div 
      ref={containerRef}
      className="flex flex-col h-full bg-[#0a0f18] text-white outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulator-title"
      tabIndex={-1}
    >
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div>
          <h2 id="simulator-title" className="text-lg font-bold font-outfit text-white">What if?</h2>
          <p className="text-xs text-slate-400">Explore how a different journey scenario could change your route and safety context.</p>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors" aria-label="Close simulator">
          <X className="w-5 h-5 text-slate-300" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Baseline Summary */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">Current Route Summary</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-slate-400 block text-xs">Estimated time</span>
              <span className="font-medium text-white">{activeRoute?.duration || 'Unavailable'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-xs">Distance</span>
              <span className="font-medium text-white">{activeRoute?.distance || 'Unavailable'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-xs">Safety score</span>
              <span className="font-medium text-emerald-400">{activeRoute?.safetyScore != null ? activeRoute.safetyScore : 'Data limited'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-xs">Confidence</span>
              <span className="font-medium text-cyan-400">{activeRoute?.confidenceScore != null ? `${activeRoute.confidenceScore}%` : 'Unavailable'}</span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-1" htmlFor="sim-time">Leave at</label>
            <div className="relative">
              <Clock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                id="sim-time"
                type="time" 
                value={departureTime}
                onChange={e => setDepartureTime(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 pl-10 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-slate-400 mb-1" htmlFor="sim-pref">Route Preference</label>
            <div className="relative">
              <Navigation2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select 
                id="sim-pref"
                value={routePreference}
                onChange={e => setRoutePreference(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-2.5 pl-10 pr-3 text-sm focus:border-indigo-500 focus:outline-none appearance-none"
              >
                <option value="balanced">Balanced (Time & Safety)</option>
                <option value="safest">Maximum Safety (Prioritize Safety)</option>
                <option value="fastest">Standard (Prioritize Time)</option>
              </select>
            </div>
          </div>
        </div>

        <button 
          onClick={handleSimulate}
          disabled={isLoading || applyLoading || (!isDirty && simulationData !== null)}
          className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-sm transition-colors flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <>
              <Navigation className="w-4 h-4 animate-spin" />
              <span>Comparing routes and safety context…</span>
            </>
          ) : (
             <>
               <ShieldAlert className="w-4 h-4" />
               <span>Simulate Scenario</span>
             </>
          )}
        </button>

        {/* State Renderer */}
        <div className="mt-6 border-t border-white/10 pt-4">
          <SimulatorStateRenderer 
            simulationData={simulationData} 
            isLoading={isLoading} 
            error={error} 
            isDirty={isDirty}
            isStale={isStale}
            applyLoading={applyLoading}
            onApply={handleApply}
            onRefresh={handleSimulate}
          />
        </div>

      </div>
    </div>
  );
};
