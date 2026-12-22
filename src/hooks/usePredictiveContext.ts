import { useState, useEffect, useRef } from 'react';
import type { IPredictiveContextItem, IJourneyContextV2 } from '../types';

export const usePredictiveContext = (journeyContext?: IJourneyContextV2 | null, segmentIndex: number = 0) => {
  const [activeAlerts, setActiveAlerts] = useState<IPredictiveContextItem[]>([]);
  const [authoritativeContext, setAuthoritativeContext] = useState<IJourneyContextV2 | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!journeyContext?.segments?.length) {
      setActiveAlerts([]);
      setAuthoritativeContext(null);
      return;
    }

    const fetchProgress = async () => {
      // Abort any in-flight request to ensure strict RACE PROTECTION
      if (activeRequest.current) {
        activeRequest.current.abort();
      }
      const abortController = new AbortController();
      activeRequest.current = abortController;

      try {
        const segments = journeyContext.segments || [];
        const response = await fetch('/api/v1/navigation/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ segments, segmentIndex }),
          signal: abortController.signal
        });

        if (!response.ok) {
          throw new Error('Failed to fetch authoritative progression');
        }

        const data = await response.json();
        const serverProgress = data.data;

        const updatedContext: IJourneyContextV2 = {
          ...journeyContext,
          currentRoad: serverProgress.current,
          upcomingRoad: serverProgress.upcoming,
          remainingRoute: serverProgress.remaining,
        };

        setAuthoritativeContext(updatedContext);

        // Optional filtering of active alerts based on distance
        const active = (journeyContext.predictiveContext || []).filter(
          item => item.distanceAheadMeters < 2000
        );
        
        // Sort by priority and distance
        const sorted = active.sort((a, b) => {
          const priorityMap = { high: 3, medium: 2, low: 1 };
          if (priorityMap[a.priority] !== priorityMap[b.priority]) {
            return priorityMap[b.priority] - priorityMap[a.priority];
          }
          return a.distanceAheadMeters - b.distanceAheadMeters;
        });

        setActiveAlerts(sorted);

      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Progress fetch failed:', err);
        }
      }
    };

    fetchProgress();

    return () => {
      if (activeRequest.current) {
        activeRequest.current.abort();
      }
    };
  }, [journeyContext, segmentIndex]);

  return { activeAlerts, authoritativeContext };
};
