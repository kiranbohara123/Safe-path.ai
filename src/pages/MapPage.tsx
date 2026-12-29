import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  MapPin,
  Car,
  Navigation,
  AlertTriangle,
  Compass,
  Volume2,
  VolumeX,
  X,
  Share2,
  Settings2,
  Camera,
  Phone,
  Timer
} from 'lucide-react';
import { LeafletMap } from '../components/map/LeafletMap';
import { RouteCard } from '../components/map/RouteCard';
import { ActiveRideCard } from '../components/map/ActiveRideCard';
import { RideJourneyDetails, type RideJourney } from '../components/map/RideJourneyDetails';
import { AiExplanationDrawer } from '../components/map/AiExplanationDrawer';

const MapboxRideMap = React.lazy(async () => ({default: (await import('../components/map/MapboxRideMap')).MapboxRideMap}));

import type { RouteOption, IPredictiveContextItem, IJourneyContextV2 } from '../types';
import { useSafety, globalSocket } from '../context/SafetyContext';
import { useToast } from '../context/ToastContext';
import { ReportHazardFAB } from '../components/map/ReportHazardFAB';
import { useSafetyJourney } from '../hooks/useSafetyJourney';
import { DeviationAlertModal } from '../components/safety/DeviationAlertModal';
import { SafetyRecordingIndicator } from '../components/safety/SafetyRecordingIndicator';
import { SafetyJourneySettings } from '../components/safety/SafetyJourneySettings';
import { LiveDashcam } from '../components/safety/LiveDashcam';
import { FakeCallOverlay } from '../components/safety/FakeCallOverlay';
import { SafetyTimerModal } from '../components/safety/SafetyTimerModal';
import { ARNavigationOverlay } from '../components/map/ARNavigationOverlay';
import { useThreatDetection } from '../hooks/useThreatDetection';
import { useShakeDetection } from '../hooks/useShakeDetection';
import { MOCK_ROUTES } from '../data/mockRoutes';
import { useSimulator } from '../hooks/useSimulator';
import { usePredictiveContext } from '../hooks/usePredictiveContext';
import { PredictiveContextTimeline } from '../components/navigation/PredictiveContextTimeline';
import { WhatIfSimulator, nextRouteDeparture, routeTimeZone } from '../components/simulator/WhatIfSimulator';
import { PredictiveSafetyContext } from '../components/map/PredictiveSafetyContext';
import { NightTransitionBanner } from '../components/map/NightTransitionBanner';

export const MapPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('query') || '';

  const {
    startNavigation,
    stopNavigation,
    isNavigating,

    triggerSOS,
    globalRoutes: routes,
    setGlobalRoutes: setRoutes,
    activeRoute: selectedRoute,
    setActiveRoute: setSelectedRoute,
    userLocation: mapCenter,
    setUserLocation: setMapCenter,
    globalIncidents,
    globalSafePlaces,
    isGPSSimulationEnabled
  } = useSafety();
  const { showToast } = useToast();

  // Route Deviation & Safety Journey
  const {
    journeyState,
    consent,
    updateConsent,
    startJourney,
    endJourney,
    recalculateRoute,
    continueAnyway,
    activateSOS,
  } = useSafetyJourney();

  // Hardware integration
  useShakeDetection({
    onShake: () => {
      if (journeyState.isSessionActive) activateSOS();
    }
  });

  const { isDetectorActive, toggleThreatDetection } = useThreatDetection();

  const { simulationData, isLoading: isSimulating, error: simulationError, isStale: simulationStale, simulate, reset: resetSimulation } = useSimulator();
  const [showWhatIf,setShowWhatIf]=useState(false);
  const [scenarioInputError,setScenarioInputError]=useState<Error|null>(null);
  const activeContextData = selectedRoute?.journeyContext as any;
  const [navStepIndex,setNavStepIndex]=useState(0);
  const {activeAlerts,authoritativeContext}=usePredictiveContext(activeContextData,navStepIndex);

  const runScenario=async(time:string,preference:'standard'|'balanced'|'maximum_safety')=>{
    if(!selectedRoute)return;
    setScenarioInputError(null);
    const coords=selectedRoute.coordinates??selectedRoute.path;
    if(!coords||coords.length<2){setScenarioInputError(new Error('This route has no valid geometry. Calculate a route first.'));return;}
    try {
      const departureTime=nextRouteDeparture(time,routeTimeZone(selectedRoute));
      const a=coords[0],b=coords[coords.length-1];
      await simulate(a[0],a[1],b[0],b[1],{departureTime,routePreference:preference});
    }catch(e){if(e instanceof Error&&/local time|departure time/i.test(e.message))setScenarioInputError(e);}
  };
  const handleSimulate=()=>{
    if(!selectedRoute)return;
    resetSimulation();setScenarioInputError(null);setShowWhatIf(true);void runScenario('23:00','balanced');
  };
  const closeWhatIf=()=>{setShowWhatIf(false);setScenarioInputError(null);resetSimulation();};
  useEffect(()=>{setShowWhatIf(false);setScenarioInputError(null);resetSimulation();},[selectedRoute?.id,resetSimulation]);

  const [showSafetySettings, setShowSafetySettings] = useState(false);
  const [showDashcam, setShowDashcam] = useState(false);
  const [showCrimeHeatmap, setShowCrimeHeatmap] = useState(true);
  const [showFakeCall, setShowFakeCall] = useState(false);
  const [showSafetyTimer, setShowSafetyTimer] = useState(false);
  const [showAR, setShowAR] = useState(false);

  const [hoveredRouteId, setHoveredRouteId] = useState<string | null>(null);
  const [originInput, setOriginInput] = useState('');
  const [destinationInput, setDestinationInput] = useState(initialQuery || '');

  const [isLoadingRoutes, setIsLoadingRoutes] = useState(false);
  const [routeConfirmed, setRouteConfirmed] = useState(false);
  const [rideDetails, setRideDetails] = useState<RideJourney | null>(null);
  const [isWaitingForRide, setIsWaitingForRide] = useState(false);
  const [activeRideId, setActiveRideId] = useState<string | null>(null);
  const rideIdRef = useRef<string | null>(null);
  const [driverLocation, setDriverLocation] = useState<[number, number] | undefined>(undefined);
  const [driverInfo, setDriverInfo] = useState<any>(null);
  const [rideStatus, setRideStatus] = useState<string | null>(null);
  const [isRideSimulation, setIsRideSimulation] = useState(false);
  const [approachDistance, setApproachDistance] = useState('Awaiting location');
  const [approachETA, setApproachETA] = useState('Awaiting location');

  const [vehicleClass, setVehicleClass] = useState('standard');
  const [estimate, setEstimate] = useState(0);
  const [pickupCode, setPickupCode] = useState('');
  const [receipt, setReceipt] = useState('');
  const [rating, setRating] = useState(0);
  const [night, setNight] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [useBasicMap, setUseBasicMap] = useState(false);
  const [mapboxToken, setMapboxToken] = useState<string | null>(null);
  const [mapboxSatelliteEnabled, setMapboxSatelliteEnabled] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    fetch('/api/v1/map-config').then(response => response.ok ? response.json() : null)
      .then(config => {if (active && typeof config?.mapboxPublicToken === 'string' && config.mapboxPublicToken.startsWith('pk.')) {setMapboxToken(config.mapboxPublicToken); setMapboxSatelliteEnabled(config.mapboxSatelliteEnabled === true);}})
      .catch(() => {});
    return () => {active = false;};
  }, []);
  const [online, setOnline] = useState(globalSocket.connected);
  const presets: Record<string,[number,number]> = {
    'Cubbon Park, Bengaluru':[12.9763,77.5929], 'MG Road Metro, Bengaluru':[12.9756,77.6068],
    'City Hall, Manhattan':[40.7128,-74.0060], 'Union Square, Manhattan':[40.7359,-73.9911]
  };
  const choosePair = (from:string,to:string)=>{
    setOriginInput(from); setDestinationInput(to); setRouteConfirmed(false); setRouteError(null);
  };
  const rate = (value:number) => {
    globalSocket.timeout(8000).emit('ride:rate',{rideId:receipt,rating:value},(error:Error|null,r:any)=>{
      if(error || !r?.ok) return showToast('Rating unavailable', r?.error ?? 'Try again.', 'error');
      setRating(value);
    });
  };
  useEffect(()=>{
    let disposed=false;
    const recover=()=>{
      setOnline(true);
      const prior = rideIdRef.current;
      globalSocket.timeout(8000).emit('ride:resume',(err:Error|null,r:any)=>{
        if(disposed || err || !r?.ok || prior!==rideIdRef.current) return;
        const ride = r.ride;
        if(!ride){
          if(prior){
            rideIdRef.current=null; setActiveRideId(null); setDriverInfo(null);
            setIsWaitingForRide(false); setDriverLocation(undefined); setRideStatus(null);
          }
          return;
        }
        rideIdRef.current=ride._id; setActiveRideId(ride._id); setRideStatus(ride.status);
        setDriverInfo(r.driver); setPickupCode(r.pickupCode || ''); setVehicleClass(ride.vehicleClass); setRideDetails(ride);
        setEstimate(ride.estimate); setIsRideSimulation(!!ride.simulated);
        setIsWaitingForRide(ride.status==='requested');
        const pos=ride.driverLiveLocation?.coordinates;
        if(pos?.length===2) setDriverLocation([pos[1],pos[0]]);
        if(ride.status==='arrived') setApproachETA('Arrived');
        const coordinates:[number,number][]=ride.aiSafeRouteGeometry.coordinates.map(([x,y]:number[])=>[y,x]);
        const saved:RouteOption={id:'booking-'+ride._id,name:'Booked route',type:'balanced',
          distance:ride.routeDistanceMeters ? (ride.routeDistanceMeters/1000).toFixed(1)+' km' : 'Distance unavailable',duration:ride.routeDurationMinutes ? Math.round(ride.routeDurationMinutes)+' min' : 'Time unavailable',safetyScore:null,confidenceScore:0,dataStatus:'UNAVAILABLE',coordinates};
        setRoutes([saved]); setSelectedRoute(saved); setMapCenter(coordinates[0]); setRouteConfirmed(true);
      });
    };
    const disconnected=()=>setOnline(false);
    globalSocket.on('connect',recover); globalSocket.on('disconnect',disconnected);
    if(globalSocket.connected) recover();
    return ()=>{ disposed=true; globalSocket.off('connect',recover); globalSocket.off('disconnect',disconnected); };
  },[setRoutes,setSelectedRoute,setMapCenter]);

  useEffect(() => {
    const handleRideAccepted = (data: any) => {
      if (data.rideId !== rideIdRef.current) return;
      setIsWaitingForRide(false);
      setRideStatus('accepted');
      setDriverInfo(data.driver);
      if(data.ride) {setRideDetails(data.ride); setIsRideSimulation(!!data.ride.simulated);}
      showToast('Ride accepted', 'Your driver is heading to pickup.', 'success');
    };
    const handleRideStatus = (data: any) => {
      if (data.ride?._id !== rideIdRef.current) return;
      setRideStatus(data.ride.status);
      setRideDetails(data.ride);
      if (data.simulated === true || data.ride.simulated === true) setIsRideSimulation(true);
      if (data.ride.status === 'arrived') {
        setApproachETA('Arrived');
        showToast('Driver arrived', 'Driver reached the pickup area.', 'success');
      }
      if (data.ride.status === 'completed' || data.ride.status === 'cancelled') {
        if(data.ride.status==='completed') {setReceipt(data.ride._id); setRating(0);}
        setRouteConfirmed(false); setSelectedRoute(null); setRoutes([]); stopNavigation();
        showToast(data.ride.status === 'completed' ? 'Ride completed' : 'Ride cancelled', undefined, 'info');
        rideIdRef.current = null;
        setActiveRideId(null); setDriverInfo(null); setDriverLocation(undefined); setIsWaitingForRide(false);
      }
    };
    const handleDriverLocation = (data: any) => {
      if (data.rideId !== rideIdRef.current) return;
      if (!Number.isFinite(data.lat) || !Number.isFinite(data.lng)) return;
      setDriverLocation([data.lat, data.lng]);
      setRideDetails(prev => prev ? {...prev,status:data.status,driverLiveLocation:{coordinates:[data.lng,data.lat]}} : prev);
      if (data.simulated === true) setIsRideSimulation(true);
      if (data.status === 'accepted' || data.status === 'arrived') {
        setRideStatus(data.status);
        setApproachDistance(Number.isFinite(data.distanceMeters) ? (data.distanceMeters < 1000 ? Math.round(data.distanceMeters) + ' m' : (data.distanceMeters / 1000).toFixed(1) + ' km') : 'Unknown');
        setApproachETA(data.status === 'arrived' ? 'Arrived' : 'On the way');
      }
    };
    globalSocket.on('ride:accepted', handleRideAccepted);
    globalSocket.on('ride:status', handleRideStatus);
    globalSocket.on('ride:driver_location', handleDriverLocation);
    return () => {
      globalSocket.off('ride:accepted', handleRideAccepted);
      globalSocket.off('ride:status', handleRideStatus);
      globalSocket.off('ride:driver_location', handleDriverLocation);
    };
  }, [showToast,selectedRoute]);

  const handleRequestRide = () => {
    if (!selectedRoute || isWaitingForRide || rideIdRef.current) return;
    if (!routeConfirmed || MOCK_ROUTES.some(route => route.id === selectedRoute.id)) { showToast('Verified route required', 'Search for real addresses first, or try the presentation demo.', 'warning'); return; }
    const token = localStorage.getItem('safepath_token');
    if (!token || token === 'demo-jwt-token') {
      showToast('Sign in required', 'Sign in before requesting a ride, or open the presentation demo.', 'warning');
      return;
    }
    const path = selectedRoute.coordinates ?? [];
    if (path.length < 2 || path.some(([lat, lng]) => !Number.isFinite(lat) || !Number.isFinite(lng))) {
      showToast('Route unavailable', 'Select a valid route first.', 'warning');
      return;
    }
    setReceipt(''); setPickupCode(''); setIsWaitingForRide(true);
    setIsRideSimulation(false);
    setRideStatus(null);
    setApproachETA('Awaiting location');
    setApproachDistance('Awaiting location');
    const request = {
      vehicleClass,
      pickupName: originInput, destinationName: destinationInput, routeDurationMinutes: parseFloat(selectedRoute.duration),
      pickup: { lat: path[0][0], lng: path[0][1] },
      destination: { lat: path[path.length - 1][0], lng: path[path.length - 1][1] },
      routeGeometry: { type: 'LineString', coordinates: path.map(([lat, lng]) => [lng, lat]) },
    };
    if (!globalSocket.connected) { globalSocket.auth = { token }; globalSocket.connect(); }
    globalSocket.timeout(10000).emit('ride:request', request, (error: Error | null, result: any) => {
      if (error || !result?.ok || !result.ride?._id) {
        setIsWaitingForRide(false);
        showToast('Ride not confirmed', result?.error || 'Connection unavailable. Check the server and try again.', 'error');
        return;
      }
      setPickupCode(result.pickupCode); setEstimate(result.ride.estimate); setRideDetails(result.ride); setIsRideSimulation(!!result.ride.simulated);
      rideIdRef.current = result.ride._id;
      setActiveRideId(result.ride._id);
      setRideStatus('requested');
      showToast('Ride requested', 'Waiting for a driver to accept.', 'info');
    });
  };

  const handleCancelRide = () => {
    if (!rideIdRef.current) return;
    globalSocket.timeout(10000).emit('ride:cancel', { rideId: rideIdRef.current }, (error: Error | null, result: any) => {
      if (error || !result?.ok) { showToast('Could not cancel ride', result?.error || 'Connection unavailable.', 'error'); return; }
      rideIdRef.current = null;
      setRideStatus('cancelled'); setActiveRideId(null); setDriverInfo(null); setDriverLocation(undefined); setIsWaitingForRide(false);
    });
  };

  const geocodeAddress = async (address: string): Promise<[number, number] | null> => {
    if(Object.hasOwn(presets,address.trim())) return presets[address.trim()];
    try {
      const response = await fetch('https://nominatim.openstreetmap.org/search?format=json&q=' + encodeURIComponent(address),{signal:AbortSignal.timeout(8000)});
      if (!response.ok) return null;
      const data = await response.json();
      const lat = Number(data?.[0]?.lat);
      const lng = Number(data?.[0]?.lon);
      return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat,lng] : null;
    } catch { return null; }
  };

  const fetchAIRoutes = async (originCoords: [number, number], destCoords: [number, number]): Promise<boolean> => {
    setIsLoadingRoutes(true);
    setRouteConfirmed(false);
    setRouteError(null);
    try {
      const token = localStorage.getItem('safepath_token');
      const response = await fetch('/api/v1/navigation/route', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          sourceLat: originCoords[0],
          sourceLng: originCoords[1],
          destLat: destCoords[0],
          destLng: destCoords[1], travelMode: 'driving', nightSafetyEnabled: night
        })
      });
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        throw new Error(response.status === 429 ? 'The routing service is busy. Please try again shortly.' :
          'The routing service is temporarily unavailable. Please try again.');
      }
      const data = await response.json();

      const transformBackendRoute = (backendRoute: any): RouteOption => ({
        id: backendRoute.id,
        name: typeof backendRoute.safetyScore === 'number' ? backendRoute.name : (backendRoute.type === 'fastest' ? 'Fastest route' : 'Route option'),
        type: backendRoute.type as any,
        distance: backendRoute.distance,
        distanceMeters:backendRoute.distanceMeters,
        duration: backendRoute.estimatedTime ? (typeof backendRoute.estimatedTime === 'number' ? `${backendRoute.estimatedTime} mins` : backendRoute.estimatedTime) : 'Unknown',
        routingProvider: backendRoute.routingProvider,
        safetyScore: backendRoute.safetyScore,
        riskLevel: backendRoute.riskLevel,
        confidenceScore: backendRoute.confidenceScore,
        dataStatus: backendRoute.dataStatus,
        safetyDataCoverage: backendRoute.safetyDataCoverage,
        journeyContext: backendRoute.journeyContext,
        
        // UI Fallbacks/Compatibility
        lightingPercent: backendRoute.lightingPercent,
        crowdDensity: backendRoute.crowdDensity,
        traffic: backendRoute.traffic,
        policeStationsCount: backendRoute.policeStationsCount,
        hospitalCount: backendRoute.hospitalCount,
        weatherCondition: backendRoute.weatherCondition,
        coordinates: backendRoute.path || backendRoute.coordinates, 
        warnings: backendRoute.warnings || [],
        riskFactors: backendRoute.warnings?.filter((w: string) => w.toLowerCase().includes('lower') || w.toLowerCase().includes('moderate')) || [],
        safetyHighlights: backendRoute.warnings?.filter((w: string) => w.toLowerCase().includes('higher') || w.toLowerCase().includes('available')) || [],
        aiExplanation: backendRoute.warnings ? backendRoute.warnings.join(' ') : 'Generated by AI route planner.'
      });

      if (data.data?.routes && data.data.routes.length > 0) {
        const transformedRoutes = data.data.routes.map(transformBackendRoute);
        setRoutes(transformedRoutes);
        setRouteConfirmed(true);
        setSelectedRoute(transformedRoutes[0]);
        setMapCenter(originCoords); // Center map on new origin
        return true;
      } else if (data.routes && data.routes.length > 0) { // Fallback if format is flat
        const transformedRoutes = data.routes.map(transformBackendRoute);
        setRoutes(transformedRoutes);
        setRouteConfirmed(true);
        setSelectedRoute(transformedRoutes[0]);
        setMapCenter(originCoords);
        return true;
      } else {
        throw new Error("No routes returned");
      }
    } catch (err) {
      console.error('Failed to fetch AI routes', err);
      setRouteError(err instanceof Error ? err.message : 'The routing service is temporarily unavailable. Please try again.');
      setRoutes([]);
      setSelectedRoute(null);
      setMapCenter(originCoords);
      setRouteConfirmed(false);
      return false;
    } finally {
      setIsLoadingRoutes(false);
    }
  };

  const handleSearch = async () => {
    if (!originInput.trim() || !destinationInput.trim() || isLoadingRoutes) return;
    setRouteConfirmed(false); resetSimulation(); setReceipt('');
    setIsLoadingRoutes(true);
    showToast('Calculating...', 'Checking routes and safety data.', 'info');

    const originCoords = await geocodeAddress(originInput);
    const destCoords = await geocodeAddress(destinationInput);

    if (originCoords && destCoords) {
      const success = await fetchAIRoutes(originCoords, destCoords);
      if (success) {
        showToast('Routes found', 'Review available routes and data confidence.', 'success');
      } else {
        showToast('Live routing unavailable', 'No route was returned. Please try again shortly.', 'warning');
      }
    } else {
      setIsLoadingRoutes(false);
      showToast('Location Not Found', 'Could not pinpoint one of the addresses.', 'error');
    }
  };

  // Sample routes are visible until a real address search succeeds.

  // Turn-by-turn guidance simulation state
  const [isAudioMuted, setIsAudioMuted] = useState(false);

  const turnSteps = useMemo(()=>['Follow the highlighted route.','Continue along the route.','Approaching your destination.','Route preview complete.'],[]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isNavigating && selectedRoute) {
      // Set initial position to start of route
      if (selectedRoute.coordinates && selectedRoute.coordinates.length > 0) {
        setMapCenter(selectedRoute.coordinates[0]);
      }

      let currentCoordIdx = 0;
      interval = setInterval(() => {
        if (!selectedRoute.coordinates) return;

        const routeLen = selectedRoute.coordinates.length;

        // Dynamic step size: complete simulation in ~20 ticks (20-30 seconds)
        const stepSize = Math.max(1, Math.ceil(routeLen / 20));

        if (isGPSSimulationEnabled) {
          currentCoordIdx += stepSize;
        }

        if (currentCoordIdx >= routeLen) {
          currentCoordIdx = routeLen - 1; // Cap to the last coordinate
          setMapCenter(selectedRoute.coordinates[currentCoordIdx]);
          setNavStepIndex(turnSteps.length - 1);
          clearInterval(interval);
          // Auto-stop navigation after 3 seconds at destination
          setTimeout(() => stopNavigation(), 3000);
          return;
        }

        setMapCenter(selectedRoute.coordinates[currentCoordIdx]);

        // Update turn step based on spatial progress along the route
        const progress = currentCoordIdx / routeLen;
        const currentStep = Math.min(
          Math.floor(progress * turnSteps.length),
          turnSteps.length - 1
        );

        setNavStepIndex(currentStep);
      }, 1000); // move every 1 second
    } else {
      setNavStepIndex(0);
      // Reset back to origin if we cancel
      if (selectedRoute && selectedRoute.coordinates && selectedRoute.coordinates.length > 0) {
        setMapCenter(selectedRoute.coordinates[0]);
      }
    }
    return () => clearInterval(interval);
  }, [isNavigating, selectedRoute, isGPSSimulationEnabled, turnSteps.length]);

  // Turn-by-Turn Voice Navigation (Track B)
  useEffect(() => {
    if (isNavigating && !isAudioMuted && turnSteps[navStepIndex]) {
      const utterance = new SpeechSynthesisUtterance(turnSteps[navStepIndex]);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      // Optionally pick a good voice
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(v => v.name.includes('Female') || v.name.includes('Samantha') || v.name.includes('Google UK English Female'));
      if (femaleVoice) utterance.voice = femaleVoice;

      window.speechSynthesis.speak(utterance);
    }
  }, [navStepIndex, isNavigating, isAudioMuted, turnSteps]);

  const handleStartNav = () => {
    if (!selectedRoute) return;
    if (!routeConfirmed) { showToast('Sample route', 'Search for real addresses before navigation.', 'warning'); return; }
    startNavigation(selectedRoute);
    showToast('Navigation preview', 'Simulated movement only. No safety session started.', 'info');


  };

  // End safety journey when navigation stops
  useEffect(() => {
    if ((isRideSimulation || (!isNavigating && rideStatus !== "in_progress")) && journeyState.isSessionActive) {
      endJourney();
    }
  }, [isNavigating,rideStatus,isRideSimulation,journeyState.isSessionActive]);

  // Handle recalculate from deviation alert
  const handleDeviationRecalculate = () => {
    if (!selectedRoute) return;
    // Use same route coordinates for now (in production, would re-fetch from OSRM)
    recalculateRoute((selectedRoute.coordinates as [number, number][]) || [], selectedRoute.id);
    showToast('Route Recalculated', 'Returning to the safe route.', 'success');
  };

  // Handle SOS from deviation alert
  const handleDeviationSOS = () => {
    activateSOS();
    triggerSOS(); // Trigger the existing global SOS system
  };

  const handleShareLink = async () => {
    const path = selectedRoute?.coordinates;
    if(!path?.length) return;
    const summary = ['SafePath AI',isRideSimulation?'Simulated movement':'',activeRideId,
      driverInfo?.name, path[0].join(', '),'to',path[path.length-1].join(', ')].filter(Boolean).join(' ');
    try { await navigator.clipboard.writeText(summary); showToast('Trip details copied','Share with a trusted contact.','success'); }
    catch { window.prompt('Copy trip details',summary); }
  };

  return (
    <div className="sp-planner h-[calc(100vh-4rem)] flex flex-col lg:flex-row overflow-hidden relative">

      {/* Ambient BG for mobile overlap */}
      <div className="absolute inset-0 bg-[#06070b] -z-20"></div>

      {/* Sidebar Controls (Search + Route Options + AI Drawer) */}
      <div className="sp-sidebar w-full lg:w-[422px] shrink-0 glass-panel border-r border-white/10 flex flex-col h-full overflow-y-auto z-20 shadow-2xl relative">

        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 blur-[80px] pointer-events-none"></div>

        <div className="sp-modes"><a href="/ride-demo">▶ Presentation</a>{localStorage.getItem('safepath_token') ? <span>{online?'● Connected':'Reconnecting…'}</span> : <a href="/login">Sign in to book →</a>}</div>
        {receipt && <section className="sp-code" role="status">
          <button style={{float:'right'}} onClick={()=>setReceipt('')} aria-label="Dismiss receipt">✕</button>
          <strong>Ride completed · ₹{estimate} estimate</strong><div>{vehicleClass} · #{receipt.slice(-8)} {isRideSimulation && '· Simulated'}</div>
          {rating ? <p>Thank you · {rating}/5 saved</p> : <div>Rate your ride {[1,2,3,4,5].map(n=><button key={n} aria-label={n+' stars'} onClick={()=>rate(n)} className="px-1 text-xl text-amber-300">★</button>)}</div>}
        </section>}
        {activeRideId && rideDetails && <div className="p-3"><RideJourneyDetails ride={rideDetails} /></div>}
        {activeRideId && <section className="sp-code">
          <strong className="capitalize">{vehicleClass} · ₹{estimate} estimate</strong>
          {driverInfo && pickupCode && rideStatus!=='in_progress' && <div>Pickup code <b>{pickupCode}</b><p>Share only when you meet your driver.</p></div>}
          {rideStatus==='in_progress' && !isRideSimulation && !journeyState.isSessionActive && <button onClick={()=>{
            const path=selectedRoute?.coordinates;
            if(path?.length && confirm('Enable GPS safety monitoring for this trip using your safety settings?')) startJourney(path,path[0],path[path.length-1],activeRideId);
          }}>Enable safety monitoring</button>}
          {journeyState.isSessionActive && <p>Safety monitoring · {journeyState.safetyState}</p>}
        </section>}
        {activeRideId && driverInfo ? (
          <ActiveRideCard
            driverInfo={driverInfo}
            approachETA={approachETA}
            approachDistance={approachDistance}
            onShareTrip={handleShareLink}
            rideStatus={rideStatus ?? "accepted"}
            simulated={isRideSimulation}
            onCancel={handleCancelRide}
          />
        ) : isWaitingForRide ? (
          <div className="p-5 border-b border-white/10 space-y-3 text-white" role="status">
            <div className="font-bold text-lg">Requesting your ride</div>
            <p className="text-xs text-slate-400">{isRideSimulation ? "Paired demonstration: no actual vehicle will be dispatched." : "Academic prototype: this does not operate a real vehicle fleet."}</p>
            <p className="text-sm text-slate-300">{activeRideId ? 'Request confirmed by the server. Waiting for a verified driver.' : 'Connecting to the ride service…'}</p>
            {activeRideId && <button onClick={handleCancelRide} className="px-4 py-2 rounded-xl border border-red-400/40 text-red-300">Cancel request</button>}
          </div>
        ) : (
          <div className="sp-location-panel p-4 sm:p-5 border-b border-white/10 space-y-3 bg-black/20 backdrop-blur-md relative z-10">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold uppercase tracking-widest text-white flex items-center gap-2 font-outfit">
                <span>Where to?</span>
              </h2>
              <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                {routeConfirmed ? (selectedRoute?.warnings?.some(w=>w.startsWith("Cached OSRM route")) ? "Cached server route" : "Server route") : routeError ? 'Route unavailable' : 'Sample routes'}
              </span>
            </div>

          <fieldset className="sp-presets" disabled={isLoadingRoutes}>
            <button onClick={()=>choosePair(...Object.keys(presets).slice(0,2) as [string,string])}>Bengaluru</button>
            <button onClick={()=>choosePair(...Object.keys(presets).slice(2) as [string,string])}>Manhattan</button>
            <button onClick={()=>choosePair(destinationInput,originInput)}>⇅ Swap</button>
            <button aria-pressed={night} onClick={()=>{setNight(!night); setRouteConfirmed(false)}}>☾ Night</button>
          </fieldset>
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3 glass-input px-3 py-2.5 rounded-xl border border-white/10 text-xs focus-within:border-emerald-500/50 transition-colors">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
                <input
                  type="text" disabled={isLoadingRoutes}
                  value={originInput}
                  onChange={(e) => { setOriginInput(e.target.value); setRouteConfirmed(false); setRouteError(null); }}
                  placeholder="Start Location" aria-label="Pickup location"
                  className="w-full bg-transparent font-mono text-slate-200 focus:outline-none placeholder-slate-500"
                />
              </div>

              <div className="flex items-center gap-3 glass-input px-3 py-2.5 rounded-xl border border-white/10 text-xs focus-within:border-cyan-500/50 transition-colors">
                <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <input
                  type="text" disabled={isLoadingRoutes}
                  value={destinationInput}
                  onChange={(e) => { setDestinationInput(e.target.value); setRouteConfirmed(false); setRouteError(null); }}
                  placeholder="Destination" aria-label="Destination"
                  className="w-full bg-transparent font-mono text-slate-200 focus:outline-none placeholder-slate-500"
                />
              </div>

              <button
                onClick={handleSearch}
                disabled={isLoadingRoutes || !originInput.trim() || !destinationInput.trim()}
                className="w-full py-2.5 rounded-xl glass-button border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-outfit font-bold text-emerald-300 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoadingRoutes ? (
                  <>
                    <Navigation className="w-4 h-4 animate-spin" />
                    <span>Calculating...</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-4 h-4" />
                    <span>Calculate Safe Route</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Navigation Mode Active Overlay Banner */}
        {isNavigating && (
          <div className="p-5 bg-emerald-500/10 border-b border-emerald-500/20 space-y-4 backdrop-blur-md relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/0 via-emerald-500/10 to-emerald-500/0 translate-x-[-100%] animate-[shimmer_2s_infinite]"></div>

            <div className="flex items-center justify-between relative z-10">
              <span className="text-xs font-outfit font-extrabold text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                <Navigation className="w-4 h-4 animate-spin" />
                <span>Simulated navigation preview</span>
              </span>
              <button
                onClick={stopNavigation}
                className="p-1 rounded-lg text-slate-400 hover:text-white bg-black/20 hover:bg-black/40 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-emerald-500/30 shadow-inner space-y-2 relative z-10 backdrop-blur-sm">
              <div className="flex items-center justify-between text-[10px] font-mono text-emerald-500/70 uppercase tracking-widest">
                <span>Step {navStepIndex + 1} of {turnSteps.length}</span>
                <button onClick={() => setIsAudioMuted(!isAudioMuted)} className="hover:text-emerald-300 transition-colors">
                  {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                </button>
              </div>
              <p className="text-sm font-outfit font-bold text-white leading-relaxed">
                {turnSteps[navStepIndex]}
              </p>
            </div>

            <button
              onClick={handleShareLink}
              className="w-full py-3 px-4 rounded-xl glass-button border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-outfit font-bold text-cyan-300 flex items-center justify-center gap-2 transition-all relative z-10"
            >
              <Share2 className="w-4 h-4" />
              <span>Copy trip details</span>
            </button>

            {/* Safety Recording Indicator (during navigation) */}
            {journeyState.isSessionActive && (
              <div className="px-1 relative z-10">
                <SafetyRecordingIndicator
                  safetyState={journeyState.safetyState}
                  mediaStatus={journeyState.mediaStatus}
                  deviationDistance={journeyState.deviationDistance}
                  locationSharingActive={journeyState.locationSharingActive}
                  driverAcknowledged={journeyState.driverAcknowledged}
                />
              </div>
            )}
          </div>
        )}

        {/* Route Cards List */}
        {!isNavigating && !activeRideId && !isWaitingForRide && (
          <div className="p-4 space-y-4 flex-1 relative z-10">
          {routeConfirmed && selectedRoute?.distanceMeters && <div>
            <div className="sp-fares" role="group" aria-label="Choose your ride">{['standard','comfort','xl'].map((v,i)=><button key={v} aria-pressed={vehicleClass===v} onClick={()=>setVehicleClass(v)}><Car aria-hidden="true" className="sp-vehicle-icon"/><span className="sp-vehicle-name">{v}<small>{['Everyday rides','Extra comfort','More room'][i]}</small></span><strong>₹{Math.round((40+16*(selectedRoute.distanceMeters || 0)/1000)*[1,1.3,1.6][i])}</strong></button>)}</div>
            <p className="text-xs mt-2 text-slate-400">Indicative fares only · No payment collected</p>
          </div>}
            <div className="flex items-center justify-between px-1">
              <h3 className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">
                AI Routes ({routes.length})
              </h3>
              <span className="text-[10px] font-mono text-slate-500">Select a route</span>
            </div>

            {routeError && <div role="alert" className="rounded-xl border border-amber-400/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-100">{routeError}</div>}
            {isLoadingRoutes ? (
              <div className="text-center text-xs font-mono text-emerald-500 py-8 animate-pulse">Comparing routes…</div>
            ) : (
              <div className="space-y-3">
                {routes.map((route) => (
                  <RouteCard
                    key={route.id}
                    route={route}
                    sample={!routeConfirmed}
                    isSelected={selectedRoute?.id === route.id}
                    onSelect={() => {
                      setSelectedRoute(route);
                      resetSimulation(); // Reset simulation when selecting a new route
                    }}
                    onStartNavigation={handleStartNav}
                    onRequestRide={activeRideId || isWaitingForRide ? undefined : handleRequestRide}
                    onSimulate={handleSimulate}
                    onMouseEnter={() => setHoveredRouteId(route.id)}
                    onMouseLeave={() => setHoveredRouteId(null)}
                  />
                ))}
              </div>
            )}

            {simulationData?.scenarioStatus==='OK'&&!showWhatIf&&(
              <div className="mt-3 p-3 rounded-xl border border-indigo-500/50 bg-indigo-950/50 text-sm text-indigo-200">
                Hypothetical scenario shown in purple on the map. Current route and ride are unchanged.
                <button className="ml-2 underline font-semibold" onClick={closeWhatIf}>Clear preview</button>
              </div>
            )}
            {showWhatIf&&<WhatIfSimulator onClose={closeWhatIf} onKeepPreview={()=>{setShowWhatIf(false);showToast('Scenario preview shown','Current route and booking remain unchanged.','info');}} activeRoute={selectedRoute} simulationData={simulationData} isLoading={isSimulating} error={scenarioInputError??simulationError} isStale={simulationStale} onSimulate={runScenario}/>}
            <PredictiveContextTimeline alerts={activeAlerts} />

            {/* AI Explanation Drawer */}
            <AiExplanationDrawer route={selectedRoute} />

            {/* Safety Journey Settings */}
            <div className="mt-4">
              <button
                onClick={() => setShowSafetySettings(!showSafetySettings)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
              >
                <span className="flex items-center gap-2 text-xs font-outfit font-bold text-slate-300">
                  <Settings2 className="w-4 h-4 text-primary" />
                  Safety Journey Settings
                </span>
                <span className="text-xs text-slate-500">
                  {showSafetySettings ? '▲' : '▼'}
                </span>
              </button>
              {showSafetySettings && (
                <div className="mt-3">
                  <SafetyJourneySettings
                    consent={consent}
                    onConsentChange={updateConsent}
                  />
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* Main Map View Area */}
      <div className="sp-map-pane flex-1 h-full relative">
        <div className="absolute inset-0 z-0 bg-[#06070b]"></div>
        <div className="relative z-10 h-full opacity-100">
          {mapboxToken && !useBasicMap ? <React.Suspense fallback={<div className="h-full grid place-items-center text-slate-200">Loading ride map…</div>}><MapboxRideMap
            token={mapboxToken}
            satelliteEnabled={mapboxSatelliteEnabled}
            nightMode={night}
            routes={routes}
            selectedRouteId={selectedRoute?.id}
            onSelectRoute={activeRideId || isWaitingForRide || isNavigating ? undefined : setSelectedRoute}
            userLocation={mapCenter}
            pickupName={routeConfirmed ? originInput : undefined}
            destinationName={routeConfirmed ? destinationInput : undefined}
            driverLocation={driverLocation}
            driverSimulated={isRideSimulation}
            sampleData={!routeConfirmed}
            samplePlaces={globalSafePlaces}
            sampleIncidents={globalIncidents}
            showRiskZones={showCrimeHeatmap}
            areaEvidenceRequested={showCrimeHeatmap}
            onFallback={() => {setUseBasicMap(true); showToast('Basic map enabled', 'Routes and trip details are preserved.', 'info');}}
          /></React.Suspense> : <LeafletMap
            routes={routes}
            showRouteLegend={true}
            sampleData={!routeConfirmed}
            driverSimulated={isRideSimulation}
            selectedRouteId={selectedRoute?.id}
            hoveredRouteId={hoveredRouteId}
            onSelectRoute={activeRideId || isWaitingForRide || isNavigating ? undefined : setSelectedRoute}
            userLocation={mapCenter}
            driverLocation={driverLocation}
            approachPath={rideStatus === 'accepted' && driverLocation && rideDetails ? [driverLocation, [rideDetails.pickupLocation.coordinates[1], rideDetails.pickupLocation.coordinates[0]]] : undefined}
            zoom={14}
            showCrimeHeatmap={showCrimeHeatmap}
            activeFilter={undefined}
            safePlaces={routeConfirmed ? [] : globalSafePlaces}
            incidents={routeConfirmed ? [] : globalIncidents}

            simulationData={simulationData}
            isScenarioActive={!!simulationData}
          />}
          <PredictiveSafetyContext journeyContext={authoritativeContext || activeContextData} />
          <NightTransitionBanner journeyContext={authoritativeContext || activeContextData} />
        </div>

        {/* Top Floating Map Controls */}
        <div className="sp-tools absolute top-3 right-3 z-20 flex flex-col gap-2">
          <button aria-expanded={toolsOpen} onClick={()=>setToolsOpen(!toolsOpen)}><Settings2 size={16}/> {toolsOpen?'Close tools':'Tools'}</button>
          {mapboxToken && useBasicMap && <button type="button" onClick={()=>setUseBasicMap(false)}>Try premium map</button>}
          {toolsOpen && <>
          <button
            onClick={() => setShowAR(true)} aria-label="AR Safe-Walk"
            className="p-3.5 rounded-2xl glass-panel border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 shadow-[0_0_20px_rgba(16,185,129,0.15)] hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2"
          >
            <Compass className="w-4 h-4" />
            <span className="hidden sm:inline tracking-wide">AR Safe-Walk</span>
          </button>

          <button
            onClick={() => setShowSafetyTimer(true)}
            className="p-3.5 rounded-2xl glass-panel border border-white/10 text-slate-300 hover:bg-white/10 shadow-lg hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2"
          >
            <Timer className="w-4 h-4" />
            <span className="hidden sm:inline tracking-wide">Dead Man's Switch</span>
          </button>

          <button
            onClick={() => setShowFakeCall(true)}
            className="p-3.5 rounded-2xl glass-panel border border-white/10 text-slate-300 hover:bg-white/10 shadow-lg hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2"
          >
            <Phone className="w-4 h-4" />
            <span className="hidden sm:inline tracking-wide">Fake Call</span>
          </button>

          <button
            onClick={() => setShowCrimeHeatmap(!showCrimeHeatmap)}
            className={`p-3.5 rounded-2xl glass-panel border hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2 ${
              showCrimeHeatmap 
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.3)]' 
                : 'border-white/10 text-slate-300 hover:bg-white/10 shadow-lg'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span className="hidden sm:inline tracking-wide">{routeConfirmed ? 'Published area evidence' : 'Sample risk zones'}</span>
          </button>

          <button
            onClick={() => setShowDashcam(!showDashcam)}
            className={`p-3.5 rounded-2xl glass-panel border hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2 ${
              showDashcam 
                ? 'bg-rose-500/20 border-rose-500/50 text-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.3)]' 
                : 'border-white/10 text-slate-300 hover:bg-white/10 shadow-lg'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span className="hidden sm:inline tracking-wide">Live Dashcam</span>
          </button>

          <button
            onClick={toggleThreatDetection}
            className={`p-3.5 rounded-2xl glass-panel border hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2 ${
              isDetectorActive 
                ? 'bg-rose-500/20 border-rose-500/50 text-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.3)] animate-pulse-soft' 
                : 'border-white/10 text-slate-300 hover:bg-white/10 shadow-lg'
            }`}
          >
            <Volume2 className={`w-4 h-4 ${isDetectorActive ? 'animate-ping' : ''}`} />
            <span className="hidden sm:inline tracking-wide">
              {isDetectorActive ? 'Listening for Threats...' : 'AI Audio Monitor'}
            </span>
          </button>

          <button
            onClick={handleShareLink}
            className="p-3.5 rounded-2xl glass-panel border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/10 shadow-[0_0_20px_rgba(6,182,212,0.15)] hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline tracking-wide">Copy trip details</span>
          </button>

          <button
            onClick={()=>{if(!isRideSimulation && confirm('Activate a real SOS alert?'))triggerSOS()}} disabled={isRideSimulation}
            className="p-3.5 rounded-2xl bg-rose-600/90 backdrop-blur-md border border-rose-500 hover:bg-rose-500 text-white shadow-[0_0_25px_rgba(244,63,94,0.4)] hover:shadow-[0_0_35px_rgba(244,63,94,0.6)] hover:scale-105 transition-all text-xs font-outfit font-bold flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 animate-pulse-glow" />
            <span className="hidden sm:inline tracking-wide">Instant SOS</span>
          </button>
          </>}
        </div>

        <ReportHazardFAB />

        {/* Safety Deviation Indicator (compact, floating on map) */}
        {journeyState.isSessionActive && journeyState.deviationDistance > 0 && (
          <div className="absolute top-6 left-6 z-20">
            <SafetyRecordingIndicator
              safetyState={journeyState.safetyState}
              mediaStatus={journeyState.mediaStatus}
              deviationDistance={journeyState.deviationDistance}
              locationSharingActive={journeyState.locationSharingActive}
              driverAcknowledged={journeyState.driverAcknowledged}
              isCompact
            />
          </div>
        )}
      </div>

      {/* Deviation Alert Modal */}
      <DeviationAlertModal
        isVisible={journeyState.showDeviationAlert}
        deviationDistance={journeyState.deviationDistance}
        deviationDuration={journeyState.deviationDuration}
        onRecalculate={handleDeviationRecalculate}
        onContinue={continueAnyway}
        onSOS={handleDeviationSOS}
        onClose={continueAnyway}
      />

      {/* Live Dashcam UI */}
      {showDashcam && (
        <LiveDashcam onClose={() => setShowDashcam(false)} />
      )}

      {/* Fake Call Overlay */}
      {showFakeCall && (
        <FakeCallOverlay onClose={() => setShowFakeCall(false)} />
      )}

      {/* AR Navigation Overlay */}
      {showAR && (
        <ARNavigationOverlay onClose={() => setShowAR(false)} activeRoute={selectedRoute} />
      )}

      {/* Safety Timer Modal */}
      <SafetyTimerModal 
        isOpen={showSafetyTimer} 
        onClose={() => setShowSafetyTimer(false)} 
      />
    </div>
  );
};
