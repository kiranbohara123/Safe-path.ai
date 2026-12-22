import { TrustEngine } from './trust.engine';
import { Incident, IncidentType } from './incident.model';
import mongoose from 'mongoose';

jest.mock('./incident.model');

describe('TrustEngine Phase 5C Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return base trust 0.5 with no nearby incidents', async () => {
    (Incident.find as jest.Mock).mockResolvedValue([]);

    const result = await TrustEngine.evaluateIncidentTrust(
      new mongoose.Types.ObjectId().toString(),
      IncidentType.HARASSMENT,
      -122.4194,
      37.7749
    );

    expect(result.isAccepted).toBe(true);
    expect(result.trustScore).toBe(0.5);
    expect(result.reliabilityFlags).toEqual([]);
    expect(result.moderationState).toBe('pending');
  });

  it('should corroborate when different users report the same event type nearby', async () => {
    const reporterId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId();
    (Incident.find as jest.Mock).mockResolvedValue([
      { reporter: otherUserId, type: 'harassment' }
    ]);

    const result = await TrustEngine.evaluateIncidentTrust(
      reporterId,
      IncidentType.HARASSMENT,
      -122.4194,
      37.7749
    );

    expect(result.isAccepted).toBe(true);
    expect(result.trustScore).toBe(0.7); // 0.5 + 0.2 * 1
    expect(result.reliabilityFlags).toContain('corroborated');
  });

  it('should NOT corroborate when the same user has nearby incidents', async () => {
    const reporterId = new mongoose.Types.ObjectId();
    (Incident.find as jest.Mock).mockResolvedValue([
      { reporter: reporterId, type: 'harassment' }
    ]);

    const result = await TrustEngine.evaluateIncidentTrust(
      reporterId.toString(),
      IncidentType.HARASSMENT,
      -122.4194,
      37.7749
    );

    // Same user's own prior incident should NOT add corroboration
    expect(result.isAccepted).toBe(true);
    expect(result.trustScore).toBe(0.5); // No corroboration bonus
    expect(result.reliabilityFlags).not.toContain('corroborated');
  });

  it('should cap trust at 1.0 with many corroborators', async () => {
    const reporterId = new mongoose.Types.ObjectId().toString();
    const otherUsers = Array.from({ length: 10 }, () => new mongoose.Types.ObjectId());
    (Incident.find as jest.Mock).mockResolvedValue(
      otherUsers.map(u => ({ reporter: u, type: 'harassment' }))
    );

    const result = await TrustEngine.evaluateIncidentTrust(
      reporterId,
      IncidentType.HARASSMENT,
      -122.4194,
      37.7749
    );

    expect(result.isAccepted).toBe(true);
    expect(result.trustScore).toBe(1.0); // Capped: 0.5 + 0.2*10 = 2.5 → 1.0
    expect(result.reliabilityFlags).toContain('corroborated');
  });

  it('should count unique corroborators, not duplicate submissions from same user', async () => {
    const reporterId = new mongoose.Types.ObjectId().toString();
    const corroborator1 = new mongoose.Types.ObjectId();
    const corroborator2 = new mongoose.Types.ObjectId();
    (Incident.find as jest.Mock).mockResolvedValue([
      { reporter: corroborator1, type: 'harassment' },
      { reporter: corroborator1, type: 'harassment' }, // same user, duplicate
      { reporter: corroborator2, type: 'harassment' },
    ]);

    const result = await TrustEngine.evaluateIncidentTrust(
      reporterId,
      IncidentType.HARASSMENT,
      -122.4194,
      37.7749
    );

    expect(result.isAccepted).toBe(true);
    expect(result.trustScore).toBe(0.9); // 0.5 + 0.2*2 = 0.9 (only 2 unique corroborators)
    expect(result.reliabilityFlags).toContain('corroborated');
  });

  it('should fail closed (throw) when DB query errors', async () => {
    (Incident.find as jest.Mock).mockRejectedValue(new Error('DB timeout'));

    await expect(TrustEngine.evaluateIncidentTrust(
      new mongoose.Types.ObjectId().toString(),
      IncidentType.HARASSMENT,
      -122.4194,
      37.7749
    )).rejects.toThrow('SYSTEM_UNAVAILABLE');
  });

  it('should always accept (isAccepted=true) at BASE_TRUST with no external signals', async () => {
    (Incident.find as jest.Mock).mockResolvedValue([]);

    const result = await TrustEngine.evaluateIncidentTrust(
      new mongoose.Types.ObjectId().toString(),
      IncidentType.POOR_LIGHTING,
      -73.935242,
      40.73061
    );

    // Base trust is 0.5 which is >= 0.2, so modState is 'pending' not 'flagged'
    expect(result.isAccepted).toBe(true);
    expect(result.trustScore).toBe(0.5);
    expect(result.moderationState).toBe('pending');
  });
});
