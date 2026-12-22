import React, { useState } from 'react';
import { Settings } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [language, setLanguage] = useState('English');
  const [shakeSensitivity, setShakeSensitivity] = useState(70);
  const [batteryOptimization, setBatteryOptimization] = useState(true);
  const [anonymousTelemetry, setAnonymousTelemetry] = useState(true);
  const [autoCheckIn, setAutoCheckIn] = useState(true);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">
          <Settings className="w-3.5 h-3.5" />
          <span>System Preferences</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          App Settings & Privacy Control
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
          Customize battery conservation and location privacy telemetry. Voice SOS is controlled on the SOS page.
        </p>
      </div>

      <div className="space-y-6">
        
        {/* Card 1: Appearance & Language */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Appearance & Language</h3>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Theme Mode</label>
              <div className="flex gap-2 mt-2">
                {['light', 'dark'].map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setTheme(t as 'light' | 'dark');
                      showToast(`Theme set to ${t}`);
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all ${
                      theme === t
                        ? 'bg-[#6C4CF1] text-white border-[#6C4CF1]'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-transparent'
                    }`}
                  >
                    {t === 'light' ? '☀️ Light' : '🌙 Dark'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Default Language</label>
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  showToast(`Language updated to ${e.target.value}`);
                }}
                className="w-full mt-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none"
              >
                <option value="English">English (United States)</option>
                <option value="Spanish">Español</option>
                <option value="French">Français</option>
                <option value="Hindi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Card 2: SOS Sensitivity */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">SOS Trigger Calibration</h3>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-700 dark:text-slate-300">Shake-to-SOS Accelerometer Threshold</span>
                <span className="font-mono text-[#6C4CF1]">{shakeSensitivity}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                value={shakeSensitivity}
                onChange={(e) => setShakeSensitivity(parseInt(e.target.value))}
                className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#6C4CF1] mt-2"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h5 className="text-xs font-bold text-slate-900 dark:text-white">Auto Safe Arrival Check-in</h5>
                <p className="text-[11px] text-slate-500">Automatically alerts guardians when you reach saved destination</p>
              </div>
              <input
                type="checkbox"
                checked={autoCheckIn}
                onChange={() => setAutoCheckIn(!autoCheckIn)}
                className="w-5 h-5 accent-[#6C4CF1]"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Privacy & Battery */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Privacy & Battery</h3>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h5 className="text-xs font-bold text-slate-900 dark:text-white">Anonymous Location Telemetry</h5>
                <p className="text-[11px] text-slate-500">Contribute anonymous streetlight data to improve route safety scores</p>
              </div>
              <input
                type="checkbox"
                checked={anonymousTelemetry}
                onChange={() => setAnonymousTelemetry(!anonymousTelemetry)}
                className="w-5 h-5 accent-[#6C4CF1]"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h5 className="text-xs font-bold text-slate-900 dark:text-white">Battery Saver Mode</h5>
                <p className="text-[11px] text-slate-500">Optimizes GPS polling frequency during long journeys</p>
              </div>
              <input
                type="checkbox"
                checked={batteryOptimization}
                onChange={() => setBatteryOptimization(!batteryOptimization)}
                className="w-5 h-5 accent-[#6C4CF1]"
              />
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
