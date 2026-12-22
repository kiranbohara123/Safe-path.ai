import React from 'react';
import type { SimulationResponse } from '../../types';

interface SimulationPanelProps {
  simulationData: SimulationResponse;
  onApply: () => void;
  onCancel: () => void;
  isApplying: boolean;
}

export const SimulationPanel: React.FC<SimulationPanelProps> = ({
  simulationData,
  onApply,
  onCancel,
  isApplying
}) => {
  return (
    <div className="bg-white rounded-lg shadow-lg border-2 border-indigo-500 overflow-hidden mt-4">
      <div className="bg-indigo-50 px-4 py-3 border-b border-indigo-100 flex justify-between items-center">
        <div>
          <h3 className="font-semibold text-indigo-900">What-If Safety Scenario</h3>
          <p className="text-xs text-indigo-600">Hypothetical Simulation</p>
        </div>
        <span className="bg-indigo-100 text-indigo-800 text-xs font-medium px-2.5 py-0.5 rounded border border-indigo-200">
          {simulationData.scenarioStatus.replace('_', ' ').toUpperCase()}
        </span>
      </div>

      <div className="p-4 space-y-4">
        {simulationData.differences.length > 0 && (
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">Predicted Impact</h4>
            <div className="space-y-2">
              {simulationData.differences.map((diff, idx) => (
                <div key={idx} className="bg-gray-50 rounded p-2 text-sm">
                  <div className="flex justify-between font-medium">
                    <span className="capitalize">{diff.field}</span>
                    <span className={diff.delta && diff.delta > 0 ? 'text-green-600' : diff.delta && diff.delta < 0 ? 'text-red-600' : 'text-gray-600'}>
                      {diff.delta && diff.delta > 0 ? '+' : ''}{diff.delta}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{diff.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {simulationData.explanations.length > 0 && (
          <div className="text-sm text-gray-600">
            <ul className="list-disc pl-5 space-y-1">
              {simulationData.explanations.map((exp, idx) => (
                <li key={idx}>{exp}</li>
              ))}
            </ul>
          </div>
        )}

        {simulationData.limitations.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
            <h4 className="text-xs font-semibold text-yellow-800 mb-1">Limitations</h4>
            <ul className="list-disc pl-4 text-xs text-yellow-700 space-y-1">
              {simulationData.limitations.map((lim, idx) => (
                <li key={idx}>{lim}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="px-4 py-3 bg-gray-50 border-t flex space-x-3">
        <button
          onClick={onCancel}
          disabled={isApplying}
          className="flex-1 px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Cancel Simulation
        </button>
        <button
          onClick={onApply}
          disabled={isApplying}
          className="flex-1 px-4 py-2 bg-indigo-600 border border-transparent rounded-md text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center"
        >
          {isApplying ? (
            <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
          ) : null}
          APPLY SCENARIO
        </button>
      </div>
    </div>
  );
};
