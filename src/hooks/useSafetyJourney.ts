/**
 * SafePath AI — useSafetyJourney Hook
 * 
 * Orchestrates the socket communication, media recording, and UI state 
 * for a safety journey. It operates as a DUMB CLIENT to the authoritative 
 * backend state machine.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { globalSocket } from '../context/SafetyContext';
import { SafetyState } from '../services/routeDeviationEngine';
import { DEVIATION_CONFIG } from '../services/routeDeviationConfig';
import { MediaSafetyService, type MediaServiceStatus } from '../services/mediaSafetyService';

export interface SafetyJourneyState {
  sessionId: string | null;
  safetyState: SafetyState;
  deviationDistance: number;
  deviationDuration: number;
  isSessionActive: boolean;
  showDeviationAlert: boolean;
  driverAcknowledged: boolean;
  mediaStatus: MediaServiceStatus;
  locationSharingActive: boolean;
}

export interface SafetyConsentSettings {
  allowCamera: boolean;
  allowMicrophone: boolean;
  allowLocationSharing: boolean;
}

const DEFAULT_CONSENT: SafetyConsentSettings = {
  allowCamera: false,
  allowMicrophone: false,
  allowLocationSharing: true,
};

function loadConsent(): SafetyConsentSettings {
  try {
    const saved = localStorage.getItem('safepath_safety_consent');
    return saved ? { ...DEFAULT_CONSENT, ...JSON.parse(saved) } : DEFAULT_CONSENT;
  } catch {
    return DEFAULT_CONSENT;
  }
}

export function saveConsent(consent: SafetyConsentSettings) {
  localStorage.setItem('safepath_safety_consent', JSON.stringify(consent));
}

export function useSafetyJourney() {
  const [journeyState, setJourneyState] = useState<SafetyJourneyState>({
    sessionId: null,
    safetyState: SafetyState.IDLE,
    deviationDistance: 0,
    deviationDuration: 0,
    isSessionActive: false,
    showDeviationAlert: false,
    driverAcknowledged: false,
    mediaStatus: {
      isRecording: false,
      hasVideoPermission: false,
      hasAudioPermission: false,
      videoUnavailable: false,
      audioUnavailable: false,
      chunksSent: 0,
      lastError: null,
    },
    locationSharingActive: false,
  });

  const [consent, setConsent] = useState<SafetyConsentSettings>(loadConsent);
  const routeRef = useRef<[number, number][]>([]);
  const mediaServiceRef = useRef<MediaSafetyService | null>(null);
  const gpsWatchRef = useRef<number | null>(null);
  const lastLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  const sequenceIdRef = useRef<number>(0);

  // ─── Update consent and persist ──────────────────────────
  const updateConsent = useCallback((newConsent: SafetyConsentSettings) => {
    setConsent(newConsent);
    saveConsent(newConsent);
  }, []);

  // ─── Evidence Recording ──────────────────────────────────
  const startEvidenceRecording = useCallback(async (sessionId: string) => {
    const token = localStorage.getItem('safepath_token');
    if (!token) return;

    if (!mediaServiceRef.current) {
      mediaServiceRef.current = new MediaSafetyService((status) => {
        setJourneyState(prev => ({ ...prev, mediaStatus: status }));
      });
    }

    if (lastLocationRef.current) {
      mediaServiceRef.current.setLocation(
        lastLocationRef.current.lat,
        lastLocationRef.current.lng
      );
    }

    await mediaServiceRef.current.startRecording(sessionId, token, {
      video: consent.allowCamera,
      audio: consent.allowMicrophone,
    });
  }, [consent]);

  // ─── GPS Watching (Client -> Server) ─────────────────────
  const startGPSWatch = useCallback((sessionId: string) => {
    if (!navigator.geolocation) {
      console.warn('Geolocation not available');
      return;
    }

    sequenceIdRef.current = 0;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        sequenceIdRef.current++;
        lastLocationRef.current = { lat: position.coords.latitude, lng: position.coords.longitude };

        // Send immediately to backend. Server is authoritative.
        globalSocket.emit('safety:location_update', {
          sessionId,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed ?? undefined,
          heading: position.coords.heading ?? undefined,
          timestamp: position.timestamp,
          sequenceId: sequenceIdRef.current
        });
      },
      (error) => {
        console.warn('GPS error:', error.message);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 10000,
      }
    );

    gpsWatchRef.current = watchId;
  }, []);

  // ─── Start a safety journey session ──────────────────────
  const startJourney = useCallback(async (
    routeCoordinates: [number, number][],
    origin: [number, number],
    destination: [number, number],
    activeRouteId?: string,
    driverId?: string
  ) => {
    routeRef.current = routeCoordinates;

    const token = localStorage.getItem('safepath_token');
    if (!token) return;

    try {
      const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';
      const response = await fetch(`${apiBase}/api/v1/safety/session/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          origin: [origin[1], origin[0]], // [lng, lat] for GeoJSON
          destination: [destination[1], destination[0]],
          plannedRoute: routeCoordinates.map(([lat, lng]) => [lng, lat]), // convert to [lng, lat]
          activeRouteId,
          driverId,
          audioConsent: consent.allowMicrophone,
          videoConsent: consent.allowCamera,
          locationConsent: consent.allowLocationSharing,
        }),
      });

      if (!response.ok) throw new Error('Failed to start session');

      const data = await response.json();
      const sessionId = data.data.session._id;

      setJourneyState(prev => ({
        ...prev,
        sessionId,
        safetyState: SafetyState.NAVIGATING,
        isSessionActive: true,
        deviationDistance: 0,
        deviationDuration: 0,
        showDeviationAlert: false,
        driverAcknowledged: false,
        locationSharingActive: consent.allowLocationSharing,
      }));

      startGPSWatch(sessionId);
    } catch (error) {
      console.error('Failed to start safety journey:', error);
    }
  }, [consent, startGPSWatch]);

  // ─── User Actions ────────────────────────────────────────
  const recalculateRoute = useCallback(async (newRoute: [number, number][], activeRouteId?: string) => {
    routeRef.current = newRoute;

    setJourneyState(prev => ({
      ...prev,
      showDeviationAlert: false,
      safetyState: SafetyState.NAVIGATING,
      deviationDistance: 0,
      deviationDuration: 0,
    }));

    const token = localStorage.getItem('safepath_token');
    if (token && journeyState.sessionId) {
      try {
        const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';
        await fetch(`${apiBase}/api/v1/safety/session/${journeyState.sessionId}/route`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            plannedRoute: newRoute.map(([lat, lng]) => [lng, lat]),
            activeRouteId,
          }),
        });
      } catch (err) {
        console.error('Failed to update route on backend:', err);
      }
    }

    globalSocket.emit('safety:state_change', {
      sessionId: journeyState.sessionId,
      newState: SafetyState.NAVIGATING,
    });
  }, [journeyState.sessionId]);

  const continueAnyway = useCallback(() => {
    setJourneyState(prev => ({
      ...prev,
      showDeviationAlert: false,
    }));
    if (journeyState.sessionId) {
      globalSocket.emit('safety:state_change', {
        sessionId: journeyState.sessionId,
        newState: SafetyState.NAVIGATING,
      });
    }
  }, [journeyState.sessionId]);

  const activateSOS = useCallback(() => {
    setJourneyState(prev => ({
      ...prev,
      showDeviationAlert: false,
    }));

    if (journeyState.sessionId) {
      globalSocket.emit('safety:state_change', {
        sessionId: journeyState.sessionId,
        newState: SafetyState.SOS_ACTIVE,
      });
    }
  }, [journeyState.sessionId]);

  // ─── End Journey ─────────────────────────────────────────
  const endJourney = useCallback(async () => {
    if (gpsWatchRef.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchRef.current);
      gpsWatchRef.current = null;
    }

    if (mediaServiceRef.current) {
      mediaServiceRef.current.destroy();
      mediaServiceRef.current = null;
    }

    const token = localStorage.getItem('safepath_token');
    if (token && journeyState.sessionId) {
      try {
        const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';
        await fetch(`${apiBase}/api/v1/safety/session/${journeyState.sessionId}/end`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (err) {
        console.error('Failed to end session on backend:', err);
      }
    }

    setJourneyState({
      sessionId: null,
      safetyState: SafetyState.IDLE,
      deviationDistance: 0,
      deviationDuration: 0,
      isSessionActive: false,
      showDeviationAlert: false,
      driverAcknowledged: false,
      mediaStatus: {
        isRecording: false,
        hasVideoPermission: false,
        hasAudioPermission: false,
        videoUnavailable: false,
        audioUnavailable: false,
        chunksSent: 0,
        lastError: null,
      },
      locationSharingActive: false,
    });
  }, [journeyState.sessionId]);

  // ─── Listen for authoritative backend events ─────────────
  useEffect(() => {
    const handleAcknowledged = (data: any) => {
      if (data.sessionId === journeyState.sessionId) {
        setJourneyState(prev => ({ ...prev, driverAcknowledged: true }));
      }
    };

    const handleStateConfirmed = (data: any) => {
      if (data.sessionId === journeyState.sessionId) {
        setJourneyState(prev => {
          const nextState = { 
            ...prev, 
            safetyState: data.safetyState 
          };
          
          if (data.deviationDistance !== undefined) {
             nextState.deviationDistance = data.deviationDistance;
          }
          if (data.deviationDuration !== undefined) {
             nextState.deviationDuration = data.deviationDuration;
          }
          
          if (data.safetyState === SafetyState.USER_WARNED) {
            nextState.showDeviationAlert = true;
          } else if (data.safetyState === SafetyState.NAVIGATING || data.safetyState === SafetyState.IDLE) {
            nextState.showDeviationAlert = false;
          }

          if (data.safetyState === SafetyState.SOS_ACTIVE || data.safetyState === SafetyState.DRIVER_NOTIFIED || data.safetyState === SafetyState.EVIDENCE_SHARING) {
             if (consent.allowCamera || consent.allowMicrophone) {
                startEvidenceRecording(data.sessionId);
             }
          }

          return nextState;
        });
      }
    };

    const handleWarningDeviation = (data: any) => {
        setJourneyState(prev => ({ 
           ...prev, 
           showDeviationAlert: true,
           deviationDistance: data.deviationDistance,
           deviationDuration: data.deviationDuration
        }));
    };

    const handleReconnect = () => {
       if (journeyState.sessionId) {
         globalSocket.emit('safety:sync_state', { sessionId: journeyState.sessionId });
       }
    };

    globalSocket.on('safety:driver_acknowledged', handleAcknowledged);
    globalSocket.on('safety:state_confirmed', handleStateConfirmed);
    globalSocket.on('safety:warning_deviation', handleWarningDeviation);
    globalSocket.on('connect', handleReconnect); // Handle session recovery on reconnect

    // Perform initial sync if we are already connected and have a session
    if (globalSocket.connected && journeyState.sessionId) {
        globalSocket.emit('safety:sync_state', { sessionId: journeyState.sessionId });
    }

    return () => {
      globalSocket.off('safety:driver_acknowledged', handleAcknowledged);
      globalSocket.off('safety:state_confirmed', handleStateConfirmed);
      globalSocket.off('safety:warning_deviation', handleWarningDeviation);
      globalSocket.off('connect', handleReconnect);
    };
  }, [journeyState.sessionId, consent, startEvidenceRecording]);

  // ─── Cleanup on unmount ──────────────────────────────────
  useEffect(() => {
    return () => {
      if (gpsWatchRef.current !== null) {
        navigator.geolocation.clearWatch(gpsWatchRef.current);
      }
      if (mediaServiceRef.current) {
        mediaServiceRef.current.destroy();
      }
    };
  }, []);

  return {
    journeyState,
    consent,
    updateConsent,
    startJourney,
    endJourney,
    recalculateRoute,
    continueAnyway,
    activateSOS,
  };
}
