import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Shield, Battery, Navigation, PhoneCall, AlertTriangle, CheckCircle, Activity, MapPin } from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { LeafletMap } from '../components/map/LeafletMap';

export const GuardianDashboard: React.FC = () => {
  const { id } = useParams();
  const { userLocation, activeRoute, isSOSActive, globalIncidents, globalSafePlaces } = useSafety();
  
  // Simulated telemetry for the dashboard
  const [telemetry, setTelemetry] = useState({
    battery: 45,
    speed: 4.2,
    signal: '5G UW',
    lastUpdated: new Date()
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setTelemetry(prev => ({
        ...prev,
        speed: (Math.random() * 2 + 3).toFixed(1) as unknown as number,
        lastUpdated: new Date()
      }));
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#06070b] text-slate-200 p-4 sm:p-6 lg:p-8 flex flex-col gap-6 relative overflow-hidden">
      
      {/* Dynamic Background Warning Glow */}
      {isSOSActive ? (
        <div className="absolute inset-0 bg-red-900/20 blur-[120px] pointer-events-none -z-10 animate-pulse"></div>
      ) : (
        <div className="absolute top-0 right-0 w-[600px] h-[400px] bg-emerald-900/10 blur-[120px] pointer-events-none -z-10 rounded-full"></div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 rounded-3xl border border-white/5 shadow-2xl relative z-10">
        <div className="flex items-center gap-4">
          <div className={`p-4 rounded-2xl ${isSOSActive ? 'bg-red-500/20 text-red-500' : 'bg-emerald-500/20 text-emerald-400'}`}>
            <Shield className={`w-8 h-8 ${isSOSActive ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-outfit font-extrabold text-white">Live Guardian View</h1>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded-full border border-cyan-500/30">
                End-to-End Encrypted
              </span>
            </div>
            <p className="text-slate-400 text-sm font-mono mt-1">Tracking Session: {id || 'live_trk_98a72f'}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <Link to="/map" className="px-5 py-2.5 rounded-xl glass-button text-sm font-bold font-outfit text-slate-300 hover:text-white transition-all border border-white/10 hover:bg-white/5">
            Exit Dashboard
          </Link>
          <button className={`px-6 py-2.5 rounded-xl text-sm font-bold font-outfit flex items-center gap-2 transition-all shadow-lg hover:scale-105 ${
            isSOSActive 
              ? 'bg-red-600 hover:bg-red-500 text-white border-2 border-red-500 shadow-[0_0_20px_rgba(220,38,38,0.5)]' 
              : 'bg-rose-600 hover:bg-rose-500 text-white border-2 border-rose-500'
          }`}>
            <PhoneCall className="w-4 h-4" />
            Dispatch Emergency Services
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 flex-1">
        
        {/* Left Column - Telemetry & Status */}
        <div className="space-y-6 flex flex-col">
          
          {/* Status Card */}
          <div className={`p-6 rounded-3xl border shadow-xl flex-1 flex flex-col justify-center items-center text-center transition-colors ${
            isSOSActive ? 'bg-red-950/40 border-red-500/50' : 'glass-panel border-white/5'
          }`}>
            {isSOSActive ? (
              <>
                <AlertTriangle className="w-16 h-16 text-red-500 mb-4 animate-bounce" />
                <h2 className="text-2xl font-outfit font-extrabold text-white">SOS TRIGGERED</h2>
                <p className="text-red-400 font-mono text-sm mt-2">The user has initiated an emergency alert.</p>
              </>
            ) : (
              <>
                <CheckCircle className="w-16 h-16 text-emerald-400 mb-4" />
                <h2 className="text-2xl font-outfit font-extrabold text-white">User is Safe</h2>
                <p className="text-emerald-400/80 font-mono text-sm mt-2">Monitoring active route deviations.</p>
              </>
            )}
          </div>

          {/* Telemetry Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="glass-panel p-5 rounded-3xl border border-white/5 flex flex-col items-center text-center">
              <Battery className="w-6 h-6 text-emerald-400 mb-2" />
              <div className="text-2xl font-outfit font-bold text-white">{telemetry.battery}%</div>
              <div className="text-[10px] font-mono text-slate-400 uppercase mt-1">Device Power</div>
            </div>
            <div className="glass-panel p-5 rounded-3xl border border-white/5 flex flex-col items-center text-center">
              <Activity className="w-6 h-6 text-cyan-400 mb-2" />
              <div className="text-2xl font-outfit font-bold text-white">{telemetry.signal}</div>
              <div className="text-[10px] font-mono text-slate-400 uppercase mt-1">Network Status</div>
            </div>
            <div className="glass-panel p-5 rounded-3xl border border-white/5 flex flex-col items-center text-center">
              <Navigation className="w-6 h-6 text-purple-400 mb-2" />
              <div className="text-2xl font-outfit font-bold text-white">{telemetry.speed} <span className="text-sm text-slate-400">km/h</span></div>
              <div className="text-[10px] font-mono text-slate-400 uppercase mt-1">Moving Speed</div>
            </div>
            <div className="glass-panel p-5 rounded-3xl border border-white/5 flex flex-col items-center text-center justify-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">Last Sync</div>
              <div className="text-sm font-outfit font-bold text-emerald-400 mt-1">
                {telemetry.lastUpdated.toLocaleTimeString()}
              </div>
            </div>
          </div>
          
        </div>

        {/* Right Column - Map View */}
        <div className="lg:col-span-2 h-[500px] lg:h-full min-h-[500px] rounded-3xl overflow-hidden glass-panel border border-white/10 shadow-[0_0_30px_rgba(0,0,0,0.3)] relative">
          <div className="absolute inset-0 z-0 bg-[#06070b]"></div>
          <div className="relative z-10 h-full opacity-90">
            <LeafletMap 
              userLocation={userLocation}
              routes={activeRoute ? [activeRoute] : undefined}
              selectedRouteId={activeRoute?.id}
              incidents={globalIncidents}
              safePlaces={globalSafePlaces}
              zoom={16}
            />
          </div>
          
          {/* Overlay Coordinates */}
          <div className="absolute bottom-6 left-6 z-20 glass-panel border border-white/10 p-4 rounded-2xl shadow-xl backdrop-blur-md flex items-center gap-3">
             <MapPin className="w-5 h-5 text-emerald-400" />
             <div>
               <div className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">Live Coordinates</div>
               <div className="text-sm font-bold text-white font-mono">{userLocation[0].toFixed(5)}, {userLocation[1].toFixed(5)}</div>
             </div>
          </div>
        </div>

      </div>
    </div>
  );
};
