import { RuleBasedSafetyPredictor as SafetyEngine } from '../../safety.engine';

describe('Predictive Safety Engine Tests', () => {
  it('Should correctly assess predictive safety context for upcoming segments', async () => {
    const engine = new SafetyEngine();
    
    const mockRoute: [number, number][] = [
      [40.7128, -74.0060],
      [40.7132, -74.0060],
      [40.7200, -74.0060]
    ];

    jest.spyOn(engine, 'analyzeLocation').mockResolvedValue({
      safetyScore: 80,
      riskLevel: 'low',
      confidenceScore: 90,
      dataStatus: 'SUFFICIENT_DATA',
      explainableAnalysis: ['Test'],
      factors: [],
      timestamp: new Date()
    });

    const result = await engine.analyzeRoute(mockRoute, { timeOfDay: new Date() });
    
    expect(result.explainableAnalysis.length).toBeGreaterThan(0);
    expect(result.segments.length).toBeGreaterThan(0);
  });

  it('Should adjust scores based on time_shift scenario', async () => {
    const engine = new SafetyEngine();
    
    const mockRoute: [number, number][] = [
      [40.7128, -74.0060],
      [40.7132, -74.0060]
    ];

    jest.spyOn(engine, 'analyzeLocation').mockImplementation(async (lat, lng, opts) => {
      const isNight = opts?.timeOfDay && opts.timeOfDay.getHours() >= 22;
      return {
        safetyScore: isNight ? 40 : 80,
        riskLevel: isNight ? 'high' : 'low',
        confidenceScore: 90,
        dataStatus: 'SUFFICIENT_DATA',
        explainableAnalysis: [],
        factors: [],
        timestamp: new Date()
      };
    });

    const resultDay = await engine.analyzeRoute(mockRoute, { timeOfDay: new Date(new Date().setHours(12, 0, 0, 0)) });
    const resultNight = await engine.analyzeRoute(mockRoute, { timeOfDay: new Date(new Date().setHours(23, 0, 0, 0)) });

    expect(resultDay.safetyScore).toBeGreaterThanOrEqual(resultNight.safetyScore!);
  });

  it('Should handle null confidence and coverage securely', async () => {
    const engine = new SafetyEngine();
    
    const mockRoute: [number, number][] = [
      [40.7128, -74.0060],
      [40.7132, -74.0060]
    ];

    jest.spyOn(engine, 'analyzeLocation').mockResolvedValue({
      safetyScore: null,
      riskLevel: 'unknown',
      confidenceScore: null,
      dataStatus: 'UNAVAILABLE',
      explainableAnalysis: [],
      factors: [],
      timestamp: new Date()
    });

    const result = await engine.analyzeRoute(mockRoute, { timeOfDay: new Date() });
    expect(result.safetyScore).toBeNull();
    expect(result.confidenceScore).toBeNull();
  });
});
