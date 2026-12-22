import React from 'react';
import type { RouteOption, IRouteSegment } from '../../types';
import { Sparkles, Navigation, Activity, Map } from 'lucide-react';

interface AiExplanationDrawerProps {
  route: RouteOption | null;
}

const SegmentCard = ({ title, segment, icon: Icon }: { title: string, segment?: IRouteSegment, icon: any }) => {
  if (!segment) return null;

  const getSignalColor = () => {
    if (segment.dataStatus !== 'SUFFICIENT_DATA' || segment.riskLevel === 'unknown') return 'text-slate-500 bg-slate-500/10 border-slate-500/20';
    if (segment.riskLevel?.toLowerCase() === 'low') return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
    if (segment.riskLevel?.toLowerCase() === 'medium') return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
    return 'text-red-500 bg-red-500/10 border-red-500/20';
  };

  const getSignalText = () => {
    if (typeof segment.safetyScore !== 'number') return 'Unavailable';
    if (segment.dataStatus === 'LIMITED_DATA' || segment.riskLevel === 'unknown') return segment.safetyScore + '/100 · Partial evidence';
    if (segment.riskLevel?.toLowerCase() === 'low') return 'Higher Safety Signal';
    if (segment.riskLevel?.toLowerCase() === 'medium') return 'Moderate Safety Signal';
    return 'Lower Safety Signal';
  };

  return (
    <div className="p-3 rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 space-y-2 flex flex-col justify-between">
      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
        <Icon className="w-3.5 h-3.5 opacity-70" />
        <span>{title}</span>
      </div>
      
      <div className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold text-center leading-tight ${getSignalColor()}`}>
        {getSignalText()}
      </div>

      {segment.factors && segment.factors.length > 0 && (
        <div className="pt-1">
          {segment.factors.filter(f=>typeof f.score==='number').slice(0, 3).map((factor, idx) => (
            <p key={idx} className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 leading-tight mb-0.5">
              • {factor.name}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

export const AiExplanationDrawer: React.FC<AiExplanationDrawerProps> = ({ route }) => {
  if (!route) return null;

  const jc = route.journeyContext;

  return (
    <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-900/10 via-purple-900/5 to-slate-900/10 dark:from-indigo-950/40 dark:to-slate-900/40 border border-indigo-500/20 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#6C4CF1] flex items-center justify-center shadow-md">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#6C4CF1] dark:text-indigo-300">
              AI Safety Intelligence
            </h4>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Coverage: {typeof route.safetyDataCoverage === 'number' ? Math.round(route.safetyDataCoverage * 100)+'%' : 'Unavailable'} • Evidence confidence: {typeof route.confidenceScore === 'number' ? route.confidenceScore+'%' : 'Unavailable'}
            </p>
          </div>
        </div>

        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 hidden sm:block">
          Dynamic Context
        </span>
      </div>

      <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium space-y-1.5">
        {route.warnings && route.warnings.map((w, idx) => (
          <p key={idx}>{w}</p>
        ))}
      </div>

      {jc?.currentRoad?.factors?.length ? <details className="text-xs text-slate-600 dark:text-slate-300"><summary className="cursor-pointer font-semibold">Evidence sources and limitations</summary>{jc.currentRoad.factors.map((factor,i)=><p key={i} className="mt-2"><strong>{factor.name}:</strong> {factor.description}</p>)}</details> : null}
      {jc && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <SegmentCard title="Current Road" segment={jc.currentRoad} icon={Navigation} />
          <SegmentCard title="Upcoming Segment" segment={jc.upcomingRoad} icon={Activity} />
          <SegmentCard title="Remaining Route" segment={jc.remainingRoute} icon={Map} />
        </div>
      )}
    </div>
  );
};
