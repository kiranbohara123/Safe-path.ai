import React from 'react';
import { Award } from 'lucide-react';
import { MOCK_ACHIEVEMENTS } from '../data/mockAchievements';

export const AchievementsPage: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
            <Award className="w-3.5 h-3.5" />
            <span>Gamified Safety Milestones</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Safety Badges & Achievements
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            Earn rewards and community recognition by keeping your routes safe and submitting verified hazard reports.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
            🏆
          </div>
          <div>
            <div className="text-xs text-slate-500 font-medium">Community Rank</div>
            <div className="text-sm font-extrabold text-slate-900 dark:text-white">Level 4 Safety Sentinel</div>
          </div>
        </div>
      </div>

      {/* Achievements Cards Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {MOCK_ACHIEVEMENTS.map((ach) => (
          <div
            key={ach.id}
            className={`p-6 rounded-3xl border shadow-lg space-y-4 transition-all ${
              ach.unlocked
                ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#6C4CF1]/10 text-[#6C4CF1] flex items-center justify-center text-2xl shrink-0">
                {ach.unlocked ? '🏅' : '🔒'}
              </div>

              {ach.unlocked ? (
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                  Unlocked {ach.earnedDate}
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-500">
                  In Progress ({ach.progress}%)
                </span>
              )}
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{ach.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{ach.description}</p>
            </div>

            {/* Progress bar */}
            <div className="space-y-1 pt-2">
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#6C4CF1] transition-all"
                  style={{ width: `${ach.progress}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
