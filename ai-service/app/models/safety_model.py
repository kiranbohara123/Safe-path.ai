import random
from app.schemas import RouteRequest, SafetyPrediction, SafetyConfidence, SafetyExplanation
from datetime import datetime

class SafetyPredictor:
    def predict(self, route: RouteRequest, timeOfDay: datetime = None) -> SafetyPrediction:
        """
        Mock implementation of safety prediction.
        Returns lower safety scores late at night.
        """
        hour = timeOfDay.hour if timeOfDay else datetime.now().hour
        
        # Simple heuristic: safer during the day, riskier at night
        if 6 <= hour <= 18:
            base_score = random.randint(70, 95)
            risk_level = "low"
            impact = "positive"
            desc = "Daylight hours generally have lower reported incident rates."
        elif 18 < hour <= 22:
            base_score = random.randint(50, 75)
            risk_level = "moderate"
            impact = "neutral"
            desc = "Evening hours see a moderate increase in risk factors."
        else:
            base_score = random.randint(30, 60)
            risk_level = "high" if base_score < 40 else "moderate"
            impact = "negative"
            desc = "Late night hours statistically show higher risk levels."

        return SafetyPrediction(
            overallSafetyScore=base_score,
            riskLevel=risk_level,
            confidence=SafetyConfidence(
                score=0.85,
                factors=["time_of_day_analysis", "historical_crime_data"]
            ),
            explanation=SafetyExplanation(
                summary=f"Safety score calculated primarily based on time of day ({hour}:00).",
                contributingFactors=[
                    {"factor": "Time of Day", "impact": impact, "description": desc},
                    {"factor": "Route Visibility", "impact": "neutral", "description": "Average street lighting predicted."}
                ]
            )
        )
