import React from 'react';
import { usePredictiveContext } from '../../hooks/usePredictiveContext';
import { ShieldAlert, Info, AlertTriangle, ChevronRight } from 'lucide-react';
import type { IJourneyContextV2 } from '../../types';

interface PredictiveSafetyContextProps {
  journeyContext: IJourneyContextV2 | null | undefined;
}

export const PredictiveSafetyContext: React.FC<PredictiveSafetyContextProps> = ({ journeyContext }) => {
  const { activeAlerts } = usePredictiveContext(journeyContext);

  if (!activeAlerts || activeAlerts.length === 0) {
    return null;
  }

  const renderIcon = (type: string) => {
    switch (type) {
      case 'safety_decrease': return <ShieldAlert className="w-5 h-5 text-red-400" />;
      case 'coverage_decrease': return <AlertTriangle className="w-5 h-5 text-amber-400" />;
      default: return <Info className="w-5 h-5 text-indigo-400" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'border-red-500/50 bg-red-500/10';
      case 'medium': return 'border-amber-500/50 bg-amber-500/10';
      default: return 'border-indigo-500/50 bg-indigo-500/10';
    }
  };

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 w-11/12 max-w-sm z-50 pointer-events-none">
      <div className="space-y-2 pointer-events-auto">
        {activeAlerts.map((alert) => (
          <div 
            key={alert.id}
            className={`rounded-xl border shadow-lg backdrop-blur-md p-3 flex items-start gap-3 transition-all ${getPriorityColor(alert.priority)}`}
          >
            <div className="mt-0.5 shrink-0">
              {renderIcon(alert.type)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-white truncate">
                  {alert.type === 'safety_decrease' ? 'Safety Drops Ahead' : 
                   alert.type === 'coverage_decrease' ? 'Limited Data Area' : 
                   'Context Update'}
                </h4>
                <span className="text-xs font-medium text-white/70 whitespace-nowrap bg-black/30 px-1.5 py-0.5 rounded">
                  In {Math.round(alert.distanceAheadMeters)}m
                </span>
              </div>
              <p className="text-xs text-white/80 mt-1 leading-snug">
                {alert.explanation}
              </p>
              {alert.contributingFactors && alert.contributingFactors.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {alert.contributingFactors.map((factor, idx) => (
                    <span key={idx} className="text-[10px] uppercase tracking-wider font-bold bg-black/40 text-white/60 px-1.5 py-0.5 rounded">
                      {factor}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
