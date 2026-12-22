import React from 'react';
import type { IPredictiveContextItem } from '../../types';

interface PredictiveContextTimelineProps {
  alerts: IPredictiveContextItem[];
}

export const PredictiveContextTimeline: React.FC<PredictiveContextTimelineProps> = ({ alerts }) => {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className="mt-4">
      <h3 className="text-sm font-medium text-gray-800 mb-3">Upcoming Journey Context</h3>
      <div className="relative border-l-2 border-indigo-200 ml-3 space-y-4">
        {alerts.map((alert) => (
          <div key={alert.id} className="relative pl-6">
            <div 
              className={`absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full border-2 border-white
                ${alert.priority === 'high' ? 'bg-red-500' : 
                  alert.priority === 'medium' ? 'bg-yellow-500' : 'bg-blue-500'}`}
            ></div>
            
            <div className="bg-white rounded border border-gray-100 p-3 shadow-sm">
              <div className="flex justify-between items-start mb-1">
                <span className="text-xs font-semibold text-gray-700">
                  {alert.distanceAheadMeters}m ahead
                  {alert.expectedArrivalTime && ` • ~${alert.expectedArrivalTime}`}
                </span>
                <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded
                  ${alert.priority === 'high' ? 'bg-red-100 text-red-800' : 
                    alert.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' : 
                    'bg-blue-100 text-blue-800'}`}
                >
                  {alert.priority}
                </span>
              </div>
              
              <p className="text-sm text-gray-800 font-medium mb-1">{alert.explanation}</p>
              
              <div className="flex flex-wrap gap-1 mt-2">
                {alert.contributingFactors.map((factor, idx) => (
                  <span key={idx} className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">
                    {factor}
                  </span>
                ))}
              </div>

              {alert.limitations.length > 0 && (
                <p className="text-[10px] text-gray-500 mt-2 flex items-center">
                  <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  {alert.limitations[0]}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
