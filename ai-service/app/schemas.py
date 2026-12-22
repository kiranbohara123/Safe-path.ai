from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class Coordinates(BaseModel):
    lat: float
    lng: float

class RouteRequest(BaseModel):
    origin: Coordinates
    destination: Coordinates
    mode: str = "walking" # 'walking', 'driving', 'transit'
    preferences: Optional[dict] = None

# --- Safety Models ---

class SafetyConfidence(BaseModel):
    score: float
    factors: List[str]

class SafetyExplanation(BaseModel):
    summary: str
    contributingFactors: List[dict] # list of { factor: str, impact: str, description: str }

class SafetyPrediction(BaseModel):
    overallSafetyScore: int
    riskLevel: str
    confidence: SafetyConfidence
    explanation: SafetyExplanation

# --- Crime Models ---

class CrimeProbabilities(BaseModel):
    theft: float
    harassment: float
    assault: float

class CrimePrediction(BaseModel):
    probabilities: CrimeProbabilities
    overallRisk: int
    confidence: SafetyConfidence
    explanation: SafetyExplanation

# --- Route Models ---

class RecommendedRoute(BaseModel):
    path: List[Coordinates]
    safetyScore: int
    estimatedTime: int
    isSafest: bool = False
    isFastest: bool = False

class RouteRecommendation(BaseModel):
    recommendedRoutes: List[RecommendedRoute]
    explanation: SafetyExplanation
