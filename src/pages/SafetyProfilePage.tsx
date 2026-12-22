/**
 * SafetyProfilePage — Phase 3A
 *
 * Personal Safety Profile settings interface.
 *
 * UX SAFETY REQUIREMENTS:
 * ─ Preferences are NEVER presented as active states.
 * ─ evidenceRecordingConsent shows "Preferred for journeys" NOT "Recording enabled"
 * ─ liveLocationSharingConsent shows "Sharing preference" NOT "Currently sharing"
 * ─ The UI clearly separates: PREFERENCE / CONSENT / ACTIVE STATE concepts.
 */

import React, { useState, useEffect } from 'react';
import {
  Shield,
  Moon,
  Accessibility,
  Car,
  Video,
  MapPin,
  Bell,
  Lock,
  ChevronDown,
  ChevronUp,
  Save,
  AlertTriangle,
  CheckCircle2,
  Info,
  Navigation,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import {
  useSafetyProfile
} from '../hooks/useSafetyProfile';
import type {
  SafetyProfileData,
  SafetyProfileUpdate,
  RouteSafetyLevel,
  NightRouting,
  SafeHavenPreference,
  LightingPreference,
  ActivityPreference,
  AccessibilityPreference,
  DriverRelationship,
} from '../hooks/useSafetyProfile';

// ──────────────────────────────────────────────
// Sub-components
// ──────────────────────────────────────────────

const SectionCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  accentColor: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}> = ({ icon, title, description, accentColor, children, defaultOpen = true }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden`}>
      <button
        id={`section-toggle-${title.replace(/\s+/g, '-').toLowerCase()}`}
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-6 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className={`p-2 rounded-xl ${accentColor}`}>{icon}</span>
          <div className="text-left">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-6 pb-6 border-t border-slate-100 dark:border-slate-800 pt-4 space-y-4">
          {children}
        </div>
      )}
    </div>
  );
};

const SelectField: React.FC<{
  id: string;
  label: string;
  hint?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}> = ({ id, label, hint, value, options, onChange }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
      {label}
    </label>
    {hint && <p className="text-[11px] text-slate-500 mb-2">{hint}</p>}
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6C4CF1]/50 transition-all"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </div>
);

const ToggleField: React.FC<{
  id: string;
  label: string;
  /** Description of what this PREFERENCE means — clearly not an active state */
  preferenceDescription: string;
  /** Optional additional clarification label shown when enabled */
  enabledLabel?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}> = ({ id, label, preferenceDescription, enabledLabel, value, onChange }) => (
  <div className="flex items-start justify-between gap-4">
    <div className="flex-1">
      <p className="text-xs font-bold text-slate-900 dark:text-white">{label}</p>
      <p className="text-[11px] text-slate-500 mt-0.5">{preferenceDescription}</p>
      {value && enabledLabel && (
        <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
          <Info className="w-3 h-3" />
          {enabledLabel}
        </span>
      )}
    </div>
    <button
      id={id}
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={`relative shrink-0 w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#6C4CF1]/50 ${
        value ? 'bg-[#6C4CF1]' : 'bg-slate-200 dark:bg-slate-700'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
          value ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

// ──────────────────────────────────────────────
// Main Page
// ──────────────────────────────────────────────

export const SafetyProfilePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { profile, isLoading, isSaving, error, saveProfile } = useSafetyProfile(
    user?.token
  );

  // Local form state — initialized from loaded profile
  const [form, setForm] = useState<Partial<SafetyProfileData>>({});
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm(profile);
      setIsDirty(false);
    }
  }, [profile]);

  const update = <K extends keyof SafetyProfileData>(key: K, value: SafetyProfileData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDirty) return;

    // Build only updated fields (exclude id fields / timestamps)
    const {
      _id,
      userId,
      createdAt,
      updatedAt,
      ...updates
    } = form as SafetyProfileData;

    const ok = await saveProfile(updates as SafetyProfileUpdate);
    if (ok) {
      setIsDirty(false);
      showToast('Safety Profile Saved', 'Your routing preferences have been updated.', 'success');
    } else {
      showToast('Save Failed', 'Could not update your safety profile. Please try again.', 'error');
    }
  };

  // ── Loading state ────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center gap-4">
        <div className="w-10 h-10 rounded-full border-4 border-[#6C4CF1] border-t-transparent animate-spin" />
        <p className="text-sm text-slate-500">Loading your safety profile…</p>
      </div>
    );
  }

  // ── Fetch error state (non-fatal — show with option to retry) ────────────
  if (error && !form.routeSafetyLevel) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="p-6 rounded-3xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-center">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3" />
          <h2 className="font-bold text-slate-900 dark:text-white mb-1">Could not load profile</h2>
          <p className="text-sm text-slate-500">{error}</p>
          <p className="text-xs text-slate-400 mt-2">Navigation continues with safe defaults.</p>
        </div>
      </div>
    );
  }

  const f = form as SafetyProfileData;

  return (
    <form
      id="safety-profile-form"
      onSubmit={handleSave}
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
    >
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C4CF1]/10 text-[#6C4CF1] dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-2">
          <Shield className="w-3.5 h-3.5" />
          <span>Personal Safety Profile</span>
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          My Safety Preferences
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
          These preferences guide how routes are suggested and how the app supports your safety.
          They are <strong>not</strong> demographic data and do not automatically activate any
          emergency features.
        </p>
      </div>

      {/* ── Profile notice ──────────────────────────────────────────────── */}
      <div className="flex items-start gap-3 px-4 py-3 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
        <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
        <p className="text-xs text-blue-700 dark:text-blue-300">
          These are <strong>routing and safety preferences</strong>. Emergency features (SOS,
          recording, live location) require separate explicit activation during a journey.
        </p>
      </div>

      {/* ── 1. Route Safety ────────────────────────────────────────────── */}
      <SectionCard
        icon={<Navigation className="w-4 h-4 text-[#6C4CF1]" />}
        title="Route Safety"
        description="How routes are ranked and suggested to you"
        accentColor="bg-[#6C4CF1]/10"
      >
        <SelectField
          id="route-safety-level"
          label="Route Safety Priority"
          hint="Controls which route becomes the primary recommendation."
          value={f.routeSafetyLevel ?? 'standard'}
          options={[
            { value: 'standard', label: 'Standard — balanced default' },
            { value: 'balanced', label: 'Balanced — 60% safety, 40% speed' },
            { value: 'maximum_safety', label: 'Maximum Safety — always prefer the safest route' },
          ]}
          onChange={(v) => update('routeSafetyLevel', v as RouteSafetyLevel)}
        />
        <SelectField
          id="night-routing"
          label="Night-Time Routing Preference"
          hint="Applies when navigating during evening/night hours."
          value={f.nightRouting ?? 'prefer_well_lit'}
          options={[
            { value: 'prefer_well_lit', label: 'Prefer well-lit roads' },
            { value: 'prefer_main_roads', label: 'Prefer main / busy roads' },
          ]}
          onChange={(v) => update('nightRouting', v as NightRouting)}
        />
        <SelectField
          id="lighting-preference"
          label="Lighting Requirement"
          hint="When route lighting data is available and confirmed, your preference adjusts how routes are scored."
          value={f.lightingPreference ?? 'neutral'}
          options={[
            { value: 'neutral', label: 'Neutral — standard scoring' },
            { value: 'require_well_lit', label: 'Require well-lit — penalise confirmed poor lighting' },
          ]}
          onChange={(v) => update('lightingPreference', v as LightingPreference)}
        />
        <ToggleField
          id="avoid-isolated-roads"
          label="Avoid Isolated Roads"
          preferenceDescription="When verified isolation data is available, isolated roads receive a safety penalty."
          value={f.avoidIsolatedRoads ?? false}
          onChange={(v) => update('avoidIsolatedRoads', v)}
        />
        <SelectField
          id="activity-preference"
          label="Default Activity Mode"
          hint="Used as the default travel mode when planning routes."
          value={f.activityPreference ?? 'walking'}
          options={[
            { value: 'walking', label: '🚶 Walking' },
            { value: 'driving', label: '🚗 Driving' },
            { value: 'cycling', label: '🚲 Cycling' },
          ]}
          onChange={(v) => update('activityPreference', v as ActivityPreference)}
        />
      </SectionCard>

      {/* ── 2. Accessibility ───────────────────────────────────────────── */}
      <SectionCard
        icon={<Accessibility className="w-4 h-4 text-emerald-500" />}
        title="Accessibility"
        description="Routing accessibility requirements"
        accentColor="bg-emerald-500/10"
      >
        <SelectField
          id="accessibility"
          label="Accessibility Routing"
          hint="When your routing provider supports it, routes will be filtered for your requirement. If accessibility data is unavailable, this preference is noted but cannot be guaranteed."
          value={f.accessibility ?? 'none'}
          options={[
            { value: 'none', label: 'No accessibility requirement' },
            { value: 'wheelchair_accessible', label: 'Wheelchair accessible routes' },
            { value: 'avoid_stairs', label: 'Avoid stairs' },
          ]}
          onChange={(v) => update('accessibility', v as AccessibilityPreference)}
        />
        {f.accessibility !== 'none' && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Accessibility routing depends on available provider data. Where data is unavailable,
              routes cannot be guaranteed to meet your requirement. Always verify independently.
            </p>
          </div>
        )}
      </SectionCard>

      {/* ── 3. Safe Haven ──────────────────────────────────────────────── */}
      <SectionCard
        icon={<Shield className="w-4 h-4 text-blue-500" />}
        title="Safe Haven"
        description="How Safe Haven destinations are suggested during emergencies"
        accentColor="bg-blue-500/10"
        defaultOpen={false}
      >
        <SelectField
          id="safe-haven-preference"
          label="Safe Haven During SOS"
          hint="This preference is stored and used when Safe Haven routing is active. It does not activate SOS or create an emergency destination."
          value={f.safeHavenPreference ?? 'suggest_only'}
          options={[
            { value: 'suggest_only', label: 'Suggest nearby havens only' },
            {
              value: 'auto_route_to_haven_on_sos',
              label: 'Auto-route to nearest haven during active SOS',
            },
          ]}
          onChange={(v) => update('safeHavenPreference', v as SafeHavenPreference)}
        />
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
          <Info className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
          <p className="text-[11px] text-blue-700 dark:text-blue-300">
            Auto-routing requires an active SOS session. This preference alone does not
            activate any emergency response.
          </p>
        </div>
      </SectionCard>

      {/* ── 4. Driver Preferences ──────────────────────────────────────── */}
      <SectionCard
        icon={<Car className="w-4 h-4 text-violet-500" />}
        title="Driver Preferences"
        description="Service preferences for ride requests"
        accentColor="bg-violet-500/10"
        defaultOpen={false}
      >
        <SelectField
          id="driver-relationships"
          label="Driver Service Preference"
          hint="This is an explicit service preference you control. It is not used to infer any personal characteristic."
          value={f.driverRelationships ?? 'none'}
          options={[
            { value: 'none', label: 'No preference' },
            { value: 'female_driver_only', label: 'Female driver only' },
            { value: 'silent_ride', label: 'Silent ride preferred' },
          ]}
          onChange={(v) => update('driverRelationships', v as DriverRelationship)}
        />
      </SectionCard>

      {/* ── 5. Evidence & Sharing ──────────────────────────────────────── */}
      <SectionCard
        icon={<Video className="w-4 h-4 text-rose-500" />}
        title="Evidence & Location Sharing"
        description="Default preferences for journey recording and sharing"
        accentColor="bg-rose-500/10"
      >
        {/* CRITICAL UX: must distinguish PREFERENCE from ACTIVE STATE */}
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 mb-4">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-500 mt-0.5 shrink-0" />
          <p className="text-[11px] text-rose-700 dark:text-rose-300">
            These are <strong>journey preferences</strong>, not active states.
            Recording and live location sharing require separate explicit consent during each journey.
            Enabling these preferences here does <strong>not</strong> activate the microphone,
            camera, or location sharing.
          </p>
        </div>

        <ToggleField
          id="evidence-recording-consent"
          label="Evidence Recording Preference"
          preferenceDescription="When enabled, the app will prompt you to start recording when a safety session begins, based on this preference."
          enabledLabel="Preference set — not currently recording"
          value={f.evidenceRecordingConsent ?? false}
          onChange={(v) => update('evidenceRecordingConsent', v)}
        />

        <ToggleField
          id="live-location-sharing-consent"
          label="Live Location Sharing Preference"
          preferenceDescription="When enabled, the app will offer to share your location with trusted contacts when a journey starts."
          enabledLabel="Preference set — not currently sharing"
          value={f.liveLocationSharingConsent ?? false}
          onChange={(v) => update('liveLocationSharingConsent', v)}
        />
      </SectionCard>

      {/* ── 6. Check-In ────────────────────────────────────────────────── */}
      <SectionCard
        icon={<Bell className="w-4 h-4 text-amber-500" />}
        title="Journey Check-Ins"
        description="Default check-in interval for journeys"
        accentColor="bg-amber-500/10"
        defaultOpen={false}
      >
        <div>
          <label
            htmlFor="checkin-interval"
            className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
          >
            Default Check-In Interval
          </label>
          <p className="text-[11px] text-slate-500 mb-3">
            0 = check-ins disabled. Maximum: 240 minutes. Actual check-in behaviour is controlled
            by the journey session — this is only a default preference.
          </p>
          <div className="flex items-center gap-3">
            <input
              id="checkin-interval"
              type="number"
              min={0}
              max={240}
              step={5}
              value={f.checkInDefaultIntervalMinutes ?? 0}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!isNaN(v) && v >= 0 && v <= 240) {
                  update('checkInDefaultIntervalMinutes', v);
                }
              }}
              className="w-28 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6C4CF1]/50"
            />
            <span className="text-xs text-slate-500">
              {f.checkInDefaultIntervalMinutes === 0
                ? 'Check-ins disabled by default'
                : `Every ${f.checkInDefaultIntervalMinutes} minute(s)`}
            </span>
          </div>
        </div>
      </SectionCard>

      {/* ── 7. Privacy ─────────────────────────────────────────────────── */}
      <SectionCard
        icon={<Lock className="w-4 h-4 text-slate-500" />}
        title="Privacy Preferences"
        description="Data sharing and history retention preferences"
        accentColor="bg-slate-500/10"
        defaultOpen={false}
      >
        <ToggleField
          id="share-data-anonymously"
          label="Contribute Anonymous Safety Data"
          preferenceDescription="Help improve community safety scores by contributing anonymised journey data. Your identity is never exposed."
          value={f.privacySettings?.shareDataAnonymously ?? false}
          onChange={(v) =>
            update('privacySettings', {
              ...f.privacySettings,
              shareDataAnonymously: v,
            })
          }
        />
        <ToggleField
          id="retain-history"
          label="Retain Journey History"
          preferenceDescription="When disabled, you prefer that journey history not be stored long-term. Active sessions and legal/audit records are retained as required."
          value={f.privacySettings?.retainHistory ?? true}
          onChange={(v) =>
            update('privacySettings', {
              ...f.privacySettings,
              retainHistory: v,
            })
          }
        />
        {!f.privacySettings?.retainHistory && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <Info className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
            <p className="text-[11px] text-slate-500">
              Records required for active sessions, safety incidents, or legal obligations will be
              retained as required, regardless of this preference.
            </p>
          </div>
        )}
      </SectionCard>

      {/* ── Save Bar ───────────────────────────────────────────────────── */}
      <div
        className={`sticky bottom-6 z-30 flex items-center justify-between gap-4 px-6 py-4 rounded-2xl shadow-2xl transition-all duration-300 ${
          isDirty
            ? 'bg-[#6C4CF1] text-white translate-y-0 opacity-100'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 opacity-60 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2">
          {isDirty ? (
            <>
              <div className="w-2 h-2 rounded-full bg-white/60 animate-pulse" />
              <span className="text-sm font-semibold">Unsaved changes</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-sm font-semibold">All changes saved</span>
            </>
          )}
        </div>
        <button
          id="save-safety-profile"
          type="submit"
          disabled={isSaving || !isDirty}
          className="flex items-center gap-2 px-5 py-2 rounded-xl bg-white/20 hover:bg-white/30 font-bold text-sm transition-all disabled:opacity-50"
        >
          {isSaving ? (
            <div className="w-4 h-4 rounded-full border-2 border-white/60 border-t-transparent animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {isSaving ? 'Saving…' : 'Save Preferences'}
        </button>
      </div>

      {/* Save error message */}
      {error && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800">
          <AlertTriangle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
          <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>
        </div>
      )}
    </form>
  );
};

export default SafetyProfilePage;
