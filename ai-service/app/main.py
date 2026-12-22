import os
from fastapi import FastAPI, Body, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datetime import datetime

from app.schemas import (
    RouteRequest, SafetyPrediction, 
    Coordinates, CrimePrediction, RouteRecommendation
)
from app.models.safety_model import SafetyPredictor
from app.models.crime_model import CrimePredictor
from app.models.route_optimizer import RouteOptimizer

private = os.getenv("SAFEPATH_PRIVATE_AI") == "1"
app = FastAPI(
    openapi_url=None if private else "/openapi.json",
    title="SafePath AI Microservice",
    description="Machine Learning backend for predicting route safety and crime risk.",
    version="1.0.0"
)

if not private:
    app.add_middleware(
        CORSMiddleware, allow_origins=["*"], allow_credentials=True,
        allow_methods=["*"], allow_headers=["*"],
    )

# Initialize models
safety_predictor = SafetyPredictor()
crime_predictor = CrimePredictor()
route_optimizer = RouteOptimizer()

# --- Request Wrappers ---

class SafetyPredictRequest(BaseModel):
    route: RouteRequest
    timeOfDay: datetime | None = None

class CrimePredictRequest(BaseModel):
    location: Coordinates
    radiusMeters: int = 1000

class RecommendRequest(BaseModel):
    request: RouteRequest

# --- Endpoints ---

@app.get("/")
def health_check():
    return {"status": "ok", "service": "ai-microservice"}

@app.post("/api/v1/predict/safety", response_model=SafetyPrediction)
def predict_safety(payload: SafetyPredictRequest = Body(...)):
    try:
        prediction = safety_predictor.predict(payload.route, payload.timeOfDay)
        return prediction
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/predict/crime", response_model=CrimePrediction)
def predict_crime(payload: CrimePredictRequest = Body(...)):
    try:
        prediction = crime_predictor.predict(payload.location, payload.radiusMeters)
        return prediction
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/recommend", response_model=RouteRecommendation)
def recommend_route(payload: RecommendRequest = Body(...)):
    try:
        recommendation = route_optimizer.recommend(payload.request)
        return recommendation
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
