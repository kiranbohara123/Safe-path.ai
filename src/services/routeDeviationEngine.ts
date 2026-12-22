/**
 * SafePath AI — Route Deviation Engine
 * 
 * Pure geospatial + state machine logic for detecting and classifying
 * route deviations. No React, no side effects — just math and state.
 */

import { DEVIATION_CONFIG } from './routeDeviationConfig';

// ─── Safety States ───────────────────────────────────────────
export const SafetyState = {
  IDLE: 'IDLE',
  NAVIGATING: 'NAVIGATING',
  MINOR_DEVIATION: 'MINOR_DEVIATION',
  USER_WARNED: 'USER_WARNED',
  PERSISTENT_DEVIATION: 'PERSISTENT_DEVIATION',
  DRIVER_NOTIFIED: 'DRIVER_NOTIFIED',
  EVIDENCE_SHARING: 'EVIDENCE_SHARING',
  SOS_ACTIVE: 'SOS_ACTIVE',
  RESOLVED: 'RESOLVED',
} as const;

export type SafetyState = typeof SafetyState[keyof typeof SafetyState];

export interface GPSReading {
  latitude: number;
  longitude: number;
  accuracy: number;
  speed?: number;
  heading?: number;
  timestamp: number;
}

export interface DeviationResult {
  distanceFromRoute: number;
  nearestRoutePoint: [number, number]; // [lat, lng]
  nearestSegmentIndex: number;
  isOnRoute: boolean;
  isMinorDeviation: boolean;
  isPersistentDeviation: boolean;
}

export interface StateMachineState {
  currentState: SafetyState;
  deviationDistance: number;
  deviationDuration: number; // seconds
  consecutiveDeviations: number;
  deviationStartTime: number | null;
  lastWarningTime: number | null;
  lastDriverNotifyTime: number | null;
  userContinuedAnyway: boolean;
}

// ─── Haversine Distance ──────────────────────────────────────
export function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ─── Point-to-Segment Distance ───────────────────────────────
// Projects the point onto the line segment and returns the closest distance.
function pointToSegmentDistance(
  px: number, py: number,
  ax: number, ay: number,
  bx: number, by: number
): { distance: number; nearestPoint: [number, number] } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    // Segment is a point
    return {
      distance: haversineDistance(px, py, ax, ay),
      nearestPoint: [ax, ay],
    };
  }

  // Parametric projection
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const nearestLat = ax + t * dx;
  const nearestLng = ay + t * dy;

  return {
    distance: haversineDistance(px, py, nearestLat, nearestLng),
    nearestPoint: [nearestLat, nearestLng],
  };
}

// ─── Calculate Deviation from Route ──────────────────────────
// Route coordinates are in [lat, lng] format (matching the app's convention).
export function calculateDeviation(
  gps: GPSReading,
  routeCoordinates: [number, number][]
): DeviationResult {
  if (!routeCoordinates || routeCoordinates.length < 2) {
    return {
      distanceFromRoute: 0,
      nearestRoutePoint: [gps.latitude, gps.longitude],
      nearestSegmentIndex: 0,
      isOnRoute: true,
      isMinorDeviation: false,
      isPersistentDeviation: false,
    };
  }

  let minDistance = Infinity;
  let nearestPoint: [number, number] = routeCoordinates[0];
  let nearestIndex = 0;

  // Check distance to each segment of the polyline
  for (let i = 0; i < routeCoordinates.length - 1; i++) {
    const [aLat, aLng] = routeCoordinates[i];
    const [bLat, bLng] = routeCoordinates[i + 1];

    const result = pointToSegmentDistance(
      gps.latitude, gps.longitude,
      aLat, aLng,
      bLat, bLng
    );

    if (result.distance < minDistance) {
      minDistance = result.distance;
      nearestPoint = result.nearestPoint;
      nearestIndex = i;
    }
  }

  // Account for GPS accuracy — effective deviation = max(0, distance - accuracy)
  const effectiveDeviation = Math.max(0, minDistance - (gps.accuracy || 0));

  return {
    distanceFromRoute: effectiveDeviation,
    nearestRoutePoint: nearestPoint,
    nearestSegmentIndex: nearestIndex,
    isOnRoute: effectiveDeviation < DEVIATION_CONFIG.MINOR_DEVIATION_METERS,
    isMinorDeviation:
      effectiveDeviation >= DEVIATION_CONFIG.MINOR_DEVIATION_METERS &&
      effectiveDeviation < DEVIATION_CONFIG.WARNING_DEVIATION_METERS,
    isPersistentDeviation: effectiveDeviation >= DEVIATION_CONFIG.WARNING_DEVIATION_METERS,
  };
}

// ─── State Machine ───────────────────────────────────────────
export function createInitialState(): StateMachineState {
  return {
    currentState: SafetyState.NAVIGATING,
    deviationDistance: 0,
    deviationDuration: 0,
    consecutiveDeviations: 0,
    deviationStartTime: null,
    lastWarningTime: null,
    lastDriverNotifyTime: null,
    userContinuedAnyway: false,
  };
}

export interface StateTransition {
  newState: SafetyState;
  action: 'none' | 'warn_user' | 'notify_driver' | 'start_evidence' | 'trigger_sos' | 'back_on_route';
  machineState: StateMachineState;
}

export function processGPSReading(
  gps: GPSReading,
  routeCoordinates: [number, number][],
  currentMachine: StateMachineState
): StateTransition {
  const now = gps.timestamp;
  const machine = { ...currentMachine };

  // Filter out inaccurate GPS
  if (gps.accuracy > DEVIATION_CONFIG.MAX_GPS_ACCURACY_METERS) {
    return { newState: machine.currentState, action: 'none', machineState: machine };
  }

  // If SOS is active, nothing overrides it except RESOLVED
  if (machine.currentState === SafetyState.SOS_ACTIVE) {
    return { newState: SafetyState.SOS_ACTIVE, action: 'none', machineState: machine };
  }

  if (machine.currentState === SafetyState.RESOLVED) {
    return { newState: SafetyState.RESOLVED, action: 'none', machineState: machine };
  }

  const deviation = calculateDeviation(gps, routeCoordinates);
  machine.deviationDistance = deviation.distanceFromRoute;

  // ── RECOVERY: User is back on route ─────────────────────
  if (deviation.distanceFromRoute < DEVIATION_CONFIG.RECOVERY_METERS) {
    if (
      machine.currentState !== SafetyState.NAVIGATING &&
      machine.currentState !== SafetyState.IDLE
    ) {
      machine.currentState = SafetyState.NAVIGATING;
      machine.consecutiveDeviations = 0;
      machine.deviationStartTime = null;
      machine.deviationDuration = 0;
      machine.userContinuedAnyway = false;
      return { newState: SafetyState.NAVIGATING, action: 'back_on_route', machineState: machine };
    }
    machine.consecutiveDeviations = 0;
    machine.deviationStartTime = null;
    machine.deviationDuration = 0;
    return { newState: SafetyState.NAVIGATING, action: 'none', machineState: machine };
  }

  // ── ON ROUTE (small noise) ──────────────────────────────
  if (deviation.isOnRoute) {
    machine.consecutiveDeviations = 0;
    machine.deviationStartTime = null;
    machine.deviationDuration = 0;
    return { newState: SafetyState.NAVIGATING, action: 'none', machineState: machine };
  }

  // ── DEVIATION DETECTED ──────────────────────────────────
  machine.consecutiveDeviations++;

  // Start timing if this is a new deviation
  if (!machine.deviationStartTime) {
    machine.deviationStartTime = now;
  }
  machine.deviationDuration = (now - machine.deviationStartTime) / 1000;

  // Need minimum consecutive readings to avoid single-sample false positives
  if (machine.consecutiveDeviations < DEVIATION_CONFIG.MIN_CONSECUTIVE_DEVIATIONS) {
    if (machine.currentState === SafetyState.NAVIGATING) {
      machine.currentState = SafetyState.MINOR_DEVIATION;
    }
    return { newState: machine.currentState, action: 'none', machineState: machine };
  }

  // ── MINOR DEVIATION (just started) ─────────────────────
  if (deviation.isMinorDeviation && machine.deviationDuration < DEVIATION_CONFIG.MINOR_PERSISTENCE_SECONDS) {
    machine.currentState = SafetyState.MINOR_DEVIATION;
    return { newState: SafetyState.MINOR_DEVIATION, action: 'none', machineState: machine };
  }

  // ── USER WARNING (minor has persisted) ─────────────────
  if (machine.deviationDuration >= DEVIATION_CONFIG.MINOR_PERSISTENCE_SECONDS &&
      machine.currentState !== SafetyState.USER_WARNED &&
      machine.currentState !== SafetyState.PERSISTENT_DEVIATION &&
      machine.currentState !== SafetyState.DRIVER_NOTIFIED &&
      machine.currentState !== SafetyState.EVIDENCE_SHARING &&
      !machine.userContinuedAnyway) {
    // Check cooldown
    if (!machine.lastWarningTime || (now - machine.lastWarningTime) / 1000 > DEVIATION_CONFIG.WARNING_COOLDOWN_SECONDS) {
      machine.currentState = SafetyState.USER_WARNED;
      machine.lastWarningTime = now;
      return { newState: SafetyState.USER_WARNED, action: 'warn_user', machineState: machine };
    }
  }

  // ── PERSISTENT DEVIATION (warning was shown, still off route) ─
  if (machine.deviationDuration >= DEVIATION_CONFIG.PERSISTENT_DURATION_SECONDS &&
      (machine.currentState === SafetyState.USER_WARNED || machine.userContinuedAnyway)) {
    if (machine.currentState !== SafetyState.PERSISTENT_DEVIATION &&
        machine.currentState !== SafetyState.DRIVER_NOTIFIED &&
        machine.currentState !== SafetyState.EVIDENCE_SHARING) {
      machine.currentState = SafetyState.PERSISTENT_DEVIATION;
      return { newState: SafetyState.PERSISTENT_DEVIATION, action: 'none', machineState: machine };
    }
  }

  // ── DRIVER NOTIFICATION (persistent deviation confirmed) ─
  if (machine.currentState === SafetyState.PERSISTENT_DEVIATION) {
    if (!machine.lastDriverNotifyTime ||
        (now - machine.lastDriverNotifyTime) / 1000 > DEVIATION_CONFIG.DRIVER_NOTIFY_COOLDOWN_SECONDS) {
      machine.currentState = SafetyState.DRIVER_NOTIFIED;
      machine.lastDriverNotifyTime = now;
      return { newState: SafetyState.DRIVER_NOTIFIED, action: 'notify_driver', machineState: machine };
    }
  }

  return { newState: machine.currentState, action: 'none', machineState: machine };
}

// ─── Force SOS State ─────────────────────────────────────────
export function forceSOSState(machine: StateMachineState): StateMachineState {
  return {
    ...machine,
    currentState: SafetyState.SOS_ACTIVE,
  };
}

// ─── User Continued Anyway ───────────────────────────────────
export function userContinuedAnyway(machine: StateMachineState): StateMachineState {
  return {
    ...machine,
    currentState: SafetyState.NAVIGATING,
    userContinuedAnyway: true,
    lastWarningTime: Date.now(),
  };
}

// ─── Force Resolved ──────────────────────────────────────────
export function forceResolved(machine: StateMachineState): StateMachineState {
  return {
    ...machine,
    currentState: SafetyState.RESOLVED,
    deviationDistance: 0,
    deviationDuration: 0,
    consecutiveDeviations: 0,
    deviationStartTime: null,
  };
}
