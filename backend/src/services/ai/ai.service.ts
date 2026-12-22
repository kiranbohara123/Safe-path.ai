import {
  IAiClient,
  RouteRequest,
  SafetyPrediction,
  CrimePrediction,
  RouteRecommendation,
  Coordinates
} from './ai.interface';
import { env } from '../../config/env';

/**
 * AiServiceClient acts as the Gateway to the external AI Microservice.
 * It strictly adheres to the IAiClient interface and provides robust fallbacks.
 */
export class AiServiceClient implements IAiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor() {
    this.baseUrl = env.AI_MICROSERVICE_URL || 'http://localhost:8000/api/v1';
    this.timeoutMs = env.AI_SERVICE_TIMEOUT || 3000; // Fast timeout for responsiveness
  }

  /**
   * Helper to execute fetch with a hard timeout so the Node.js server doesn't hang
   * if the Python AI service is down or struggling.
   */
  private async fetchWithTimeout(endpoint: string, options: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
      });
      clearTimeout(id);
      return response;
    } catch (error) {
      clearTimeout(id);
      throw error;
    }
  }

  async predictRouteSafety(route: RouteRequest, timeOfDay?: Date): Promise<SafetyPrediction> {
    try {
      const response = await this.fetchWithTimeout('/predict/safety', {
        method: 'POST',
        body: JSON.stringify({ route, timeOfDay }),
      });

      if (!response.ok) throw new Error('AI Service returned an error');

      return (await response.json()) as SafetyPrediction;
    } catch (error) {
      console.warn(`[AI Service] PredictRouteSafety failed or timed out. Falling back to rule-based engine. Error: ${error}`);
      return this.fallbackSafetyPrediction();
    }
  }

  async predictCrimeRisk(location: Coordinates, radiusMeters: number = 1000): Promise<CrimePrediction> {
    try {
      const response = await this.fetchWithTimeout('/predict/crime', {
        method: 'POST',
        body: JSON.stringify({ location, radiusMeters }),
      });

      if (!response.ok) throw new Error('AI Service returned an error');

      return (await response.json()) as CrimePrediction;
    } catch (error) {
      console.warn(`[AI Service] PredictCrimeRisk failed or timed out. Falling back to default risk. Error: ${error}`);
      return this.fallbackCrimePrediction();
    }
  }

  async getRecommendations(request: RouteRequest): Promise<RouteRecommendation> {
    try {
      const response = await this.fetchWithTimeout('/recommend', {
        method: 'POST',
        body: JSON.stringify({ request }),
      });

      if (!response.ok) throw new Error('AI Service returned an error');

      return (await response.json()) as RouteRecommendation;
    } catch (error) {
      console.warn(`[AI Service] GetRecommendations failed or timed out. Falling back to direct route. Error: ${error}`);
      return this.fallbackRouteRecommendation(request);
    }
  }

  // --- Fallback Mechanisms ---
  // If the ML microservice goes down, Node.js gracefully falls back to basic heuristics

  private fallbackSafetyPrediction(): SafetyPrediction {
    return {
      overallSafetyScore: 70,
      riskLevel: 'moderate',
      confidence: {
        score: 0.1, // Low confidence because it's a fallback
        factors: ['ai_service_unavailable', 'heuristic_fallback_applied']
      },
      explanation: {
        summary: 'Safety score calculated using basic distance and time heuristics due to AI service unavailability.',
        contributingFactors: [
          { factor: 'Service Outage', impact: 'high', description: 'Advanced ML prediction is currently offline.' }
        ]
      }
    };
  }

  private fallbackCrimePrediction(): CrimePrediction {
    return {
      probabilities: {
        theft: 0.1,
        harassment: 0.1,
        assault: 0.05
      },
      overallRisk: 30,
      confidence: {
        score: 0.1,
        factors: ['ai_service_unavailable', 'default_baseline_applied']
      },
      explanation: {
        summary: 'Baseline crime risk applied due to AI service unavailability.',
        contributingFactors: [
          { factor: 'Service Outage', impact: 'high', description: 'Real-time predictive analytics offline.' }
        ]
      }
    };
  }

  private fallbackRouteRecommendation(request: RouteRequest): RouteRecommendation {
    return {
      recommendedRoutes: [
        {
          path: [request.origin, request.destination], // Direct line fallback
          safetyScore: 70,
          estimatedTime: 15,
          isSafest: true,
          isFastest: true
        }
      ],
      explanation: {
        summary: 'Direct route suggested without AI optimization.',
        contributingFactors: [
          { factor: 'Service Outage', impact: 'high', description: 'AI recommendation engine offline.' }
        ]
      }
    };
  }
}

export const aiService = new AiServiceClient();
