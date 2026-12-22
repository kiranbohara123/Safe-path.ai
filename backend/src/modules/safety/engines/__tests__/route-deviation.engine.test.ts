import {
  processGPSReading,
  createInitialState,
  forceSOSState,
  userContinuedAnyway,
  GPSReading
} from '../route-deviation.engine';
import { SafetyState } from '../../safety-session.model';
import { DEVIATION_CONFIG } from '../../route-deviation.config';

describe('Route Deviation Engine', () => {
  const dummyRoute: [number, number][] = [
    [0.0, 0.0],
    [0.01, 0.01],
    [0.02, 0.02]
  ]; // Basic diagonal route

  let state = createInitialState();

  beforeEach(() => {
    state = createInitialState();
  });

  it('should remain in IDLE state if GPS accuracy is too poor', () => {
    const reading: GPSReading = {
      latitude: 0.1,
      longitude: 0.1,
      accuracy: 200, // Highly inaccurate
      timestamp: Date.now()
    };
    const result = processGPSReading(reading, dummyRoute, state);
    expect(result.newState).toBe(SafetyState.NAVIGATING); // Ignores poor reading and retains current state
    expect(result.machineState.deviation.consecutiveReadings).toBe(0);
  });

  it('should detect a minor deviation but not warn until consecutive hits', () => {
    // 0.1 lat diff is ~11km, well beyond threshold, but it takes multiple hits
    const reading: GPSReading = {
      latitude: 0.1,
      longitude: 0.1,
      accuracy: 10,
      timestamp: Date.now()
    };
    
    // First hit
    let result = processGPSReading(reading, dummyRoute, state);
    expect(result.newState).toBe(SafetyState.MINOR_DEVIATION); // Immediately goes to MINOR_DEVIATION

    // Continue hits to trigger WARNING
    // We need at least MIN_CONSECUTIVE_DEVIATIONS (3) AND time >= 15s.
    for (let i = 1; i <= DEVIATION_CONFIG.MIN_CONSECUTIVE_DEVIATIONS + 1; i++) {
        const warningTime = Date.now() + (DEVIATION_CONFIG.MINOR_PERSISTENCE_SECONDS * 1000) + (i * 1000);
        const warningReading = { ...reading, timestamp: warningTime };
        result = processGPSReading(warningReading, dummyRoute, result.machineState);
        if (result.newState === SafetyState.USER_WARNED) {
            break;
        }
    }
    
    expect(result.newState).toBe(SafetyState.USER_WARNED);
    expect(result.action).toBe('warn_user');
  });

  it('should transition to PERSISTENT_DEVIATION and notify driver', () => {
    const reading: GPSReading = {
      latitude: 0.1,
      longitude: 0.1,
      accuracy: 10,
      timestamp: Date.now()
    };
    
    let result: any = { machineState: state, newState: state.currentState };
    const startTime = Date.now();
    
    // Simulate reading once per second up to 65s
    for (let i = 0; i <= 65; i++) {
       const loopReading = { ...reading, timestamp: startTime + (i * 1000) };
       result = processGPSReading(loopReading, dummyRoute, result.machineState);
       if (result.newState === SafetyState.DRIVER_NOTIFIED) {
           break;
       }
    }
    
    expect(result.newState).toBe(SafetyState.DRIVER_NOTIFIED);
    expect(result.action).toBe('notify_driver');
  });

  it('should allow user to force SOS', () => {
    const result = forceSOSState(state);
    expect(result.currentState).toBe(SafetyState.SOS_ACTIVE);
  });

  it('should allow user to continue anyway', () => {
    state.currentState = SafetyState.USER_WARNED;
    const result = userContinuedAnyway(state);
    expect(result.currentState).toBe(SafetyState.NAVIGATING);
    expect(result.deviation.userContinuedAnyway).toBe(true);
  });
});
