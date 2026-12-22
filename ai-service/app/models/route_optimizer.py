import random
from app.schemas import RouteRequest, RouteRecommendation, RecommendedRoute, Coordinates, SafetyExplanation

class RouteOptimizer:
    def recommend(self, request: RouteRequest) -> RouteRecommendation:
        """
        Mock implementation of route optimization.
        Generates 2 synthetic routes (a 'fastest' and a 'safest').
        """
        
        # In reality, this would use a routing engine (like OSRM or Google Maps)
        # to fetch real paths, and then score each path using our SafetyPredictor.
        
        # Route 1: Fastest
        fastest_route = RecommendedRoute(
            path=[request.origin, Coordinates(lat=request.origin.lat + 0.001, lng=request.origin.lng + 0.001), request.destination],
            safetyScore=random.randint(40, 70),
            estimatedTime=12,
            isSafest=False,
            isFastest=True
        )

        # Route 2: Safest (takes longer, but much safer)
        safest_route = RecommendedRoute(
            path=[request.origin, Coordinates(lat=request.origin.lat - 0.002, lng=request.origin.lng + 0.003), request.destination],
            safetyScore=random.randint(80, 99),
            estimatedTime=18,
            isSafest=True,
            isFastest=False
        )

        return RouteRecommendation(
            recommendedRoutes=[safest_route, fastest_route],
            explanation=SafetyExplanation(
                summary="Generated optimized routes prioritizing both safety and speed.",
                contributingFactors=[
                    {"factor": "Route Alternatives", "impact": "positive", "description": "Provided a safer alternative to the fastest path."}
                ]
            )
        )
