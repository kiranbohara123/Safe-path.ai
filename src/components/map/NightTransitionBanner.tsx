import React, { useMemo } from 'react';
import { Moon, Sun, Sunset, Sunrise, Sparkles } from 'lucide-react';
import type { IJourneyContextV2 } from '../../types';

interface NightTransitionBannerProps {
  journeyContext: IJourneyContextV2 | null | undefined;
}

export const NightTransitionBanner: React.FC<NightTransitionBannerProps> = ({ journeyContext }) => {
  const currentContext = journeyContext?.currentRoad?.nightSafetyContext;
  const upcomingContext = journeyContext?.upcomingRoad?.nightSafetyContext;

  const transitionInfo = currentContext?.transitionInfo || upcomingContext?.transitionInfo;

  const formattedEta = useMemo(() => {
    if (!transitionInfo?.estimatedTimeUntilTransitionMs) return null;
    const ms = transitionInfo.estimatedTimeUntilTransitionMs;
    if (ms <= 0) return null;
    const mins = Math.max(1, Math.round(ms / 60000));
    return `in ${mins} min`;
  }, [transitionInfo]);

  const displayState = useMemo(() => {
    if (!currentContext) return null;

    const current = currentContext.temporalState;
    const upcoming = upcomingContext?.temporalState;

    if (current === 'DAY') {
      if (upcoming === 'TRANSITION' || upcoming === 'NIGHT') {
        return {
          id: 'entering_night',
          title: 'Entering Night Mode',
          subtitle: `Safety features automatically optimizing for dusk ${formattedEta ? `(${formattedEta})` : ''}.`,
          icon: <Sunset className="w-5 h-5 text-indigo-300" />,
          style: 'from-blue-900/40 to-indigo-900/60 border-indigo-500/30'
        };
      }
      return null;
    }

    if (current === 'TRANSITION') {
      return {
        id: 'transition',
        title: 'Temporal Transition Active',
        subtitle: `Dynamic routing enabled. Preferring well-lit paths ${formattedEta ? `(${formattedEta})` : ''}.`,
        icon: <Sunset className="w-5 h-5 text-amber-300" />,
        style: 'from-amber-900/40 to-orange-900/60 border-amber-500/30'
      };
    }

    if (current === 'NIGHT') {
      if (upcoming === 'DAY' || upcoming === 'TRANSITION') {
        return {
          id: 'leaving_night',
          title: 'Approaching Dawn',
          subtitle: `Returning to standard daytime safety parameters ${formattedEta ? `(${formattedEta})` : ''}.`,
          icon: <Sunrise className="w-5 h-5 text-yellow-300" />,
          style: 'from-indigo-900/40 to-blue-900/60 border-blue-500/30'
        };
      }
      
      return {
        id: 'night',
        title: 'Night Safety Active',
        subtitle: 'Route optimized for visibility and populated areas.',
        icon: <Moon className="w-5 h-5 text-indigo-400" />,
        style: 'from-slate-900/80 to-indigo-950/90 border-indigo-500/20'
      };
    }

    return null;
  }, [currentContext, upcomingContext, formattedEta]);

  if (!displayState) return null;

  return (
    <div className="absolute top-24 left-1/2 -translate-x-1/2 w-11/12 max-w-md z-[60] pointer-events-none animate-in fade-in slide-in-from-top-4 duration-700 ease-out">
      <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-r ${displayState.style} backdrop-blur-xl shadow-2xl p-4 flex items-center gap-4 transition-all duration-1000`}>
        {/* Subtle premium glow effect */}
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
        <div className="absolute -inset-1 bg-gradient-to-r from-transparent via-white/10 to-transparent blur-md pointer-events-none animate-[shimmer_3s_infinite]" />
        
        <div className="relative z-10 flex items-center justify-center w-10 h-10 rounded-full bg-black/30 border border-white/10 shrink-0 shadow-inner">
          {displayState.icon}
        </div>
        
        <div className="relative z-10 flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-white tracking-wide font-outfit uppercase">
              {displayState.title}
            </h4>
            {displayState.id === 'transition' && (
              <Sparkles className="w-3 h-3 text-amber-400" />
            )}
          </div>
          <p className="text-xs text-white/70 mt-0.5 leading-snug font-medium">
            {displayState.subtitle}
          </p>
        </div>
      </div>
    </div>
  );
};
