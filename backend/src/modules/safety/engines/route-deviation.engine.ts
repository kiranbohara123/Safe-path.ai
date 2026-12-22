import { DEVIATION_CONFIG } from '../route-deviation.config';
import { SafetyState } from '../safety-session.model';

export interface GPSReading {
  latitude: number;
  longitude: number;
  accuracy: number;
  speed?: number;
  heading?: number;
  timestamp: number;
  sequenceId?: number;
}

export interface DeviationResult {
  distanceFromRoute: number;
  nearestRoutePoint: [number, number]; // [lat, lng]
  nearestSegmentIndex: number;
  isOnRoute: boolean;
  isMinorDeviation: boolean;
  isPersistentDeviation: boolean;
  confidence: LocationConfidence;
}

export enum LocationConfidence {
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
}

export interface DeviationEngineState {
  isDeviating: boolean;
  distance: number;
  duration: number; // seconds
  consecutiveReadings: number;
  startTime: number | null;
  userContinuedAnyway: boolean;
  lastValidPosition?: [number, number];
  lastValidTimestamp?: number;
  confidence: LocationConfidence;
}

export interface StateMachineState {
  currentState: SafetyState;
  deviation: DeviationEngineState;
  lastWarningTime: number | null;
  lastDriverNotifyTime: number | null;
}

// ─── Transition Validation Matrix ────────────────────────────
const VALID_TRANSITIONS: Record<SafetyState, SafetyState[]> = {
  [SafetyState.IDLE]: [SafetyState.NAVIGATING, SafetyState.RESOLVED, SafetyState.SOS_ACTIVE],
  [SafetyState.NAVIGATING]: [SafetyState.MINOR_DEVIATION, SafetyState.USER_WARNED, SafetyState.RESOLVED, SafetyState.SOS_ACTIVE],
  [SafetyState.MINOR_DEVIATION]: [SafetyState.NAVIGATING, SafetyState.USER_WARNED, SafetyState.RESOLVED, SafetyState.SOS_ACTIVE],
  [SafetyState.USER_WARNED]: [SafetyState.NAVIGATING, SafetyState.PERSISTENT_DEVIATION, SafetyState.RESOLVED, SafetyState.SOS_ACTIVE],
  [SafetyState.PERSISTENT_DEVIATION]: [SafetyState.NAVIGATING, SafetyState.DRIVER_NOTIFIED, SafetyState.RESOLVED, SafetyState.SOS_ACTIVE],
  [SafetyState.DRIVER_NOTIFIED]: [SafetyState.NAVIGATING, SafetyState.EVIDENCE_SHARING, SafetyState.SOS_ACTIVE, SafetyState.RESOLVED],
  [SafetyState.EVIDENCE_SHARING]: [SafetyState.NAVIGATING, SafetyState.SOS_ACTIVE, SafetyState.RESOLVED],
  [SafetyState.SOS_ACTIVE]: [SafetyState.RESOLVED],
  [SafetyState.RESOLVED]: [], // Terminal state
};

export function isValidTransition(from: SafetyState, to: SafetyState): boolean {
  if (from === to) return true;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

// ─── Haversine Distance ──────────────────────────────────────
export function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371000;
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
function pointToSegmentDistance(
  px: number, py: number,
  ax: number, ay: number,
  bx: number, by: number
): { distance: number; nearestPoint: [number, number] } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return {
      distance: haversineDistance(px, py, ax, ay),
      nearestPoint: [ax, ay],
    };
  }

  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const nearestLat = ax + t * dx;
  const nearestLng = ay + t * dy;

  return {
    distance: haversineDistance(px, py, nearestLat, nearestLng),
    nearestPoint: [nearestLat, nearestLng],
  };
}

// ─── Confidence Evaluation ───────────────────────────────────
export function evaluateConfidence(gps: GPSReading, machine: StateMachineState): LocationConfidence {
  // If accuracy is terrible, it's low confidence immediately
  if (gps.accuracy > DEVIATION_CONFIG.MAX_GPS_ACCURACY_METERS) {
    return LocationConfidence.LOW;
  }

  // If we have a previous valid position, check for spatial jitter
  if (machine.deviation.lastValidPosition && machine.deviation.lastValidTimestamp) {
    const distToLast = haversineDistance(
      gps.latitude, gps.longitude,
      machine.deviation.lastValidPosition[0], machine.deviation.lastValidPosition[1]
    );
    const timeDiffSec = Math.max(1, (gps.timestamp - machine.deviation.lastValidTimestamp) / 1000);
    const implicitSpeed = distToLast / timeDiffSec;

    // If speed is impossibly high (>150m/s = 540km/h), it's a GPS bounce (jitter)
    if (implicitSpeed > 150) {
      return LocationConfidence.LOW;
    }
  }

  if (gps.accuracy <= 20) return LocationConfidence.HIGH;
  if (gps.accuracy <= 50) return LocationConfidence.MEDIUM;
  return LocationConfidence.LOW;
}

// ─── Calculate Deviation from Route ──────────────────────────
export function calculateDeviation(
  gps: GPSReading,
  routeCoordinates: [number, number][],
  machine: StateMachineState
): DeviationResult {
  const confidence = evaluateConfidence(gps, machine);

  if (!routeCoordinates || routeCoordinates.length < 2) {
    return {
      distanceFromRoute: 0,
      nearestRoutePoint: [gps.latitude, gps.longitude],
      nearestSegmentIndex: 0,
      isOnRoute: true,
      isMinorDeviation: false,
      isPersistentDeviation: false,
      confidence
    };
  }

  let minDistance = Infinity;
  let nearestPoint: [number, number] = routeCoordinates[0];
  let nearestIndex = 0;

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
    confidence
  };
}

export function createInitialState(): StateMachineState {
  return {
    currentState: SafetyState.NAVIGATING,
    deviation: {
      isDeviating: false,
      distance: 0,
      duration: 0,
      consecutiveReadings: 0,
      startTime: null,
      userContinuedAnyway: false,
      confidence: LocationConfidence.HIGH
    },
    lastWarningTime: null,
    lastDriverNotifyTime: null,
  };
}

export interface StateTransition {
  newState: SafetyState;
  action: 'none' | 'warn_user' | 'notify_driver' | 'start_evidence' | 'trigger_sos' | 'back_on_route';
  machineState: StateMachineState;
  reason?: string;
}

export function processGPSReading(
  gps: GPSReading,
  routeCoordinates: [number, number][],
  currentMachine: StateMachineState
): StateTransition {
  const now = gps.timestamp;
  const machine: StateMachineState = {
    ...currentMachine,
    deviation: { ...currentMachine.deviation }
  };

  if (machine.currentState === SafetyState.SOS_ACTIVE || machine.currentState === SafetyState.RESOLVED) {
    return { newState: machine.currentState, action: 'none', machineState: machine, reason: 'Terminal state' };
  }

  const deviation = calculateDeviation(gps, routeCoordinates, machine);
  
  // High/Medium confidence locations update our last valid position anchor
  if (deviation.confidence !== LocationConfidence.LOW) {
    machine.deviation.lastValidPosition = [gps.latitude, gps.longitude];
    machine.deviation.lastValidTimestamp = gps.timestamp;
  }
  
  machine.deviation.confidence = deviation.confidence;
  machine.deviation.distance = deviation.distanceFromRoute;
  machine.deviation.isDeviating = !deviation.isOnRoute;

  // ── LOW CONFIDENCE ─────────────────────
  // We do not escalate deviations based solely on low-confidence readings.
  if (deviation.confidence === LocationConfidence.LOW) {
    // If we're already on-route, stay on route.
    // If we're already deviating, we just retain state but don't increment consecutive deviations.
    return { newState: machine.currentState, action: 'none', machineState: machine, reason: 'Low confidence observation ignored for escalation' };
  }

  // ── RECOVERY: User is back on route ─────────────────────
  if (deviation.distanceFromRoute < DEVIATION_CONFIG.RECOVERY_METERS) {
    if (machine.currentState !== SafetyState.NAVIGATING && machine.currentState !== SafetyState.IDLE) {
      if (isValidTransition(machine.currentState, SafetyState.NAVIGATING)) {
        machine.currentState = SafetyState.NAVIGATING;
        machine.deviation.consecutiveReadings = 0;
        machine.deviation.startTime = null;
        machine.deviation.duration = 0;
        machine.deviation.userContinuedAnyway = false;
        return { newState: SafetyState.NAVIGATING, action: 'back_on_route', machineState: machine, reason: 'Returned to route' };
      }
    }
    machine.deviation.consecutiveReadings = 0;
    machine.deviation.startTime = null;
    machine.deviation.duration = 0;
    return { newState: SafetyState.NAVIGATING, action: 'none', machineState: machine };
  }

  // ── ON ROUTE (small noise) ──────────────────────────────
  if (deviation.isOnRoute) {
    machine.deviation.consecutiveReadings = 0;
    machine.deviation.startTime = null;
    machine.deviation.duration = 0;
    return { newState: SafetyState.NAVIGATING, action: 'none', machineState: machine };
  }

  // ── DEVIATION DETECTED ──────────────────────────────────
  machine.deviation.consecutiveReadings++;

  if (!machine.deviation.startTime) {
    machine.deviation.startTime = now;
  }
  machine.deviation.duration = (now - machine.deviation.startTime) / 1000;

  if (machine.deviation.consecutiveReadings < DEVIATION_CONFIG.MIN_CONSECUTIVE_DEVIATIONS) {
    if (machine.currentState === SafetyState.NAVIGATING && isValidTransition(SafetyState.NAVIGATING, SafetyState.MINOR_DEVIATION)) {
      machine.currentState = SafetyState.MINOR_DEVIATION;
    }
    return { newState: machine.currentState, action: 'none', machineState: machine, reason: 'Building consecutive deviations' };
  }

  // ── MINOR DEVIATION ─────────────────────
  if (deviation.isMinorDeviation && machine.deviation.duration < DEVIATION_CONFIG.MINOR_PERSISTENCE_SECONDS) {
    if (isValidTransition(machine.currentState, SafetyState.MINOR_DEVIATION)) {
      machine.currentState = SafetyState.MINOR_DEVIATION;
      return { newState: SafetyState.MINOR_DEVIATION, action: 'none', machineState: machine };
    }
  }

  // ── USER WARNING ─────────────────
  if (machine.deviation.duration >= DEVIATION_CONFIG.MINOR_PERSISTENCE_SECONDS &&
      machine.currentState !== SafetyState.USER_WARNED &&
      machine.currentState !== SafetyState.PERSISTENT_DEVIATION &&
      machine.currentState !== SafetyState.DRIVER_NOTIFIED &&
      machine.currentState !== SafetyState.EVIDENCE_SHARING &&
      !machine.deviation.userContinuedAnyway) {
    if (!machine.lastWarningTime || (now - machine.lastWarningTime) / 1000 > DEVIATION_CONFIG.WARNING_COOLDOWN_SECONDS) {
      if (isValidTransition(machine.currentState, SafetyState.USER_WARNED)) {
        machine.currentState = SafetyState.USER_WARNED;
        machine.lastWarningTime = now;
        return { newState: SafetyState.USER_WARNED, action: 'warn_user', machineState: machine, reason: 'Deviation duration exceeded warning threshold' };
      }
    }
  }

  // ── PERSISTENT DEVIATION ─
  if (machine.deviation.duration >= DEVIATION_CONFIG.PERSISTENT_DURATION_SECONDS &&
      (machine.currentState === SafetyState.USER_WARNED || machine.deviation.userContinuedAnyway)) {
    if (machine.currentState !== SafetyState.PERSISTENT_DEVIATION &&
        machine.currentState !== SafetyState.DRIVER_NOTIFIED &&
        machine.currentState !== SafetyState.EVIDENCE_SHARING) {
      if (isValidTransition(machine.currentState, SafetyState.PERSISTENT_DEVIATION)) {
        machine.currentState = SafetyState.PERSISTENT_DEVIATION;
        return { newState: SafetyState.PERSISTENT_DEVIATION, action: 'none', machineState: machine, reason: 'Deviation persisted past persistence threshold' };
      }
    }
  }

  // ── DRIVER NOTIFICATION ─
  if (machine.currentState === SafetyState.PERSISTENT_DEVIATION) {
    if (!machine.lastDriverNotifyTime ||
        (now - machine.lastDriverNotifyTime) / 1000 > DEVIATION_CONFIG.DRIVER_NOTIFY_COOLDOWN_SECONDS) {
      if (isValidTransition(machine.currentState, SafetyState.DRIVER_NOTIFIED)) {
        machine.currentState = SafetyState.DRIVER_NOTIFIED;
        machine.lastDriverNotifyTime = now;
        return { newState: SafetyState.DRIVER_NOTIFIED, action: 'notify_driver', machineState: machine, reason: 'Driver notification triggered by persistent deviation' };
      }
    }
  }

  return { newState: machine.currentState, action: 'none', machineState: machine };
}

// ─── Force SOS State ─────────────────────────────────────────
export function forceSOSState(machine: StateMachineState, authorized: boolean = true): StateMachineState {
  if (!authorized) return machine; // Cannot arbitrary trigger SOS unless explicitly authorized
  if (!isValidTransition(machine.currentState, SafetyState.SOS_ACTIVE)) {
     return machine; // E.g., already resolved
  }
  return {
    ...machine,
    currentState: SafetyState.SOS_ACTIVE,
  };
}

// ─── User Continued Anyway ───────────────────────────────────
export function userContinuedAnyway(machine: StateMachineState): StateMachineState {
  if (!isValidTransition(machine.currentState, SafetyState.NAVIGATING)) {
    return machine;
  }
  const updatedMachine = {
    ...machine,
    currentState: SafetyState.NAVIGATING,
    deviation: { ...machine.deviation, userContinuedAnyway: true },
    lastWarningTime: Date.now(),
  };
  return updatedMachine;
}

// ─── Force Resolved ──────────────────────────────────────────
export function forceResolved(machine: StateMachineState): StateMachineState {
  if (!isValidTransition(machine.currentState, SafetyState.RESOLVED)) {
    return machine;
  }
  const updatedMachine = {
    ...machine,
    currentState: SafetyState.RESOLVED,
    deviation: {
      ...machine.deviation,
      distance: 0,
      duration: 0,
      consecutiveReadings: 0,
      startTime: null,
      isDeviating: false
    }
  };
  return updatedMachine;
}
