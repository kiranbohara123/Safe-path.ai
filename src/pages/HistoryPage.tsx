import React, { useState } from 'react';
import { Clock } from 'lucide-react';
import { MOCK_HISTORY } from '../data/mockHistory';
import type { TripRecord } from '../types';

export const HistoryPage: React.FC = () => {
  const [trips] = useState<TripRecord[]>(MOCK_HISTORY);
  const [selectedTrip, setSelectedTrip] = useState<TripRecord | null>(null);

  const getTransportIcon = (mode: string) => {
    switch (mode) {
      case 'walk': return '🚶';
      case 'scooter': return '🛵';
      case 'car': return '🚗';
      case 'transit': return '🚇';
      default: return '📍';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">
            <Clock className="w-3.5 h-3.5" />
            <span>Journey Log & Safety Records</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Journey History
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            Review past routes, safety scores, transport modes, and guardian notifications.
          </p>
        </div>
      </div>

      {/* Trips Timeline Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs uppercase tracking-wider text-slate-500 font-bold">
                <th className="p-4">Date & Time</th>
                <th className="p-4">Route</th>
                <th className="p-4">Mode</th>
                <th className="p-4">Distance / Time</th>
                <th className="p-4">Safety Index</th>
                <th className="p-4">Guardian Alerted</th>
                <th className="p-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {trips.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="p-4 font-semibold text-slate-900 dark:text-white">{t.date}</td>
                  <td className="p-4">
                    <div className="space-y-0.5">
                      <p className="font-bold text-slate-900 dark:text-white text-xs">{t.destination}</p>
                      <p className="text-[11px] text-slate-500">From: {t.origin}</p>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="text-lg" title={t.transportMode}>{getTransportIcon(t.transportMode)}</span>
                  </td>
                  <td className="p-4 text-xs text-slate-600 dark:text-slate-300 font-medium">
                    {t.distance} • {t.duration}
                  </td>
                  <td className="p-4">
                    <span className="px-2.5 py-1 rounded-xl text-xs font-mono font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                      {t.safetyScore}/100
                    </span>
                  </td>
                  <td className="p-4 text-xs font-semibold text-emerald-600">
                    {t.guardianNotified ? '✓ Active Share' : '—'}
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => setSelectedTrip(t)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-[#6C4CF1] hover:bg-[#6C4CF1]/10 transition-colors"
                    >
                      Recap
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Recap Modal */}
      {selectedTrip && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Trip Recap Detail</h3>
              <button onClick={() => setSelectedTrip(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
              <p><strong>Date:</strong> {selectedTrip.date}</p>
              <p><strong>Origin:</strong> {selectedTrip.origin}</p>
              <p><strong>Destination:</strong> {selectedTrip.destination}</p>
              <p><strong>Distance / Duration:</strong> {selectedTrip.distance} ({selectedTrip.duration})</p>
              <p><strong>AI Safety Score:</strong> {selectedTrip.safetyScore}/100</p>
              <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium">
                ✓ 98% Streetlight illumination verified on this journey. Zero reported incidents.
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
