/** Restrict hosted synthetic movement to explicitly configured pairs.
 * Each pair has its own dispatch room; normal accounts are never included.
 * No privileged role can be selected from a client request.
 */
export type ExamRideIdentity = { role: 'passenger' | 'driver'; key: string };

export function examRideIdentity(id: unknown): ExamRideIdentity | null {
  const pairs = ['', 'TEST_'].map(prefix => ({
    rider: process.env[`EXAM_RIDE_${prefix}PASSENGER_ID`],
    driver: process.env[`EXAM_RIDE_${prefix}DRIVER_ID`],
    expires: Date.parse(process.env[`EXAM_RIDE_${prefix}UNTIL`] || ''),
    permanent: prefix === '' && process.env.EXAM_RIDE_NO_EXPIRY === 'true',
  })).filter(p => p.rider && p.driver && p.rider !== p.driver &&
    /^[a-f0-9]{24}$/i.test(p.rider) && /^[a-f0-9]{24}$/i.test(p.driver) &&
    (p.permanent || (Number.isFinite(p.expires) && p.expires > Date.now())));
  const userId = String(id);
  // Reject ambiguous configuration instead of sharing accounts between rooms.
  const matches = pairs.filter(p => p.rider === userId || p.driver === userId);
  if (matches.length !== 1) return null;
  const { rider, driver } = matches[0];
  if (pairs.some(p => p !== matches[0] &&
    (p.rider === rider || p.rider === driver || p.driver === rider || p.driver === driver))) return null;
  return { role: userId === rider ? 'passenger' : 'driver', key: rider + ':' + driver };
}
