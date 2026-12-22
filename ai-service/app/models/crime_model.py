import random
from app.schemas import Coordinates, CrimePrediction, CrimeProbabilities, SafetyConfidence, SafetyExplanation

class CrimePredictor:
    def predict(self, location: Coordinates, radiusMeters: int) -> CrimePrediction:
        """
        Mock implementation of crime prediction.
        Returns probabilistic synthetic data based on random seeds.
        """
        # In a real model, we would query a spatial database for historical crimes within radiusMeters.
        # Here we just generate random plausible probabilities.
        
        theft_prob = round(random.uniform(0.05, 0.30), 3)
        harassment_prob = round(random.uniform(0.02, 0.15), 3)
        assault_prob = round(random.uniform(0.01, 0.08), 3)
        
        overall_risk = int((theft_prob + harassment_prob + assault_prob) * 100)
        overall_risk = min(overall_risk, 100) # cap at 100

        return CrimePrediction(
            probabilities=CrimeProbabilities(
                theft=theft_prob,
                harassment=harassment_prob,
                assault=assault_prob
            ),
            overallRisk=overall_risk,
            confidence=SafetyConfidence(
                score=0.75,
                factors=["spatial_density_analysis", "recent_reports_weighting"]
            ),
            explanation=SafetyExplanation(
                summary=f"Crime risk calculated for a {radiusMeters}m radius.",
                contributingFactors=[
                    {"factor": "Historical Density", "impact": "negative" if overall_risk > 30 else "positive", "description": "Based on synthetic historical reports in this area."}
                ]
            )
        )
