import React, { useState, useEffect } from 'react';
import { Phone, PhoneOff, Mic, Volume2, Shield } from 'lucide-react';
import { useSafety } from '../../context/SafetyContext';

export const FakeCallModal: React.FC = () => {
  const { isFakeCallActive, fakeCallerName, endFakeCall } = useSafety();
  const [callState, setCallState] = useState<'ringing' | 'connected'>('ringing');
  const [callTimer, setCallTimer] = useState<number>(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (callState === 'connected') {
      interval = setInterval(() => {
        setCallTimer((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [callState]);

  if (!isFakeCallActive) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-2xl flex flex-col items-center justify-between p-8 text-white animate-in fade-in duration-300">
      
      {/* Top Header */}
      <div className="flex flex-col items-center gap-2 pt-12 text-center">
        <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold uppercase tracking-widest bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
          <Shield className="w-3.5 h-3.5" />
          <span>SAFEPATH Discreet Call</span>
        </div>
        <p className="text-slate-400 text-xs mt-1">
          {callState === 'ringing' ? 'Incoming Call...' : 'Call in progress'}
        </p>
      </div>

      {/* Center Caller Profile */}
      <div className="flex flex-col items-center gap-4 text-center my-auto">
        <div className="relative">
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden border-4 border-white/20 shadow-2xl">
            <img
              src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80"
              alt="Caller Avatar"
              className="w-full h-full object-cover"
            />
          </div>
          {callState === 'ringing' && (
            <div className="absolute inset-0 rounded-full border-4 border-emerald-500 animate-ping opacity-50" />
          )}
        </div>

        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{fakeCallerName}</h2>
          <p className="text-slate-400 text-sm mt-1">
            {callState === 'ringing' ? 'Mobile +1 (555) 019-2831' : formatTime(callTimer)}
          </p>
        </div>

        {callState === 'connected' && (
          <div className="flex items-center gap-1 mt-4 bg-white/10 px-4 py-2 rounded-2xl">
            <div className="w-1.5 h-6 bg-emerald-400 rounded-full animate-pulse" />
            <div className="w-1.5 h-8 bg-emerald-400 rounded-full animate-pulse delay-75" />
            <div className="w-1.5 h-4 bg-emerald-400 rounded-full animate-pulse delay-150" />
            <span className="text-xs font-semibold text-emerald-300 ml-2">Simulated Voice Audio Active</span>
          </div>
        )}
      </div>

      {/* Bottom Actions */}
      <div className="w-full max-w-sm pb-8 flex items-center justify-around gap-6">
        {callState === 'ringing' ? (
          <>
            <button
              onClick={endFakeCall}
              className="flex flex-col items-center gap-2 group"
            >
              <div className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg shadow-red-600/40 group-hover:scale-110 transition-transform">
                <PhoneOff className="w-7 h-7 text-white" />
              </div>
              <span className="text-xs font-medium text-slate-300">Decline</span>
            </button>

            <button
              onClick={() => setCallState('connected')}
              className="flex flex-col items-center gap-2 group"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/40 group-hover:scale-110 transition-transform">
                <Phone className="w-7 h-7 text-white" />
              </div>
              <span className="text-xs font-medium text-slate-300">Accept</span>
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center justify-around w-full gap-4">
              <button className="p-4 rounded-full bg-white/10 text-slate-300">
                <Mic className="w-6 h-6" />
              </button>
              <button className="p-4 rounded-full bg-white/10 text-slate-300">
                <Volume2 className="w-6 h-6" />
              </button>
              <button
                onClick={endFakeCall}
                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg shadow-red-600/40 transition-transform"
              >
                <PhoneOff className="w-7 h-7 text-white" />
              </button>
            </div>
          </>
        )}
      </div>

    </div>
  );
};
