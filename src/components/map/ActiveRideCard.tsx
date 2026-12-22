import React from 'react';
import { ShieldCheck, Car, Share2, MapPin } from 'lucide-react';
import { useSafety } from '../../context/SafetyContext';

interface ActiveRideCardProps {
  driverInfo: any;
  approachETA: string;
  approachDistance: string;
  rideStatus: string;
  simulated: boolean;
  onShareTrip: () => void;
  onCancel: () => void;
}

export const ActiveRideCard: React.FC<ActiveRideCardProps> = ({
  driverInfo, approachETA, approachDistance, rideStatus, simulated, onShareTrip, onCancel
}) => {
  const { triggerSOS } = useSafety();
  if (!driverInfo) return null;
  const title = rideStatus === 'in_progress' ? 'Trip in progress' : approachETA === 'Arrived' ? 'Driver arrived' : 'Driver on the way';
  const details = [driverInfo.vehicleModel, driverInfo.vehicleColor].filter(Boolean).join(' · ');
  return (
    <section className="p-5 border-b border-white/10 space-y-4 bg-black/40 backdrop-blur-md relative z-10" aria-label="Active ride">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-white font-outfit tracking-tight">{title}</h2>
          <p className="text-xs font-mono text-emerald-400 mt-1 flex items-center gap-1.5"><MapPin className="w-4 h-4" />{rideStatus === 'in_progress' ? 'Journey started' : approachDistance === 'Awaiting location' ? approachDistance : approachDistance + ' from pickup'}</p>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-full flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="text-[10px] font-bold text-emerald-300 uppercase">{simulated ? 'Simulated location' : 'Account verified'}</span>
        </div>
      </div>
      <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center gap-4">
        <div className="w-14 h-14 shrink-0 rounded-full border-2 border-emerald-500/50 bg-emerald-500/10 flex items-center justify-center text-emerald-300 overflow-hidden">
          {driverInfo.avatarUrl ? <img src={driverInfo.avatarUrl} alt="" className="w-full h-full object-cover" /> : <Car className="w-7 h-7" aria-hidden="true" />}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-bold text-white truncate">{driverInfo.name || 'Assigned driver'}</h3>
          <p className="text-xs text-slate-400 truncate">{details || 'Vehicle details unavailable'}</p>
          <div className="bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-bold px-2 py-1 rounded w-max mt-1.5">{driverInfo.licensePlate || 'Plate unavailable'}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={onShareTrip} className="flex items-center justify-center gap-2 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-slate-200 text-xs"><Share2 className="w-4 h-4" />Copy trip details</button>
        <button onClick={onCancel} disabled={rideStatus === 'in_progress'} className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs font-bold disabled:opacity-40">Cancel ride</button>
      </div>
      {!simulated && <button type="button" onClick={()=>{if(confirm('Activate a real SOS alert?'))triggerSOS()}} className="w-full bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm font-bold text-red-300">Emergency SOS</button>}
    </section>
  );
};
