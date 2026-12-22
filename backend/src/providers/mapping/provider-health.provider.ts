class ProviderHealthTracker {
  private healthData: Map<string, { failures: number; successes: number; lastChecked: Date }> = new Map();

  recordFailure(providerId: string): void {
    const data = this.healthData.get(providerId) || { failures: 0, successes: 0, lastChecked: new Date() };
    data.failures += 1;
    data.lastChecked = new Date();
    this.healthData.set(providerId, data);
  }

  recordSuccess(providerId: string): void {
    const data = this.healthData.get(providerId) || { failures: 0, successes: 0, lastChecked: new Date() };
    data.successes += 1;
    // Decay failures slightly on success if we want a sliding window, or just track it
    if (data.failures > 0) data.failures -= 1;
    data.lastChecked = new Date();
    this.healthData.set(providerId, data);
  }

  getHealth(providerId: string): { status: 'healthy' | 'degraded' | 'down'; failureCount: number } {
    const data = this.healthData.get(providerId);
    if (!data) return { status: 'healthy', failureCount: 0 };
    
    // threshold from env could be used here
    if (data.failures > 10) return { status: 'down', failureCount: data.failures };
    if (data.failures > 3) return { status: 'degraded', failureCount: data.failures };
    return { status: 'healthy', failureCount: data.failures };
  }
}

// Singleton for local telemetry. If distributed health is needed, replace this.
export const ProviderHealthProvider = new ProviderHealthTracker();
