import React from 'react';
import type { SimulationResponse } from '../../types';

interface SimulatorResultCardProps {
  simulationData: SimulationResponse;
  onApply: () => void;
  applyLoading: boolean;
}

export const SimulatorResultCard: React.FC<SimulatorResultCardProps> = ({
  simulationData,
  onApply,
  applyLoading
}) => {
  const { baseline, scenario, differences, explanations, limitations, roadLevelDiff } = simulationData;

  const renderMetric = (label: string, baseVal: any, scenVal: any, formatter: (v: any) => string = (v) => String(v)) => {
    const b = baseVal != null ? formatter(baseVal) : 'Unavailable';
    const s = scenVal != null ? formatter(scenVal) : 'Unavailable';
    const isDiff = baseVal !== scenVal;
    
    return (
      <div className="flex justify-between items-center py-1 border-b border-white/5 last:border-0">
        <span className="text-xs text-slate-400">{label}</span>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-300 text-xs">{b}</span>
          <span className={`font-medium ${isDiff ? 'text-indigo-300' : 'text-white'}`}>{s}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-3 mb-4">
        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest bg-indigo-500/20 text-indigo-300 mb-2">Hypothetical</span>
        <p className="text-sm text-indigo-100">Scenario result: your current route is unchanged. Scores reflect partial evidence, not calibrated personal risk.</p>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300 mb-3">Route Comparison</h3><p className="text-right text-[11px] text-slate-400">Provider baseline → Hypothetical scenario</p>
        {renderMetric('Estimated time', baseline?.durationSeconds, scenario?.durationSeconds, (v) => `${Math.round(v / 60)} min`)}
        {renderMetric('Distance', baseline?.distanceMeters, scenario?.distanceMeters, (v) => `${(v / 1000).toFixed(1)} km`)}
        {renderMetric('Evidence score', baseline?.safety?.score, scenario?.safety?.score)}
        {renderMetric('Confidence', baseline?.safety?.confidence, scenario?.safety?.confidence, (v) => `${v}%`)}
        {renderMetric('Route evidence coverage', baseline?.safety?.coverage, scenario?.safety?.coverage, (v) => `${Math.round(v*100)}%`)}
      </div>

      {(differences??[]).length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase text-slate-400">Differences</h4>
          <ul className="text-sm text-slate-300 space-y-1 list-disc pl-4">
            {differences.map((d, i) => (
              <li key={i}>{d.explanation}</li>
            ))}
          </ul>
        </div>
      )}

      {(explanations??[]).length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase text-slate-400">Analysis</h4>
          <ul className="text-sm text-slate-300 space-y-1 list-disc pl-4">
            {explanations.map((exp, i) => (
              <li key={i}>{exp}</li>
            ))}
          </ul>
        </div>
      )}

      {(limitations??[]).length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 mt-4">
          <h4 className="text-xs font-bold uppercase text-amber-500/80 mb-1">Limitations</h4>
          <ul className="text-xs text-amber-200/70 space-y-1 list-disc pl-4">
            {limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Warning regarding Data Status */}
      {scenario?.safety?.dataStatus === 'LIMITED_DATA' && (
        <p className="text-xs text-amber-400 mt-2">Some safety data is limited on this scenario route.</p>
      )}

      <div className="pt-4 flex flex-col gap-2">
        <button 
          onClick={onApply} 
          disabled={applyLoading}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm transition-colors"
        >
          {applyLoading ? 'Preparing preview...' : 'Keep scenario preview on map'}
        </button>
      </div>
    </div>
  );
};
