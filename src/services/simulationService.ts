import type { SimulationResponse } from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

class SimulationService {
  private activeRequest: AbortController | null = null;
  private pendingSimulationScenario: any = null;

  async simulateScenario(
    sourceLat: number,
    sourceLng: number,
    destLat: number,
    destLng: number,
    scenario: any
  ): Promise<SimulationResponse> {
    // Deduplication / Request Cancellation
    if (this.activeRequest) {
      this.activeRequest.abort('New simulation request initiated.');
    }
    this.activeRequest = new AbortController();
    
    // Store pending to detect actual changes (optional deduplication)
    this.pendingSimulationScenario = scenario;

    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_URL}/navigation/simulate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          sourceLat,
          sourceLng,
          destLat,
          destLng,
          scenario
        }),
        signal: this.activeRequest.signal
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || 'Simulation failed');
      }

      const data = await response.json();
      return data.data;
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('Simulation request cancelled');
        throw error;
      }
      throw error;
    } finally {
      this.activeRequest = null;
    }
  }

  async applySimulation(simulationId: string, fingerprint: string, baselineRouteId: string): Promise<any> {
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/navigation/simulate/apply`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        simulationId,
        fingerprint,
        baselineRouteId
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.message || 'Failed to apply simulation');
    }

    return await response.json();
  }
}

export const simulationService = new SimulationService();
