/**
 * useSafetyProfile — Phase 3A
 *
 * React hook for fetching and updating the user's Personal Safety Profile.
 *
 * STATE:
 *   - profile: current profile data (null while loading / unauthenticated)
 *   - isLoading: true while fetching
 *   - isSaving: true while a save is in progress
 *   - error: last error message or null
 *
 * IMPORTANT — Consent clarification surfaced to callers:
 *   evidenceRecordingConsent and liveLocationSharingConsent in the profile
 *   are PREFERENCES only. The hook exposes them as-is and does not
 *   activate recording or location sharing.
 */

import { useState, useEffect, useCallback } from 'react';

// ──────────────────────────────────────────────
// Type definitions (mirror backend enums)
// ──────────────────────────────────────────────

export type RouteSafetyLevel = 'standard' | 'maximum_safety' | 'balanced';
export type NightRouting = 'prefer_well_lit' | 'prefer_main_roads';
export type SafeHavenPreference = 'auto_route_to_haven_on_sos' | 'suggest_only';
export type LightingPreference = 'require_well_lit' | 'neutral';
export type ActivityPreference = 'walking' | 'driving' | 'cycling';
export type AccessibilityPreference = 'wheelchair_accessible' | 'avoid_stairs' | 'none';
export type DriverRelationship = 'female_driver_only' | 'silent_ride' | 'none';

export interface SafetyProfileData {
  _id: string;
  userId: string;
  routeSafetyLevel: RouteSafetyLevel;
  nightRouting: NightRouting;
  safeHavenPreference: SafeHavenPreference;
  lightingPreference: LightingPreference;
  activityPreference: ActivityPreference;
  avoidIsolatedRoads: boolean;
  accessibility: AccessibilityPreference;
  driverRelationships: DriverRelationship;
  /** PREFERENCE ONLY — does not activate recording. */
  evidenceRecordingConsent: boolean;
  /** PREFERENCE ONLY — does not activate location sharing. */
  liveLocationSharingConsent: boolean;
  checkInDefaultIntervalMinutes: number;
  privacySettings: {
    shareDataAnonymously: boolean;
    retainHistory: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export type SafetyProfileUpdate = Partial<Omit<SafetyProfileData, '_id' | 'userId' | 'createdAt' | 'updatedAt'>>;

// ──────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────

const API_BASE = '/api/v1/safety-profile';

// ──────────────────────────────────────────────
// Hook
// ──────────────────────────────────────────────

export function useSafetyProfile(authToken?: string) {
  const [profile, setProfile] = useState<SafetyProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Fetch profile ────────────────────────────────────────────────────────

  const fetchProfile = useCallback(async () => {
    if (!authToken) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(API_BASE, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error(`Failed to load profile (${res.status})`);
      const data = await res.json();
      setProfile(data.data.profile);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load safety profile');
      // Non-fatal: navigation continues with defaults in the backend
    } finally {
      setIsLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // ── Save profile ─────────────────────────────────────────────────────────

  const saveProfile = useCallback(
    async (updates: SafetyProfileUpdate): Promise<boolean> => {
      if (!authToken) return false;
      setIsSaving(true);
      setError(null);
      try {
        const res = await fetch(API_BASE, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updates),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.message ?? `Save failed (${res.status})`);
        }
        const data = await res.json();
        setProfile(data.data.profile);
        return true;
      } catch (err: any) {
        setError(err.message ?? 'Failed to save safety profile');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [authToken]
  );

  return { profile, isLoading, isSaving, error, saveProfile, refetch: fetchProfile };
}
