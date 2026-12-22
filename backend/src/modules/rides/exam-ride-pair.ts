/** Restrict hosted synthetic movement to one explicit, expiring pair of test accounts.
 * Normal accounts and real-driver dispatch are never included in this room.
 * No privileged role can be selected from a client request.
 */
export type ExamRideIdentity = { role: 'passenger' | 'driver'; key: string };

export function examRideIdentity(id: unknown): ExamRideIdentity | null {
  const riderId = process.env.EXAM_RIDE_PASSENGER_ID;
  const driverId = process.env.EXAM_RIDE_DRIVER_ID;
  const expires = Date.parse(process.env.EXAM_RIDE_UNTIL || '');
  if (!riderId || !driverId || riderId === driverId ||
      !/^[a-f0-9]{24}$/i.test(riderId) || !/^[a-f0-9]{24}$/i.test(driverId) ||
      !Number.isFinite(expires) || expires <= Date.now()) return null;
  const userId = String(id);
  const key = riderId + ':' + driverId;
  if (userId === riderId) return { role: 'passenger', key };
  if (userId === driverId) return { role: 'driver', key };
  return null;
}
