import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { RouteOption, IncidentReport, SafePlace } from '../types';
import { MOCK_ROUTES } from '../data/mockRoutes';
import { MOCK_INCIDENTS } from '../data/mockIncidents';
import { MOCK_SAFE_PLACES } from '../data/mockSafePlaces';
import { io } from 'socket.io-client';
import { useToast } from './ToastContext';

export const globalSocket = io({
  path: '/socket.io',
  transports: ['websocket'],
  autoConnect: false, // Don't connect until the component mounts and reads the JWT token
  auth: {
    token: ''
  }
});
globalSocket.on('connect', () => {
  console.log('Connected to SafePath Backend via WebSockets');
});

interface SafetyContextType {
  isShakeSosActive: boolean;
  setIsShakeSosActive: (enabled: boolean) => void;
  isSOSActive: boolean;
  isGuardianModeActive: boolean;
  isNavigating: boolean;
  activeRoute: RouteOption | null;
  setActiveRoute: (route: RouteOption | null) => void;
  globalRoutes: RouteOption[];
  setGlobalRoutes: (routes: RouteOption[]) => void;
  userLocation: [number, number];
  setUserLocation: (loc: [number, number]) => void;
  globalIncidents: IncidentReport[];
  addIncident: (incident: IncidentReport) => void;
  globalSafePlaces: SafePlace[];
  addSafePlace: (place: SafePlace) => void;
  guardianShareLink: string;
  isAudioSirenPlaying: boolean;
  isFakeCallActive: boolean;
  fakeCallerName: string;
  triggerSOS: () => void;
  cancelSOS: (pin?: string) => boolean;
  toggleSiren: () => void;
  triggerFakeCall: (callerName?: string) => void;
  endFakeCall: () => void;
  startNavigation: (route: RouteOption) => void;
  stopNavigation: () => void;
  toggleGuardianMode: () => void;
  isGPSSimulationEnabled: boolean;
  setIsGPSSimulationEnabled: (enabled: boolean) => void;
}

const SafetyContext = createContext<SafetyContextType | undefined>(undefined);

export const SafetyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {

  const [isShakeSosActive, setShakeActive] = useState(false);
  const shakeEnabled = useRef(false);
  const shakeGeneration = useRef(0);
  const setIsShakeSosActive = async (enabled: boolean) => {
    const generation = ++shakeGeneration.current;
    if (enabled) {
      const motion = window.DeviceMotionEvent as typeof DeviceMotionEvent & {requestPermission?: () => Promise<string>};
      if (!motion) { window.alert('Motion sensor is unavailable in this browser.'); return; }
      try { if (motion.requestPermission && await motion.requestPermission() !== 'granted') { window.alert('Motion permission was not granted. Shake SOS remains off.'); return; } }
      catch { window.alert('Motion permission unavailable. Shake SOS remains off.'); return; }
    }
    if (generation !== shakeGeneration.current) return;
    shakeEnabled.current = enabled; setShakeActive(enabled);
  };
  const [isGuardianModeActive, setIsGuardianModeActive] = useState<boolean>(true);
  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [isGPSSimulationEnabled, setIsGPSSimulationEnabled] = useState<boolean>(true);
  const [globalRoutes, setGlobalRoutes] = useState<RouteOption[]>(MOCK_ROUTES);
  
  // Read initial values from localStorage to support cross-tab Guardian sync
  const [activeRoute, setActiveRoute] = useState<RouteOption | null>(() => {
    try {
      const saved = localStorage.getItem('demo_activeRoute');
      return saved ? JSON.parse(saved) : MOCK_ROUTES[0];
    } catch {
      return MOCK_ROUTES[0];
    }
  });

  const [userLocation, setUserLocation] = useState<[number, number]>(() => {
    try {
      const saved = localStorage.getItem('demo_userLocation');
      return saved ? JSON.parse(saved) : [40.7128, -74.0060];
    } catch {
      return [40.7128, -74.0060];
    }
  });

  const [isSOSActive, setIsSOSActive] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('demo_isSOSActive');
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });
  const [globalIncidents, setGlobalIncidents] = useState<IncidentReport[]>(MOCK_INCIDENTS);
  const [globalSafePlaces, setGlobalSafePlaces] = useState<SafePlace[]>(MOCK_SAFE_PLACES);
  const [guardianShareLink] = useState<string>(`${window.location.origin}/track/live_trk_98a72f`);
  
  const addIncident = (incident: IncidentReport) => {
    setGlobalIncidents(prev => [...prev, incident]);
  };

  const addSafePlace = (place: SafePlace) => {
    setGlobalSafePlaces(prev => [...prev, place]);
  };
  
  const [isAudioSirenPlaying, setIsAudioSirenPlaying] = useState<boolean>(false);
  const [isFakeCallActive, setIsFakeCallActive] = useState<boolean>(false);
  const [fakeCallerName, setFakeCallerName] = useState<string>('Mom');
  
  const { showToast } = useToast();

  
  // Ref for userLocation to prevent stale closures inside useEffect listeners
  const locationRef = useRef<[number, number]>(userLocation);
  useEffect(() => {
    locationRef.current = userLocation;
    localStorage.setItem('demo_userLocation', JSON.stringify(userLocation));
  }, [userLocation]);

  useEffect(() => {
    localStorage.setItem('demo_isSOSActive', JSON.stringify(isSOSActive));
  }, [isSOSActive]);

  useEffect(() => {
    if (activeRoute) {
      localStorage.setItem('demo_activeRoute', JSON.stringify(activeRoute));
    } else {
      localStorage.removeItem('demo_activeRoute');
    }
  }, [activeRoute]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'demo_userLocation' && e.newValue) {
        try { setUserLocation(JSON.parse(e.newValue)); } catch (e) {}
      }
      if (e.key === 'demo_isSOSActive' && e.newValue) {
        try { setIsSOSActive(JSON.parse(e.newValue)); } catch (e) {}
      }
      if (e.key === 'demo_activeRoute' && e.newValue) {
        try { setActiveRoute(JSON.parse(e.newValue)); } catch (e) {}
      }
    };
    window.addEventListener('storage', handleStorage);
    
    // Initial load from storage just in case this is the new tab
    try {
      const storedLoc = localStorage.getItem('demo_userLocation');
      if (storedLoc) setUserLocation(JSON.parse(storedLoc));
      const storedSOS = localStorage.getItem('demo_isSOSActive');
      if (storedSOS) setIsSOSActive(JSON.parse(storedSOS));
      const storedRoute = localStorage.getItem('demo_activeRoute');
      if (storedRoute) setActiveRoute(JSON.parse(storedRoute));
    } catch(e) {}

    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Web Audio API Synth Oscillator for Emergency Siren sound
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);

  const startSirenSound = () => {
    try {
      if (oscRef.current) {
        stopSirenSound(); // Stop any existing siren before starting a new one to prevent overlaps!
      }
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1400, ctx.currentTime + 0.5);
      
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
      setIsAudioSirenPlaying(true);
    } catch {
      console.log('Audio Context initialization blocked or not supported');
    }
  };

  const stopSirenSound = () => {
    if (oscRef.current) {
      try {
        oscRef.current.stop();
        oscRef.current.disconnect();
      } catch {}
      oscRef.current = null;
    }
    setIsAudioSirenPlaying(false);
  };

  const toggleSiren = () => {
    if (isAudioSirenPlaying) {
      stopSirenSound();
    } else {
      startSirenSound();
    }
  };

  // The hosted academic prototype does not dispatch emergency services.
  // Do not send simulated GPS or start covert camera capture on hold/shake activation.
  const triggerSOS = () => {
    setIsSOSActive(true);
    startSirenSound();
  };

  const cancelSOS = (pin?: string): boolean => {
    if (pin !== '1234' && pin !== '9999') return false;
    setIsSOSActive(false);
    stopSirenSound();
    return true;
  };

  const triggerFakeCall = (callerName: string = 'Mom') => {
    setFakeCallerName(callerName);
    setIsFakeCallActive(true);
  };

  const endFakeCall = () => {
    setIsFakeCallActive(false);
  };

  const startNavigation = (route: RouteOption) => {
    setActiveRoute(route);
    setIsNavigating(true);
  };

  const stopNavigation = () => {
    setIsNavigating(false);
  };

  const toggleGuardianMode = () => {
    setIsGuardianModeActive((prev) => !prev);
  };

  // Setup WebSockets & Hardware Triggers. Voice SOS is opt-in on the SOS page.
  useEffect(() => {
    
    // 1. WebSocket Setup
    const token = localStorage.getItem('safepath_token');
    if (token) {
      // @ts-ignore - auth is an object
      globalSocket.auth = {token};
      globalSocket.connect();
    }

    // 2. Shake-to-Trigger Setup (Phase 2)
    let lastShakeTime = 0;
    let shakeSamples: number[] = [];
    let lastSample = 0;
    let generation = -1;
    const handleDeviceMotion = (event: DeviceMotionEvent) => {
      if (generation !== shakeGeneration.current) { generation=shakeGeneration.current; shakeSamples=[]; lastSample=0; }
      if (!shakeEnabled.current) return;
      const { acceleration } = event;
      if (acceleration && acceleration.x !== null && acceleration.y !== null && acceleration.z !== null) {
        const magnitude = Math.sqrt(
          Math.pow(acceleration.x, 2) + 
          Math.pow(acceleration.y, 2) + 
          Math.pow(acceleration.z, 2)
        );
        // If shaking violently (magnitude > 15 m/s^2)
        if (magnitude > 15) {
          const now = Date.now();
          if (now - lastSample < 250) return;
          lastSample = now;
          shakeSamples = shakeSamples.filter(time => now-time < 2000);
          shakeSamples.push(now);
          if (shakeSamples.length >= 3 && now - lastShakeTime > 5000) {
            shakeSamples = []; // 5 second cooldown
            console.log('📳 Violent shaking detected! Triggering SOS.');
            triggerSOS();
            lastShakeTime = now;
          }
        }
      }
    };
    window.addEventListener('devicemotion', handleDeviceMotion);

    return () => {
      stopSirenSound();
      window.removeEventListener('devicemotion', handleDeviceMotion);
      
      if (globalSocket.connected) {
        globalSocket.disconnect();
      }
    };
  }, []);

  return (
    <SafetyContext.Provider
      value={{
        isShakeSosActive,
        setIsShakeSosActive,
        isSOSActive,
        isGuardianModeActive,
        isNavigating,
        activeRoute,
        setActiveRoute,
        globalRoutes,
        setGlobalRoutes,
        userLocation,
        setUserLocation,
        globalIncidents,
        addIncident,
        globalSafePlaces,
        addSafePlace,
        guardianShareLink,
        isAudioSirenPlaying,
        isFakeCallActive,
        fakeCallerName,
        triggerSOS,
        cancelSOS,
        toggleSiren,
        triggerFakeCall,
        endFakeCall,
        startNavigation,
        stopNavigation,
        toggleGuardianMode,
        isGPSSimulationEnabled,
        setIsGPSSimulationEnabled
      }}
    >
      {children}
    </SafetyContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSafety = () => {
  const context = useContext(SafetyContext);
  if (context === undefined) {
    throw new Error('useSafety must be used within a SafetyProvider');
  }
  return context;
};
