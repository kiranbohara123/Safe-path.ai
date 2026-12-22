import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { RouteOption, IncidentReport, SafePlace } from '../types';
import { MOCK_ROUTES } from '../data/mockRoutes';
import { MOCK_INCIDENTS } from '../data/mockIncidents';
import { MOCK_SAFE_PLACES } from '../data/mockSafePlaces';
import { io, Socket } from 'socket.io-client';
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

  const socketRef = useRef<Socket | null>(null);
  const dashcamRef = useRef<MediaRecorder | null>(null);
  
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

  const triggerSOS = async () => {
    setIsSOSActive(true);
    startSirenSound();
    
    // Start Live Dashcam Recording (Phase 3)
    try {
      if (!dashcamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        
        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0 && globalSocket) {
            // Secretly stream video chunks to backend
            globalSocket.emit('sos:dashcam_stream', e.data);
          }
        };
        mediaRecorder.start(1000); // chunk every 1 second
        dashcamRef.current = mediaRecorder;
        console.log('🎥 Live Dashcam streaming started automatically due to SOS.');
      }
    } catch (e) {
      console.error('Failed to start Live Dashcam:', e);
    }

    // Notify Backend via WebSockets
    if (globalSocket) {
      globalSocket.emit('sos:trigger', { 
        latitude: locationRef.current[0], 
        longitude: locationRef.current[1],
        batteryLevel: 50 // Mocking battery level for now
      });
    }

    // Trigger FCM Notifications via REST API
    const token = localStorage.getItem('safepath_token');
    if (!token) return;

    try {
      await fetch('/api/v1/sos', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          latitude: locationRef.current[0],
          longitude: locationRef.current[1],
          batteryLevel: 50
        })
      });
    } catch (e) {
      console.error('Failed to trigger SOS REST API', e);
    }
  };

  const cancelSOS = (pin?: string): boolean => {
    // Duress PIN (Fake Disarm)
    if (pin === '9999') {
      setIsSOSActive(false); // Hide the UI
      stopSirenSound(); // Stop the sound to make attacker think it worked
      
      console.log('🚨 DURESS PIN ENTERED - Silently keeping dashcam alive and notifying police');
      if (globalSocket) {
        globalSocket.emit('sos:duress', { 
          latitude: locationRef.current[0], 
          longitude: locationRef.current[1]
        });
      }
      return true; // Return success to UI so it closes the modal
    }

    // Default PIN: 1234
    if (pin !== '1234') {
      return false;
    }
    setIsSOSActive(false);
    stopSirenSound();
    
    // Stop Dashcam
    if (dashcamRef.current) {
      dashcamRef.current.stream.getTracks().forEach(t => t.stop());
      dashcamRef.current.stop();
      dashcamRef.current = null;
      console.log('🎥 Live Dashcam streaming stopped.');
    }

    if (socketRef.current) {
      socketRef.current.emit('sos_cancelled', { timestamp: new Date() });
    }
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
      socketRef.current = globalSocket;
    }

    // 2. Shake-to-Trigger Setup (Phase 2)
    let lastShakeTime = 0;
    const handleDeviceMotion = (event: DeviceMotionEvent) => {
      const { acceleration } = event;
      if (acceleration && acceleration.x && acceleration.y && acceleration.z) {
        const magnitude = Math.sqrt(
          Math.pow(acceleration.x, 2) + 
          Math.pow(acceleration.y, 2) + 
          Math.pow(acceleration.z, 2)
        );
        // If shaking violently (magnitude > 15 m/s^2)
        if (magnitude > 15) {
          const now = Date.now();
          if (now - lastShakeTime > 5000) { // 5 second cooldown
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
