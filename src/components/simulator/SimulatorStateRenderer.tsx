import React from 'react';
import type { SimulationResponse } from '../../types';
import { AlertCircle, FileWarning, HelpCircle, Network, RefreshCw } from 'lucide-react';
import { SimulatorResultCard } from './SimulatorResultCard';

interface SimulatorStateRendererProps {
  simulationData: SimulationResponse | null;
  isLoading: boolean;
  error: Error | null;
  isDirty: boolean;
  isStale?: boolean;
  applyLoading: boolean;
  onApply: () => void;
  onRefresh: () => void;
}

export const SimulatorStateRenderer: React.FC<SimulatorStateRendererProps> = ({
  simulationData,
  isLoading,
  error,
  isDirty,
  isStale,
  applyLoading,
  onApply,
  onRefresh
}) => {
  // 1. Loading State
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-slate-400 space-y-4">
        <RefreshCw className="w-8 h-8 animate-spin text-indigo-500" />
        <p className="text-sm font-medium">Running scenario simulation...</p>
      </div>
    );
  }

  // 2. Error States
  if (error) {
    const errorMsg = error.message.toLowerCase();
    if (errorMsg.includes('network') || errorMsg.includes('fetch')) {
      return (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex flex-col items-center text-center space-y-3">
          <Network className="w-8 h-8 text-red-400" />
          <div>
            <h4 className="text-sm font-bold text-red-400">Network Error</h4>
            <p className="text-xs text-red-300/80 mt-1">Unable to connect to the simulation engine. Please check your connection.</p>
          </div>
        </div>
      );
    }
    
    return (
      <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex flex-col items-center text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-red-400" />
        <div>
          <h4 className="text-sm font-bold text-red-400">Simulation Failed</h4>
          <p className="text-xs text-red-300/80 mt-1">{error.message}</p>
        </div>
      </div>
    );
  }

  // 3. Uninitialized/Idle
  if (!simulationData) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-slate-500 text-center space-y-3 px-4">
        <HelpCircle className="w-8 h-8 opacity-50" />
        <p className="text-sm">Configure your scenario above and tap Simulate to explore alternative routes.</p>
      </div>
    );
  }

  // 4. Stale State (Simulation Rejected by Backend)
  if (isStale) {
    return (
      <div className="relative">
        <div className="absolute inset-0 bg-red-900/80 z-10 flex flex-col items-center justify-center rounded-xl backdrop-blur-sm border border-red-500/50 p-4 text-center">
          <AlertCircle className="w-8 h-8 text-red-400 mb-2" />
          <p className="text-sm font-bold text-white drop-shadow-md">Simulation Stale</p>
          <p className="text-xs text-red-200 mt-1 mb-3">The underlying route has changed. This simulation is no longer valid.</p>
          <button 
            onClick={onRefresh}
            className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white text-xs font-bold transition-colors"
          >
            Re-simulate
          </button>
        </div>
        <div className="opacity-30 blur-[2px] pointer-events-none transition-all">
          <SimulatorResultCard 
            simulationData={simulationData} 
            onApply={() => {}} 
            applyLoading={false} 
          />
        </div>
      </div>
    );
  }

  // 5. Dirty State (Editing but not yet simulated)
  if (isDirty) {
    return (
      <div className="relative">
        <div className="absolute inset-0 bg-black/60 z-10 flex flex-col items-center justify-center rounded-xl backdrop-blur-[1px]">
          <p className="text-sm font-bold text-white drop-shadow-md">Scenario changed</p>
          <p className="text-xs text-slate-300 drop-shadow-md mt-1">Run simulation to see updated results.</p>
        </div>
        <div className="opacity-50 blur-[2px] pointer-events-none transition-all">
          <SimulatorResultCard 
            simulationData={simulationData} 
            onApply={() => {}} 
            applyLoading={false} 
          />
        </div>
      </div>
    );
  }

  // 5. Backend Status Overrides
  switch (simulationData.scenarioStatus) {
    case 'UNSUPPORTED_SCENARIO':
      return (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-center space-y-3">
          <FileWarning className="w-8 h-8 text-amber-400 mx-auto" />
          <div>
            <h4 className="text-sm font-bold text-amber-400">Scenario Unsupported</h4>
            <p className="text-xs text-amber-300/80 mt-1">{simulationData.statusExplanation || 'The requested scenario parameters cannot be simulated currently.'}</p>
          </div>
        </div>
      );
    case 'NO_ROUTE':
      return (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-center space-y-3">
          <FileWarning className="w-8 h-8 text-amber-400 mx-auto" />
          <div>
            <h4 className="text-sm font-bold text-amber-400">No Alternative Route</h4>
            <p className="text-xs text-amber-300/80 mt-1">{simulationData.statusExplanation || 'Could not find a valid route for these conditions.'}</p>
          </div>
        </div>
      );
    case 'PROVIDER_ERROR':
      return (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
          <div>
            <h4 className="text-sm font-bold text-red-400">Service Unavailable</h4>
            <p className="text-xs text-red-300/80 mt-1">The routing provider is temporarily unavailable. Please try again later.</p>
          </div>
        </div>
      );
    case 'OK':
      return (
        <SimulatorResultCard 
          simulationData={simulationData} 
          onApply={onApply} 
          applyLoading={applyLoading} 
        />
      );
    default:
      return (
        <div className="bg-slate-800 rounded-xl p-4 text-center">
          <p className="text-sm text-slate-300">Unknown simulation state: {simulationData.scenarioStatus}</p>
        </div>
      );
  }
};
