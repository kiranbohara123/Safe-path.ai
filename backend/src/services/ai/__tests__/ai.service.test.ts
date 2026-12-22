import { aiService } from '../ai.service';
import { RouteRequest, Coordinates } from '../ai.interface';

// Mock the global fetch function
const originalFetch = global.fetch;

describe('AI Service Client', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  const mockOrigin: Coordinates = { lat: 37.7749, lng: -122.4194 };
  const mockDestination: Coordinates = { lat: 37.7849, lng: -122.4094 };
  const mockRouteRequest: RouteRequest = { origin: mockOrigin, destination: mockDestination };

  it('should return a safety prediction successfully when AI service is online', async () => {
    const mockSuccessResponse = {
      overallSafetyScore: 85,
      riskLevel: 'low',
      confidence: { score: 0.9, factors: ['high_data_density'] },
      explanation: {
        summary: 'Safe route',
        contributingFactors: []
      }
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue(mockSuccessResponse)
    } as any);

    const result = await aiService.predictRouteSafety(mockRouteRequest);

    expect(result.overallSafetyScore).toBe(85);
    expect(result.confidence.score).toBe(0.9);
  });

  it('should fallback to rule-based engine when AI service is offline or throws an error', async () => {
    // Simulate network error
    global.fetch = jest.fn().mockRejectedValue(new Error('Connection refused'));

    const result = await aiService.predictRouteSafety(mockRouteRequest);

    expect(result.overallSafetyScore).toBe(70);
    expect(result.confidence.factors).toContain('ai_service_unavailable');
    expect(result.explanation.summary).toContain('heuristic');
  });

  it('should fallback for crime prediction when AI service times out', async () => {
    // Simulate response error (e.g. 500)
    global.fetch = jest.fn().mockResolvedValue({
      ok: false
    } as any);

    const result = await aiService.predictCrimeRisk(mockOrigin);

    expect(result.overallRisk).toBe(30);
    expect(result.confidence.factors).toContain('ai_service_unavailable');
  });

  it('should fallback for route recommendation', async () => {
    // Simulate network error
    global.fetch = jest.fn().mockRejectedValue(new Error('Connection refused'));

    const result = await aiService.getRecommendations(mockRouteRequest);

    expect(result.recommendedRoutes).toHaveLength(1);
    expect(result.recommendedRoutes[0].path[0]).toEqual(mockOrigin);
    expect(result.explanation.contributingFactors[0].factor).toBe('Service Outage');
  });
});
