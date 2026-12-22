import React, { useState, useEffect } from 'react';
import { WifiOff, Compass, ShieldCheck } from 'lucide-react';
import { useSafety } from '../../context/SafetyContext';

export const OfflineBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const { globalSafePlaces, userLocation } = useSafety();

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  // Extremely basic distance check for nearest safe haven
  const nearestPlace = globalSafePlaces.length > 0 ? [...globalSafePlaces].sort((a, b) => {
    const distA = Math.pow(a.coordinates[0] - userLocation[0], 2) + Math.pow(a.coordinates[1] - userLocation[1], 2);
    const distB = Math.pow(b.coordinates[0] - userLocation[0], 2) + Math.pow(b.coordinates[1] - userLocation[1], 2);
    return distA - distB;
  })[0] : null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] bg-rose-600/90 backdrop-blur-lg border-b border-rose-500 shadow-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 animate-in slide-in-from-top-full duration-300">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-rose-950/50 rounded-full animate-pulse">
          <WifiOff className="w-5 h-5 text-white" />
        </div>
        <div>
          <h4 className="font-outfit font-bold text-white text-sm">Offline Mode Active</h4>
          <p className="font-mono text-rose-200 text-xs mt-0.5">Live routing unavailable. Relying on offline cached data.</p>
        </div>
      </div>

      {nearestPlace && (
        <div className="flex items-center gap-3 bg-black/20 p-3 rounded-xl border border-white/10 w-full md:w-auto">
          <Compass className="w-6 h-6 text-emerald-400" />
          <div className="flex-1">
            <h5 className="font-outfit font-bold text-white text-xs flex items-center gap-1.5">
              Nearest Safe Haven 
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
            </h5>
            <p className="font-mono text-emerald-400 text-[10px] uppercase mt-0.5">{nearestPlace.name} (Stored Offline)</p>
          </div>
          <button 
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold font-outfit text-white transition-colors border border-white/20"
            onClick={() => {
              // Placeholder for compass pointer logic
              alert(`Follow compass offline to ${nearestPlace.name}`);
            }}
          >
            Guide Me
          </button>
        </div>
      )}
    </div>
  );
};
