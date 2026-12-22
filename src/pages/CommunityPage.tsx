import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Users, 
  PlusCircle, 
  ThumbsUp, 
  MessageSquare, 
  CheckCircle2, 
  MapPin
} from 'lucide-react';
import { MOCK_INCIDENTS } from '../data/mockIncidents';
import type { IncidentReport } from '../types';
import { useToast } from '../context/ToastContext';

export const CommunityPage: React.FC = () => {
  const { showToast } = useToast();
  const [incidents, setIncidents] = useState<IncidentReport[]>(MOCK_INCIDENTS);
  const [activeTab, setActiveTab] = useState<string>('all');

  const handleUpvote = (id: string) => {
    setIncidents(
      incidents.map((inc) => {
        if (inc.id === id) {
          return { ...inc, upvotesCount: inc.upvotesCount + 1 };
        }
        return inc;
      })
    );
    showToast('Upvote Confirmed', 'Thank you for verifying community safety hazards', 'success');
  };

  const filteredIncidents = incidents.filter((inc) => {
    if (activeTab === 'all') return true;
    return inc.type === activeTab;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Community Crowdsourced Telemetry</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Safety Shield Feed
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            Real-time hazard reports submitted and verified by female commuters and local residents.
          </p>
        </div>

        <Link
          to="/report"
          className="px-5 py-2.5 rounded-2xl bg-[#6C4CF1] hover:bg-[#5A39E0] text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-[#6C4CF1]/20 transition-all flex items-center gap-2"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Report Safety Hazard</span>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 text-xs font-semibold">
        {[
          { id: 'all', label: 'All Community Reports' },
          { id: 'broken_light', label: '💡 Broken Lights' },
          { id: 'harassment', label: '⚠️ Verbal Harassment' },
          { id: 'dark_street', label: '🌙 Dark Alleyways' },
          { id: 'unsafe_construction', label: '🚧 Unsafe Roads' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl transition-all shrink-0 border ${
              activeTab === tab.id
                ? 'bg-[#6C4CF1] text-white border-[#6C4CF1] shadow-md'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Incident Cards Feed */}
      {filteredIncidents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mb-5">
            <CheckCircle2 className="w-10 h-10 text-emerald-500" />
          </div>
          <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mb-2 tracking-tight">
            All Clear Here
          </h3>
          <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            There are no reported incidents matching this filter. The community is looking safe right now.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {filteredIncidents.map((inc) => (
            <div
              key={inc.id}
              className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4 hover:shadow-xl transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-red-500/10 text-red-600 border border-red-500/20">
                    {inc.severity.toUpperCase()} RISK
                  </span>
                  {inc.isVerified && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Verified</span>
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400 font-medium">{inc.timestamp}</span>
              </div>

              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {inc.title}
              </h3>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {inc.description}
              </p>

              {inc.imageUrl && (
                <div className="h-44 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                  <img src={inc.imageUrl} alt={inc.title} className="w-full h-full object-cover" />
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-center gap-1 text-slate-500">
                  <MapPin className="w-3.5 h-3.5 text-[#6C4CF1]" />
                  <span className="truncate max-w-[200px]">{inc.locationName}</span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleUpvote(inc.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#6C4CF1]/10 hover:text-[#6C4CF1] font-semibold transition-colors"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{inc.upvotesCount}</span>
                  </button>
                  <div className="flex items-center gap-1 text-slate-400 font-semibold">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{inc.commentsCount}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
