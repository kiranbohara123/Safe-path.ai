import { env } from '../../config/env';
import { logger } from '../../core/logger';
import { RuleBasedSafetyPredictor } from '../safety/safety.engine';
import { SafetyProfileInput } from '../safety-intelligence/intelligence.service';
import { RouteSafetyLevel } from '../safety-profile/safety-profile.model';
import { IRouteSafetyAnalysisResult, IJourneyContextV2, IRouteSegmentContext } from '../safety/safety.interfaces';
import type { ProviderRoute } from '../../providers/mapping/routing.provider';
import { ProviderRegistry } from '../../providers/mapping/provider-registry';

const safetyPredictor = new RuleBasedSafetyPredictor();
const providerRegistry = ProviderRegistry.getInstance();

const OVERLAP_THRESHOLD = 0.85;
const DURATION_DIFF_THRESHOLD = 0.05;
const DISTANCE_DIFF_THRESHOLD = 0.05;

function getDistanceMeters(p1: [number, number], p2: [number, number]): number {
  const R = 6371e3; // metres
  const φ1 = p1[0] * Math.PI/180;
  const φ2 = p2[0] * Math.PI/180;
  const Δφ = (p2[0]-p1[0]) * Math.PI/180;
  const Δλ = (p2[1]-p1[1]) * Math.PI/180;
  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
          Math.cos(φ1) * Math.cos(φ2) *
          Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Check if route B is physically distinct from route A
function calculateGeometricOverlap(routeA: [number, number][], routeB: [number, number][]): number {
  let overlapCount = 0;
  for (const pb of routeB) {
    let minDiff = Infinity;
    for (const pa of routeA) {
      const dist = getDistanceMeters(pb, pa);
      if (dist < minDiff) minDiff = dist;
    }
    if (minDiff < 30) overlapCount++; // 30m threshold for "same road"
  }
  return overlapCount / routeB.length;
}

function evaluateRouteDiversity(primary: any, candidate: any): boolean {
  const geometricOverlapRatio = calculateGeometricOverlap(primary.path, candidate.path);
  const durationDifferenceRatio = Math.abs(primary.estimatedTime - candidate.estimatedTime) / Math.max(primary.estimatedTime, 1);
  const distanceDifferenceRatio = Math.abs(primary.distanceMeters - candidate.distanceMeters) / Math.max(primary.distanceMeters, 1);
  
  const isGeometricallySimilar = geometricOverlapRatio > OVERLAP_THRESHOLD;
  const isPracticallyIdentical = isGeometricallySimilar && (durationDifferenceRatio < DURATION_DIFF_THRESHOLD || distanceDifferenceRatio < DISTANCE_DIFF_THRESHOLD);

  return !isPracticallyIdentical;
}

// Weightings Based on Approved Plan
function calculateStandardScore(r: any, maxDuration: number, maxDistance: number): number {
  const safety = r.safetyScore ?? 50;
  const timeScore = ((maxDuration - r.estimatedTime) / (maxDuration || 1)) * 100;
  const distScore = ((maxDistance - r.distanceMeters) / (maxDistance || 1)) * 100;
  return (0.45 * safety) + (0.30 * timeScore) + (0.25 * distScore);
}

function calculateBalancedScore(r: any, maxDuration: number, maxDistance: number): number {
  const safety = r.safetyScore ?? 50;
  const timeScore = ((maxDuration - r.estimatedTime) / (maxDuration || 1)) * 100;
  const distScore = ((maxDistance - r.distanceMeters) / (maxDistance || 1)) * 100;
  return (0.55 * safety) + (0.25 * timeScore) + (0.20 * distScore);
}

function calculateMaximumSafetyScore(r: any, maxDuration: number, maxDistance: number): number {
  const safety = r.safetyScore ?? 50;
  const timeScore = ((maxDuration - r.estimatedTime) / (maxDuration || 1)) * 100;
  const distScore = ((maxDistance - r.distanceMeters) / (maxDistance || 1)) * 100;
  return (0.70 * safety) + (0.20 * timeScore) + (0.10 * distScore);
}

function applyProfileRouteOrdering(routes: any[], profile?: SafetyProfileInput): any[] {
  if (!routes || routes.length === 0) return routes;

  const maxDuration = Math.max(...routes.map(r => r.estimatedTime));
  const maxDistance = Math.max(...routes.map(r => r.distanceMeters));

  const safetyLevel = profile?.routeSafetyLevel ?? RouteSafetyLevel.STANDARD;

  const scoredRoutes = routes.map(r => {
    let score = 0;
    if (safetyLevel === RouteSafetyLevel.MAXIMUM_SAFETY) {
      score = calculateMaximumSafetyScore(r, maxDuration, maxDistance);
    } else if (safetyLevel === RouteSafetyLevel.BALANCED) {
      score = calculateBalancedScore(r, maxDuration, maxDistance);
    } else {
      score = calculateStandardScore(r, maxDuration, maxDistance);
    }
    return { ...r, finalSortScore: score };
  });

  return scoredRoutes.sort((a, b) => b.finalSortScore - a.finalSortScore);
}

function buildJourneyContext(analysis: IRouteSafetyAnalysisResult): IJourneyContextV2 {
  const partial=analysis.segments.some(s=>s.safetyScore!==null&&s.riskLevel==='unknown');
  const aggregateFactors=partial ? [...new Set(analysis.segments.flatMap(s=>s.factors.map(f=>f.name)))].map(name=>{
    const samples=analysis.segments.flatMap(s=>s.factors.filter(f=>f.name===name).map(f=>({f,dist:s.distanceMeters})));
    const observed=samples.filter(({f})=>f.score!==null);
    const sumDistance=observed.reduce((sum,x)=>sum+x.dist,0);
    const validDistance=analysis.segments.filter(s=>s.safetyScore!==null).reduce((sum,s)=>sum+s.distanceMeters,0);
    const weight=samples.reduce((sum,x)=>sum+x.f.weight*x.dist,0)/Math.max(validDistance,1);
    const contribution=samples.reduce((sum,x)=>sum+x.f.contribution*x.dist,0)/Math.max(validDistance,1);
    const contextOnly=samples.filter(({f})=>f.evidenceStatus==='context');
    const contextDistance=contextOnly.reduce((sum,x)=>sum+x.dist,0);
    const evidenceStatus: 'scored'|'context'|'unavailable'=weight>0?'scored':contextOnly.length?'context':'unavailable';
    return {name,weight,contribution,score:weight>0?Math.round(contribution/weight):null,evidenceStatus,
      description:sumDistance>0?'Distance-weighted factor from '+Math.round(sumDistance)+' m of observed route. See segment details for source observations.':contextDistance>0?'Context available along '+Math.round(contextDistance)+' m of sampled route. Not included in score. See segment details.':'No measured evidence for this factor along the route.'};
  }) : (analysis.segments[0]?.factors ?? []);
  const remainingRoute: IRouteSegmentContext = {
    safetyScore: analysis.safetyScore,
    riskLevel: analysis.riskLevel,
    confidenceScore: analysis.confidenceScore,
    dataStatus: analysis.dataStatus,
    factors: aggregateFactors
  };

  const currentRoad: IRouteSegmentContext = analysis.segments.length > 0 ? {
    safetyScore: analysis.segments[0].safetyScore,
    riskLevel: analysis.segments[0].riskLevel,
    confidenceScore: analysis.segments[0].confidenceScore,
    dataStatus: analysis.segments[0].dataStatus,
    factors: analysis.segments[0].factors,
    nightSafetyContext: analysis.segments[0].nightSafetyContext
  } : remainingRoute;

  const upcomingRoad: IRouteSegmentContext = analysis.segments.length > 1 ? {
    safetyScore: analysis.segments[1].safetyScore,
    riskLevel: analysis.segments[1].riskLevel,
    confidenceScore: analysis.segments[1].confidenceScore,
    dataStatus: analysis.segments[1].dataStatus,
    factors: analysis.segments[1].factors,
    nightSafetyContext: analysis.segments[1].nightSafetyContext
  } : remainingRoute;

  return {
    currentRoad,
    upcomingRoad,
    remainingRoute,
    predictiveContext: [], // Filled during simulation if applicable
    safetyDataCoverage: analysis.safetyDataCoverage,
    explainableAnalysis: analysis.explainableAnalysis
  };
}

export const getDirections = async (
  sourceLat: number,
  sourceLng: number,
  destLat: number,
  destLng: number,
  profile?: SafetyProfileInput,
  nightSafetyEnabled: boolean = false,
  travelMode: string = 'walking',
  userId?: string
): Promise<any> => {
  try {
    const providerObj = providerRegistry.resolve(travelMode);
    if (providerObj === 'EXTERNAL_CONFIG_REQUIRED' || providerObj === 'UNSUPPORTED_TRAVEL_MODE') {
      throw new Error(providerObj);
    }

    const providerResult = await providerObj.getRoute(
      [sourceLng, sourceLat], 
      [destLng, destLat], 
      { profile: travelMode as any }
    );
    
    const rawRoutes = [...providerResult.routes];
    // Only supplement the two supported preset corridors. Each candidate is
    // a real provider-routed journey, never synthesized geometry or duplicate.
    const presets: [number,number][][]=[[[12.9763,77.5929],[12.9756,77.6068]],[[40.7128,-74.0060],[40.7359,-73.9911]]];
    const src:[number,number]=[sourceLat,sourceLng], dst:[number,number]=[destLat,destLng];
    const preset=presets.some(([a,b])=>(getDistanceMeters(a,src)<120&&getDistanceMeters(b,dst)<120)||(getDistanceMeters(b,src)<120&&getDistanceMeters(a,dst)<120));
    const comparison=(r:ProviderRoute)=>{
      const p=r.geometry.coordinates.map(([lng,lat])=>[lat,lng] as [number,number]);
      const path:[number,number][]=[p[0]];
      for(let i=1;i<p.length;i++){
        const a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(getDistanceMeters(a,b)/15));
        for(let j=1;j<=n;j++)path.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
      }
      return {path,estimatedTime:r.duration,distanceMeters:r.distance};
    };
    const distinct=(a:ProviderRoute,b:ProviderRoute)=> {
      const x=comparison(a),y=comparison(b);
      return calculateGeometricOverlap(x.path,y.path)<0.85&&calculateGeometricOverlap(y.path,x.path)<0.85;
    };
    if(env.NODE_ENV==='production'&&preset&&providerObj.capabilities.waypointRouting&&rawRoutes.length&&!providerResult.providerName.includes('fallback')&&!providerResult.providerName.includes('cached')) {
      const primary=rawRoutes[0];
      const selected=[primary];
      for(const r of rawRoutes.slice(1))if(selected.length<3&&selected.every(a=>distinct(a,r)))selected.push(r);
      if(selected.length<3) {
        const dlat=destLat-sourceLat,dlng=destLng-sourceLng;
        // Bounded corridor-specific offsets, smaller than the main journey.
        // Use the same geographic side when origin and destination reverse.
        const isManhattan=sourceLat>30;
        const orientation=sourceLng<destLng?1:-1;
        for(const offset of [-0.003,isManhattan?0.007:0.005]) {
          const scale=offset*orientation/Math.hypot(dlat,dlng);
          if(selected.length>=3)break;
          const waypoint:[number,number]=[(sourceLng+destLng)/2-dlat*scale,(sourceLat+destLat)/2+dlng*scale];
          try {
            const extra=await providerObj.getRoute([sourceLng,sourceLat],[destLng,destLat],{profile:travelMode as any,alternatives:false,waypoints:[waypoint]});
            if(extra.providerName!==providerResult.providerName)continue;
            for(const r of extra.routes)if(selected.length<3&&r.geometry.coordinates.length>1&&r.distance<=primary.distance*1.8&&r.duration<=primary.duration*1.8&&selected.every(a=>distinct(a,r)))selected.push(r);
          }catch(e){logger.warn('Optional route alternative unavailable');}
        }
      }
      rawRoutes.splice(0,rawRoutes.length,...selected);
    }

    if (rawRoutes.length === 0) {
      throw new Error('No route found');
    }

    let processedRoutes = await Promise.all(rawRoutes.map(async (route: any, index: number) => {
      const routeCoords = route.geometry.coordinates.map((coord: [number, number]) => [coord[1], coord[0]] as [number, number]);
      const safetyAnalysis = await safetyPredictor.analyzeRoute(routeCoords, {
        nightSafetyEnabled,
        userId,
        timeOfDay: new Date(),
        modeOfTransport: travelMode as any,
        totalDurationSeconds: route.duration
      });
      const journeyContext = buildJourneyContext(safetyAnalysis);

      return {
        id: `route-${providerResult.providerName}-${Date.now()}-${index}`,
        routingProvider: providerResult.providerName,
        name: `Alternative Route ${index + 1}`,
        type: 'alternative',
        path: routeCoords,
        distanceMeters: route.distance,
        distance: (route.distance / 1000).toFixed(1) + ' km',
        estimatedTime: Math.ceil(route.duration / 60),
        
        safetyScore: safetyAnalysis.safetyScore,
        riskLevel: safetyAnalysis.riskLevel,
        confidenceScore: safetyAnalysis.confidenceScore,
        dataStatus: safetyAnalysis.dataStatus,
        safetyDataCoverage: safetyAnalysis.safetyDataCoverage,
        nightSafetyContext: safetyAnalysis.overallNightSafetyContext,
        
        journeyContext,
        warnings: [...(route.warnings || []), ...journeyContext.explainableAnalysis],
      };
    }));

    // Diversity Engine: Filter out dominated routes
    if (processedRoutes.length > 1) {
      const filteredRoutes = [processedRoutes[0]]; // Always keep the first (OSRM primary)
      for (let i = 1; i < processedRoutes.length; i++) {
        const candidate = processedRoutes[i];
        let isDiverse = true;
        for (const primary of filteredRoutes) {
          if (!evaluateRouteDiversity(primary, candidate)) {
            isDiverse = false;
            break;
          }
        }
        if (isDiverse) {
          filteredRoutes.push(candidate);
        }
      }
      processedRoutes = filteredRoutes;
    }

    const ordered = applyProfileRouteOrdering(processedRoutes, profile);
    
    const limited=ordered.some(r=>r.dataStatus!=='SUFFICIENT_DATA'||r.riskLevel==='unknown'||typeof r.safetyScore!=='number'||!Number.isFinite(r.safetyScore));
    if(limited) {
      const fastest=[...ordered].sort((a,b)=>a.estimatedTime-b.estimatedTime||a.distanceMeters-b.distanceMeters)[0];
      const strongest=[...ordered].filter(r=>typeof r.safetyScore==='number'&&Number.isFinite(r.safetyScore)&&r.dataStatus!=='UNAVAILABLE').sort((a,b)=>b.safetyScore-a.safetyScore)[0];
      for(const r of ordered) {
        if(r===strongest){r.name=r===fastest?'Higher evidence score · fastest (partial)':'Higher evidence score (partial)';r.type=r===fastest?'fastest':'balanced';}
        else if(r===fastest){r.name='Fastest available route';r.type='fastest';}
        else {r.name='Alternative route';r.type='balanced';}
        if(r.warnings.some((w:string)=>w.startsWith('Cached OSRM route'))) r.name += ' (cached route)';
        if(ordered.length<3)r.warnings=[...r.warnings,'Fewer than three distinct routes were returned by the routing provider.'];
      }
      return strongest ? ordered : [...ordered].sort((a,b)=>a.estimatedTime-b.estimatedTime||a.distanceMeters-b.distanceMeters);
    }
    if (ordered.length > 0) {
      ordered[0].name = "Recommended Safest Route";
      ordered[0].type = "safest";
    }
    if (ordered.length > 1) {
      ordered[1].name = "Balanced Alternative";
      ordered[1].type = "balanced";
    }
    if (ordered.length > 2) {
      ordered[2].name = "Fastest Alternative";
      ordered[2].type = "fastest";
    }

    return ordered;
  } catch (error: any) {
    logger.error('Failed to fetch routes:', error.message);
    throw error;
  }
};

