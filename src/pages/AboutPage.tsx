import React from 'react';
import { Shield } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
          <Shield className="w-3.5 h-3.5" />
          <span>Our Safety Mission</span>
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          About SAFEPATH AI
        </h1>
        <p className="text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
          Reimagining urban navigation so every woman can walk, commute, and travel freely at any hour with zero fear.
        </p>
      </div>

      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Why We Built SAFEPATH AI</h2>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
          Traditional navigation applications prioritize geographic distance or automobile speed. They ignore crucial human safety parameters—such as whether a street has functioning illumination, whether municipal police patrol the corridor, or whether dark alleys have recent harassment reports.
        </p>
        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
          SAFEPATH AI bridges this critical gap. Our predictive engine synthesizes real-time streetlighting density, municipal crime telemetry, crowd density sensors, and verified crowdsourced reports to calculate true safe paths.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-6 text-center">
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-2">
          <div className="text-3xl font-extrabold text-[#6C4CF1]">100%</div>
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Privacy Focused</div>
          <p className="text-[11px] text-slate-500">Zero permanent tracking logs stored on servers.</p>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-2">
          <div className="text-3xl font-extrabold text-emerald-500">24/7</div>
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Guardian Network</div>
          <p className="text-[11px] text-slate-500">Encrypted live 5G tracking broadcasts.</p>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-2">
          <div className="text-3xl font-extrabold text-indigo-500">WCAG 2.1</div>
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Accessible UI</div>
          <p className="text-[11px] text-slate-500">Designed for high contrast & screen readers.</p>
        </div>
      </div>
    </div>
  );
};
