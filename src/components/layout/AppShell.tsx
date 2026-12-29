import React from 'react';
import { useLocation } from 'react-router-dom';
import { Header } from './Header';
import { MobileNav } from './MobileNav';
import { Footer } from './Footer';
import './ride-experience.css';
import { FakeCallModal } from '../sos/FakeCallModal';
import { useSafety } from '../../context/SafetyContext';
import { AlertTriangle, Phone, ShieldCheck } from 'lucide-react';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const isRideView = ['/map', '/driver'].includes(location.pathname);
  const { isSOSActive, cancelSOS, toggleSiren, isAudioSirenPlaying } = useSafety();
  const [pinInput, setPinInput] = React.useState('');
  const [pinError, setPinError] = React.useState(false);

  // Check if we are on a dedicated view like Guardian Tracking
  const isDedicatedView = location.pathname.startsWith('/track/') || location.pathname === '/voice-alert';

  const handleCancelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = cancelSOS(pinInput);
    if (!success) {
      setPinError(true);
    } else {
      setPinInput('');
      setPinError(false);
    }
  };

  return (
    <div className={`${isRideView ? 'ride-experience' : ''} min-h-screen flex flex-col bg-transparent text-slate-900 dark:text-slate-100 transition-colors duration-200 relative z-10`}>
      {!isDedicatedView && <Header />}

      <main className="flex-1 w-full">{children}</main>

      {!isDedicatedView && !isRideView && <Footer />}
      {!isDedicatedView && <MobileNav />}

      {/* Discrete Fake Call Modal */}
      <FakeCallModal />

      {/* Global High-Priority Emergency SOS Overlay */}
      {isSOSActive && location.pathname !== '/voice-alert' && (
        <div className="fixed inset-0 z-50 bg-red-950/95 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-white animate-in zoom-in-95 duration-200">
          
          <div className="max-w-md w-full text-center space-y-6">
            
            <div className="w-24 h-24 rounded-full bg-red-600 border-4 border-red-400 flex items-center justify-center mx-auto shadow-2xl animate-pulse-ring">
              <AlertTriangle className="w-12 h-12 text-white" />
            </div>

            <div>
              <h1 className="text-3xl font-extrabold text-white tracking-tight">SOS PREVIEW ACTIVE</h1>
              <p className="text-red-200 text-sm mt-2">
                Local SOS demonstration. No emergency service or guardian has been notified. Use your phone to contact emergency services if needed.
              </p>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <a
                href="tel:112"
                className="py-3 px-4 rounded-2xl bg-white text-red-600 font-bold text-sm flex items-center justify-center gap-2 shadow-xl hover:bg-slate-100"
              >
                <Phone className="w-4 h-4" />
                <span>India: 112</span>
              </a>
              <button
                onClick={toggleSiren}
                className={`py-3 px-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 border ${
                  isAudioSirenPlaying
                    ? 'bg-amber-500 border-amber-400 text-slate-900'
                    : 'bg-red-900/60 border-red-700 text-white'
                }`}
              >
                <span>{isAudioSirenPlaying ? '🔊 Stop Siren' : '📢 Loud Siren'}</span>
              </button>
            </div>

            {/* Deactivation Form */}
            <div className="bg-red-900/40 border border-red-800 rounded-3xl p-5 text-left space-y-3">
              <p className="text-xs font-semibold text-red-200">End demonstration (PIN: 1234)</p>
              <form onSubmit={handleCancelSubmit} className="flex gap-2" autoComplete="off">
                <input
                  type="password"
                  autoComplete="off"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError(false);
                  }}
                  placeholder="Enter 4-digit PIN"
                  maxLength={4}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900/80 border border-red-700 text-white placeholder-red-400 text-center font-mono tracking-widest text-lg focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs uppercase tracking-wider shrink-0 flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify</span>
                </button>
              </form>
              {pinError && (
                <p className="text-xs text-red-300 font-semibold">Incorrect PIN. Enter 1234 to deactivate.</p>
              )}
            </div>

          </div>

        </div>
      )}
    </div>
  );
};
