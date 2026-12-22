import React, { useState } from 'react';
import { 
  AlertTriangle, 
  PhoneCall, 
  Volume2, 
  Mic, 
  Smartphone, 
  Phone
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';

export const SOSPage: React.FC = () => {
  const { triggerSOS, triggerFakeCall, toggleSiren, isAudioSirenPlaying } = useSafety();

  const [holdProgress, setHoldProgress] = useState(0);
  const [isVoiceSosActive, setIsVoiceSosActive] = useState(true);
  const [isShakeSosActive, setIsShakeSosActive] = useState(true);

  // Hold-to-SOS 3-second timer simulation
  let holdInterval: NodeJS.Timeout;

  const handleMouseDown = () => {
    setHoldProgress(0);
    holdInterval = setInterval(() => {
      setHoldProgress((prev) => {
        if (prev >= 100) {
          clearInterval(holdInterval);
          triggerSOS();
          return 100;
        }
        return prev + 10;
      });
    }, 150);
  };

  const handleMouseUp = () => {
    clearInterval(holdInterval);
    if (holdProgress < 100) {
      setHoldProgress(0);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      
      {/* Page Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-300 text-xs font-bold uppercase tracking-wider">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>High-Priority Emergency Suite</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Emergency SOS & Protection Hub
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm">
          Press and hold the red SOS button to broadcast your live 5G coordinates to emergency services and guardians.
        </p>
      </div>

      {/* Main Hold-to-Trigger SOS Button */}
      <div className="flex flex-col items-center justify-center space-y-4 py-6">
        <div className="relative">
          {/* Circular progress outer border */}
          <div
            className="w-48 h-48 sm:w-56 sm:h-56 rounded-full border-8 border-slate-200 dark:border-slate-800 flex items-center justify-center p-2 relative shadow-2xl"
            style={{
              background: `conic-gradient(#EF4444 ${holdProgress}%, transparent 0)`
            }}
          >
            <button
              onMouseDown={handleMouseDown}
              onMouseUp={handleMouseUp}
              onTouchStart={handleMouseDown}
              onTouchEnd={handleMouseUp}
              className="w-full h-full rounded-full bg-gradient-to-tr from-red-600 to-rose-500 text-white font-extrabold flex flex-col items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-transform animate-pulse-ring cursor-pointer"
            >
              <AlertTriangle className="w-14 h-14 mb-1" />
              <span className="text-xl sm:text-2xl uppercase tracking-widest">HOLD SOS</span>
              <span className="text-[10px] text-red-200 font-normal tracking-wide mt-1">Press 3 Seconds</span>
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          {holdProgress > 0 ? `Hold progress: ${holdProgress}%` : 'Safety safeguard active: Prevents accidental triggers'}
        </p>
      </div>

      {/* Quick Emergency Action Tools Grid */}
      <div className="grid md:grid-cols-4 gap-6">
        
        {/* Tool 1: Fake Call */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <PhoneCall className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Discreet Fake Call</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Simulate an incoming phone call from "Mom" or "Police Officer" to excuse yourself from uncomfortable situations.
          </p>
          <button
            onClick={() => triggerFakeCall('Mom')}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all"
          >
            Trigger Fake Call Now
          </button>
        </div>

        {/* Tool 2: Audio Siren */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-600 flex items-center justify-center">
            <Volume2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Loud Panic Alarm Siren</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Emits a high-frequency synthesized distress alarm siren through your device speakers to deter attackers.
          </p>
          <button
            onClick={toggleSiren}
            className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider shadow-md transition-all ${
              isAudioSirenPlaying ? 'bg-amber-500 text-slate-900' : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            {isAudioSirenPlaying ? 'Stop Alarm Siren' : 'Sound Alarm Siren'}
          </button>
        </div>

        {/* Tool 3: Voice SOS Trigger */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
            <Mic className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Voice Keyword SOS</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Saying "HELP SAFEPATH" automatically fires the SOS broadcast even if your phone is inside your purse.
          </p>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Listen Active</span>
            <input
              type="checkbox"
              checked={isVoiceSosActive}
              onChange={() => setIsVoiceSosActive(!isVoiceSosActive)}
              className="w-5 h-5 accent-[#6C4CF1]"
            />
          </div>
        </div>

        {/* Tool 4: Shake Detection */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <Smartphone className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Shake-to-SOS Sensor</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Vigorously shaking your phone 3 times in quick succession triggers emergency broadcast automatically.
          </p>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Accelerometer Active</span>
            <input
              type="checkbox"
              checked={isShakeSosActive}
              onChange={() => setIsShakeSosActive(!isShakeSosActive)}
              className="w-5 h-5 accent-[#6C4CF1]"
            />
          </div>
        </div>

      </div>

      {/* Emergency Helpline Direct Dial Bar */}
      <div className="p-8 rounded-3xl bg-slate-900 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
        <div className="space-y-1 text-center md:text-left">
          <h3 className="text-xl font-bold">National & Municipal Emergency Hotlines</h3>
          <p className="text-xs text-slate-400">Direct one-tap connection to law enforcement and women's protection units.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="tel:911"
            className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-xs uppercase tracking-wider text-white shadow-lg shadow-red-600/30 flex items-center gap-2"
          >
            <Phone className="w-4 h-4" />
            <span>Police (911 / 112)</span>
          </a>
          <a
            href="tel:1091"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 font-bold text-xs uppercase tracking-wider text-white shadow-lg flex items-center gap-2"
          >
            <Phone className="w-4 h-4" />
            <span>Women Helpline (1091)</span>
          </a>
        </div>
      </div>

    </div>
  );
};
