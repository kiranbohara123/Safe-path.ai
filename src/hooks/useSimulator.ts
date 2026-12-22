import { useState, useCallback, useRef } from 'react';
import { simulationService } from '../services/simulationService';
import type { SimulationResponse } from '../types';

export const useSimulator = () => {
  const [simulationData, setSimulationData] = useState<SimulationResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  
  // Monotonically increasing request ID to prevent race conditions
  const requestCounter = useRef(0);

  const simulate = useCallback(async (
    sourceLat: number,
    sourceLng: number,
    destLat: number,
    destLng: number,
    scenario: any
  ) => {
    const currentRequestId = ++requestCounter.current;
    
    setIsLoading(true);
    setError(null);
    setSimulationData(null);
    try {
      const data = await simulationService.simulateScenario(
        sourceLat, sourceLng, destLat, destLng, scenario
      );
      
      // Strict Race Condition check
      if (currentRequestId === requestCounter.current) {
        setSimulationData(data);
        setIsLoading(false);
      }
      return data;
    } catch (err: any) {
      if (currentRequestId === requestCounter.current) {
        if (err.name === 'AbortError') {
          // Cancelled by a newer request, handled by the new request ID usually
          setIsLoading(false);
          return null;
        }
        setError(err instanceof Error ? err : new Error(err.message || 'Simulation failed'));
        setIsLoading(false);
      }
      throw err;
    }
  }, []);

  const [isStale, setIsStale] = useState<boolean>(false);

  const applySimulation = useCallback(async () => {
    if (!simulationData?.simulationId) return false;
    setIsLoading(true);
    setError(null);
    setIsStale(false);
    try {
      const { simulationId, fingerprint: simulationFingerprint, baseline } = simulationData as any;
      const baselineRouteId = baseline?.routeId;
      
      const res = await simulationService.applySimulation(simulationId, simulationFingerprint, baselineRouteId);
      return true; // Applied successfully
    } catch (err: any) {
      if (err.message === 'STALE_SIMULATION' || err.message === 'NOT_FOUND') {
        setIsStale(true);
        return false;
      }
      setError(err instanceof Error ? err : new Error(err.message || 'Failed to apply simulation'));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [simulationData]);

  const reset = useCallback(() => {
    requestCounter.current++;
    simulationService.cancel();
    setSimulationData(null);
    setError(null);
    setIsLoading(false);
    setIsStale(false);
  }, []);

  return {
    simulationData,
    isLoading,
    error,
    isStale,
    simulate,
    applySimulation,
    reset
  };
};
