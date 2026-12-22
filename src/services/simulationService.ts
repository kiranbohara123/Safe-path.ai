import type { SimulationResponse } from '../types';

const API_URL = '/api/v1';

class SimulationService {
  private activeRequest: AbortController | null = null;
  cancel() { this.activeRequest?.abort(); this.activeRequest=null; }

  async simulateScenario(
    sourceLat: number,
    sourceLng: number,
    destLat: number,
    destLng: number,
    scenario: any
  ): Promise<SimulationResponse> {
    // Deduplication / Request Cancellation
    if (this.activeRequest) {
      this.activeRequest.abort();
    }
    const controller=new AbortController();
    this.activeRequest=controller;
    let timedOut=false;
    const timeout=setTimeout(()=>{timedOut=true;controller.abort();},30000);

    const token = localStorage.getItem('safepath_token');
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
        signal: controller.signal
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || 'Simulation failed');
      }

      const data = await response.json();
      if(!data?.data?.scenarioStatus)throw new Error('Simulation returned incomplete data. Please try again.');
      return data.data;
    } catch (error: any) {
      if(timedOut)throw new Error('The simulation timed out. Please retry.');
      if (error.name === 'AbortError') {
        console.log('Simulation request cancelled');
        throw error;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      if(this.activeRequest===controller)this.activeRequest = null;
    }
  }

  async applySimulation(simulationId: string, fingerprint: string, baselineRouteId: string): Promise<any> {
    const token = localStorage.getItem('safepath_token');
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
