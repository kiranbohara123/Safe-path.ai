import React from 'react';
import { 
  Award, 
  ShieldCheck, 
  MapPin, 
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  BarChart, 
  Bar 
} from 'recharts';
import { MOCK_ANALYTICS } from '../data/mockAnalytics';
import { useTheme } from '../context/ThemeContext';
import { FakeCallModal } from '../components/safety/FakeCallModal';
import { SafetyTimerModal } from '../components/safety/SafetyTimerModal';
import { Timer, PhoneCall } from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [isFakeCallOpen, setIsFakeCallOpen] = React.useState(false);
  const [isSafetyTimerOpen, setIsSafetyTimerOpen] = React.useState(false);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 relative z-10">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="animate-float" style={{ animationDuration: '6s' }}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-panel border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-3">
            <Award className="w-3.5 h-3.5" />
            <span>Personal & City Telemetry</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold text-white tracking-tight font-outfit">
            Safety Analytics <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent glow-text-emerald">Console</span>
          </h1>
          <p className="text-slate-300 text-sm mt-2 max-w-xl">
            Tracking your route safety trends, streetlight coverage ratios, and community impact metrics.
          </p>
        </div>
      </div>

      {/* Advanced Safety Tools (NEW) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
        <div className="absolute inset-0 bg-emerald-500/5 blur-[80px] -z-10 rounded-full"></div>
        <button 
          onClick={() => setIsFakeCallOpen(true)}
          className="group flex flex-col items-center justify-center gap-3 p-6 rounded-3xl glass-button overflow-hidden relative"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/10 to-teal-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <PhoneCall className="w-8 h-8 text-emerald-400 animate-pulse-glow" />
          <span className="text-white font-bold text-lg font-outfit tracking-wide">Trigger Fake Call</span>
          <span className="text-xs text-slate-400 font-mono">Initiate AI Voice Escort</span>
        </button>
        <button 
          onClick={() => setIsSafetyTimerOpen(true)}
          className="group flex flex-col items-center justify-center gap-3 p-6 rounded-3xl glass-button overflow-hidden relative"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-rose-500/10 to-orange-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
          <Timer className="w-8 h-8 text-rose-400 animate-pulse-glow" />
          <span className="text-white font-bold text-lg font-outfit tracking-wide">Set Safety Timer</span>
          <span className="text-xs text-slate-400 font-mono">Dead Man's Switch Engine</span>
        </button>
      </div>

      <FakeCallModal isOpen={isFakeCallOpen} onClose={() => setIsFakeCallOpen(false)} />
      <SafetyTimerModal isOpen={isSafetyTimerOpen} onClose={() => setIsSafetyTimerOpen(false)} />

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        
        <div className="p-6 rounded-3xl glass-panel group hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono font-medium mb-3">
            <span>Total Km Guided</span>
            <MapPin className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-4xl font-extrabold text-white font-outfit">
            {MOCK_ANALYTICS.totalKmWalked}
          </div>
          <div className="mt-2 w-full bg-slate-800 rounded-full h-1"><div className="bg-cyan-400 h-1 rounded-full" style={{width: '70%'}}></div></div>
        </div>

        <div className="p-6 rounded-3xl glass-panel group hover:-translate-y-1 transition-transform duration-300 border-emerald-500/30">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono font-medium mb-3">
            <span>AI Safety Index</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-4xl font-extrabold text-emerald-400 font-outfit glow-text-emerald">
            {MOCK_ANALYTICS.averageSafetyScore}<span className="text-xl text-emerald-400/50">/100</span>
          </div>
          <p className="text-[11px] text-emerald-300 font-mono mt-2 bg-emerald-500/10 inline-block px-2 py-0.5 rounded border border-emerald-500/20">98% Optimal Rating</p>
        </div>

        <div className="p-6 rounded-3xl glass-panel group hover:-translate-y-1 transition-transform duration-300 border-amber-500/30">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono font-medium mb-3">
            <span>Hazards Bypassed</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-4xl font-extrabold text-amber-400 font-outfit">
            {MOCK_ANALYTICS.incidentsAvoided}
          </div>
          <p className="text-[11px] text-amber-300 font-mono mt-2">Rerouted by Neural Net</p>
        </div>

        <div className="p-6 rounded-3xl glass-panel group hover:-translate-y-1 transition-transform duration-300">
          <div className="flex items-center justify-between text-slate-400 text-xs font-mono font-medium mb-3">
            <span>Community Trust</span>
            <TrendingUp className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-4xl font-extrabold text-purple-400 font-outfit">
            {MOCK_ANALYTICS.communityImpactStats.communityUpvotesReceived}
          </div>
          <p className="text-[11px] text-purple-300 font-mono mt-2 bg-purple-500/10 inline-block px-2 py-0.5 rounded border border-purple-500/20">Top 5% Contributor</p>
        </div>

      </div>

      {/* Recharts Charts Grid */}
      <div className="grid md:grid-cols-2 gap-8 relative">
        <div className="absolute inset-0 bg-cyan-500/5 blur-[100px] -z-10 rounded-full"></div>
        {/* Weekly Safety Score Trend */}
        <div className="p-6 rounded-3xl glass-panel flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-white font-outfit">Weekly AI Route Index</h3>
              <p className="text-xs font-mono text-slate-400 mt-1">7-day moving average of safety ratings</p>
            </div>
            <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 px-3 py-1 rounded-full uppercase tracking-wider">
              Live Feed
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={MOCK_ANALYTICS.weeklySafetyTrends}>
                <defs>
                  <linearGradient id="safetyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="day" stroke="#94A3B8" fontSize={11} fontFamily="monospace" />
                <YAxis domain={[60, 100]} stroke="#94A3B8" fontSize={11} fontFamily="monospace" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    backdropFilter: 'blur(12px)',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '16px',
                    color: '#FFF',
                    fontFamily: 'monospace'
                  }}
                />
                <Area type="monotone" dataKey="score" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#safetyGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Hourly Risk vs Lighting Profile */}
        <div className="p-6 rounded-3xl glass-panel flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-white font-outfit">Risk Matrix vs Illumination</h3>
              <p className="text-xs font-mono text-slate-400 mt-1">24h predictive threat modeling</p>
            </div>
            <span className="text-[10px] font-bold text-cyan-300 bg-cyan-500/20 border border-cyan-500/30 px-3 py-1 rounded-full uppercase tracking-wider">
              Neural Net
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MOCK_ANALYTICS.hourlyRiskProfile}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="hour" stroke="#94A3B8" fontSize={11} fontFamily="monospace" />
                <YAxis stroke="#94A3B8" fontSize={11} fontFamily="monospace" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    backdropFilter: 'blur(12px)',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '16px',
                    fontFamily: 'monospace'
                  }}
                />
                <Bar dataKey="riskIndex" fill="#EF4444" radius={[4, 4, 0, 0]} name="Threat Level" />
                <Bar dataKey="streetlight" fill="#0ea5e9" radius={[4, 4, 0, 0]} name="Illumination %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
};
