import {
  processGPSReading,
  createInitialState,
  GPSReading,
  StateMachineState,
  isValidTransition
} from '../engines/route-deviation.engine';
import { SafetyState } from '../safety-session.model';

describe('Route Deviation Engine Phase 1 Tests', () => {

  const realRoute: [number, number][] = [
    [40.0000, -74.0000],
    [40.0010, -74.0000], // ~111m North
    [40.0020, -74.0000], // ~222m North
  ];

  let machine: StateMachineState;

  beforeEach(() => {
    machine = createInitialState();
  });

  describe('1 & 2. State Transitions', () => {
    it('should allow valid transitions', () => {
      expect(isValidTransition(SafetyState.IDLE, SafetyState.NAVIGATING)).toBe(true);
      expect(isValidTransition(SafetyState.NAVIGATING, SafetyState.MINOR_DEVIATION)).toBe(true);
      expect(isValidTransition(SafetyState.USER_WARNED, SafetyState.PERSISTENT_DEVIATION)).toBe(true);
      expect(isValidTransition(SafetyState.DRIVER_NOTIFIED, SafetyState.SOS_ACTIVE)).toBe(true);
    });

    it('should reject invalid transitions (Resolved protection)', () => {
      // RESOLVED is a terminal state — no transitions out of it are allowed
      expect(isValidTransition(SafetyState.RESOLVED, SafetyState.NAVIGATING)).toBe(false);
      expect(isValidTransition(SafetyState.RESOLVED, SafetyState.IDLE)).toBe(false);
      // NAVIGATING → IDLE is not a valid forward transition
      expect(isValidTransition(SafetyState.NAVIGATING, SafetyState.IDLE)).toBe(false);
      // NOTE: IDLE → SOS_ACTIVE is VALID per Phase 1 global SOS override (any state can trigger SOS)
      // The old assertion expect(isValidTransition(SafetyState.IDLE, SafetyState.SOS_ACTIVE)).toBe(false)
      // was incorrect and has been removed.
    });

  });

  describe('7. GPS Jitter & 8. Poor Accuracy', () => {
    it('should ignore low confidence (poor accuracy) without escalating', () => {
      const gps: GPSReading = {
        latitude: 40.0010, longitude: -74.0050, // Far off route (500m away)
        accuracy: 100, // Very poor accuracy
        timestamp: Date.now()
      };
      
      const transition = processGPSReading(gps, realRoute, machine);
      expect(transition.machineState.currentState).toBe(SafetyState.NAVIGATING);
      expect(transition.reason).toBe('Low confidence observation ignored for escalation');
    });

    it('should detect jitter (impossible speed) and ignore', () => {
      // First valid point
      const gps1: GPSReading = { latitude: 40.0000, longitude: -74.0000, accuracy: 10, timestamp: 1000 };
      machine = processGPSReading(gps1, realRoute, machine).machineState;
      
      // Jitter point (111km away in 1 second)
      const gps2: GPSReading = { latitude: 41.0000, longitude: -74.0000, accuracy: 10, timestamp: 2000 };
      const t2 = processGPSReading(gps2, realRoute, machine);
      
      expect(t2.reason).toBe('Low confidence observation ignored for escalation');
    });
  });

  describe('11. Real Persistent Deviation', () => {
    it('should escalate to USER_WARNED and PERSISTENT_DEVIATION', () => {
      let t;
      const baseTime = 10000;
      // 0.0007 degrees is ~77 meters, which is >= WARNING_DEVIATION_METERS (75)
      const gps: GPSReading = { latitude: 40.0010, longitude: -74.0007, accuracy: 10, timestamp: baseTime };
      
      // Reading 1
      t = processGPSReading(gps, realRoute, machine);
      machine = t.machineState;
      
      // Reading 2 (after 5s)
      const gps1 = { ...gps, timestamp: baseTime + 5000 };
      t = processGPSReading(gps1, realRoute, machine);
      machine = t.machineState;
      
      // Reading 3 (after 10s)
      const gps2 = { ...gps, timestamp: baseTime + 10000 };
      t = processGPSReading(gps2, realRoute, machine);
      machine = t.machineState;
      
      // Reading 4 (after 16s) -> crosses MINOR_PERSISTENCE_SECONDS (15s) and MIN_CONSECUTIVE (3)
      const gps3 = { ...gps, timestamp: baseTime + 16000 };
      t = processGPSReading(gps3, realRoute, machine);
      machine = t.machineState;
      expect(machine.currentState).toBe(SafetyState.USER_WARNED);

      // Persist for PERSISTENT_DURATION_SECONDS (60s)
      const gps4 = { ...gps, timestamp: baseTime + 77000 }; // 10000 + 77000 = 87000 (diff 77s)
      t = processGPSReading(gps4, realRoute, machine);
      machine = t.machineState;
      expect(machine.currentState).toBe(SafetyState.PERSISTENT_DEVIATION);
    });
  });

  describe('12. Return-to-route recovery', () => {
    it('should downgrade from USER_WARNED to NAVIGATING if user returns', () => {
       machine.currentState = SafetyState.USER_WARNED;
       machine.deviation.distance = 60;
       
       // Send GPS perfectly on route
       const gps: GPSReading = { latitude: 40.0010, longitude: -74.0000, accuracy: 5, timestamp: 1000 };
       const t = processGPSReading(gps, realRoute, machine);
       
       expect(t.newState).toBe(SafetyState.NAVIGATING);
       expect(t.action).toBe('back_on_route');
       expect(t.machineState.deviation.consecutiveReadings).toBe(0);
    });
  });

  describe('15. Resolved-session protection', () => {
    it('should not process GPS if session is resolved', () => {
      machine.currentState = SafetyState.RESOLVED;
      const gps: GPSReading = { latitude: 40.0010, longitude: -74.0050, accuracy: 5, timestamp: 1000 };
      const t = processGPSReading(gps, realRoute, machine);
      
      expect(t.reason).toBe('Terminal state');
      expect(t.newState).toBe(SafetyState.RESOLVED);
    });
  });
});
