import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import type { RouteOption, IncidentReport, SafePlace } from '../types';
import { MOCK_ROUTES } from '../data/mockRoutes';
import { MOCK_INCIDENTS } from '../data/mockIncidents';
import { MOCK_SAFE_PLACES } from '../data/mockSafePlaces';
import { io, Socket } from 'socket.io-client';
import { useToast } from './ToastContext';

export const globalSocket = io('/', {
  transports: ['websocket'],
  autoConnect: false, // Don't connect until the component mounts and reads the JWT token
  auth: {
    token: ''
  }
});
globalSocket.on('connect', () => {
  console.log('Connected to SafePath Backend via WebSockets');
});

// Web Speech API Types
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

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

// Track if recognition is already running to avoid StrictMode conflicts
let isRecognitionRunning = false;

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
  const recognitionRef = useRef<any>(null);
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
      await fetch('http://127.0.0.1:5000/api/v1/sos', {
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

  // Setup WebSockets & Speech Recognition & Hardware Triggers
  useEffect(() => {
    let isMounted = true;
    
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

    // 3. Speech Recognition & Audio Threat Detection Setup
    let voiceStream: MediaStream | undefined;
    let voiceAudio: AudioContext | undefined;
    const setupVoiceSOS = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        if (!isMounted) {stream.getTracks().forEach(t=>t.stop()); return;}
        voiceStream = stream;
        console.log('Microphone access granted for Voice SOS & Threat Detection.');

        // --- Audio Threat Detection (Phase 2) ---
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        voiceAudio = audioContext;
        const microphone = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        microphone.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        
        let lastAudioTriggerTime = 0;
        const checkAudioLevels = () => {
          if (!isMounted) return;
          analyser.getByteFrequencyData(dataArray);
          
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const average = sum / dataArray.length;

          // Only trigger if average > 180 AND the siren isn't currently playing!
          if (average > 180 && !oscRef.current) { 
            const now = Date.now();
            if (now - lastAudioTriggerTime > 10000) { // 10s cooldown
               console.log('🔊 Loud noise threat detected! Triggering SOS.');
               triggerSOS();
               lastAudioTriggerTime = now;
            }
          }
          requestAnimationFrame(checkAudioLevels);
        };
        checkAudioLevels();
        // ----------------------------------------

        // --- Original Web Speech API Voice SOS ---
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = false;
          recognition.lang = 'en-US';
          let retryCount = 0;

          recognition.onresult = (event: any) => {
            retryCount = 0; // Reset on success
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
              transcript += event.results[i][0].transcript.toLowerCase() + ' ';
            }
            console.log('Voice heard:', transcript);
            
            const triggers = ['safepath help', 'safe path help', 'help me', 'emergency', 'sos'];
            if (triggers.some(phrase => transcript.includes(phrase))) {
              console.log('🗣️ Voice command Triggered SOS!');
              triggerSOS();
            }
          };

          recognition.onerror = (event: any) => {
            if (event.error !== 'aborted') {
              console.warn('Speech recognition error:', event.error);
            }
            if (event.error === 'network') {
              retryCount++;
              console.warn(`Voice SOS: Transient network error with Speech API (Attempt ${retryCount}). Will attempt to reconnect with backoff...`);
            } else if (event.error === 'not-allowed' || event.error === 'audio-capture') {
              // Stop retrying if permission denied or no audio capture device
              retryCount = 10;
            }
          };

          recognition.onend = () => {
            try {
              if (isMounted) {
                // Exponential backoff to prevent rapid retry loops (max 30 seconds delay)
                const baseDelay = 1500;
                const delay = Math.min(baseDelay * Math.pow(2, Math.max(0, retryCount - 1)), 30000);
                
                setTimeout(() => {
                  if (isMounted) {
                    try {
                      recognition.start();
                    } catch (e) {
                      console.warn('Speech recognition restart failed', e);
                    }
                  }
                }, delay);
              }
            } catch (e) {}
          };

          recognitionRef.current = recognition;
          recognition.start();
          console.log('Voice SOS is now actively listening.');
        }
      } catch (err) {
        console.error('Microphone permission denied or not available:', err);
      }
    };

    if(localStorage.getItem('safepath_voice_opt_in')==='true') setupVoiceSOS();

    return () => {
      isMounted = false;
      voiceStream?.getTracks().forEach(t=>t.stop());
      void voiceAudio?.close();
      stopSirenSound();
      window.removeEventListener('devicemotion', handleDeviceMotion);
      
      if (globalSocket.connected) {
        globalSocket.disconnect();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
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
