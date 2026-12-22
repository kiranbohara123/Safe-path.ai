/**
 * SafePath AI — Safety Journey Settings
 * 
 * Consent toggles for camera, microphone, and location sharing
 * during safety escalation. These are user-controlled and opt-in only.
 */

import React from 'react';
import {
  Camera,
  Mic,
  MapPin,
  Shield,
  Info,
} from 'lucide-react';
import type { SafetyConsentSettings } from '../../hooks/useSafetyJourney';

interface SafetyJourneySettingsProps {
  consent: SafetyConsentSettings;
  onConsentChange: (consent: SafetyConsentSettings) => void;
  isCompact?: boolean;
}

export const SafetyJourneySettings: React.FC<SafetyJourneySettingsProps> = ({
  consent,
  onConsentChange,
  isCompact = false,
}) => {
  const toggleSetting = (key: keyof SafetyConsentSettings) => {
    onConsentChange({ ...consent, [key]: !consent[key] });
  };

  const settings = [
    {
      key: 'allowLocationSharing' as const,
      icon: MapPin,
      label: 'Live Location Sharing',
      description: 'Share your real-time location with your safety contact during route deviations.',
      recommended: true,
    },
    {
      key: 'allowCamera' as const,
      icon: Camera,
      label: 'Camera Evidence',
      description: 'Record video evidence during safety escalation. Only activated with your explicit permission.',
      recommended: false,
    },
    {
      key: 'allowMicrophone' as const,
      icon: Mic,
      label: 'Audio Evidence',
      description: 'Record audio evidence during safety escalation. Only activated with your explicit permission.',
      recommended: false,
    },
  ];

  return (
    <div className={`space-y-${isCompact ? '2' : '3'}`}>
      {!isCompact && (
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-primary" />
          <h3 className="text-lg font-bold text-text-primary">Safety Journey Settings</h3>
        </div>
      )}

      {!isCompact && (
        <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 flex items-start gap-2 mb-4">
          <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
          <p className="text-xs text-text-secondary">
            These settings control what happens when SafePath detects you've deviated from your safe route.
            <strong className="text-primary"> Nothing is ever recorded secretly</strong> — you are always in control.
          </p>
        </div>
      )}

      {settings.map(({ key, icon: Icon, label, description, recommended }) => (
        <div
          key={key}
          className={`
            bg-glass-card border border-glass rounded-xl
            ${isCompact ? 'p-3' : 'p-4'}
            flex items-center gap-3
            transition-all
            ${consent[key] ? 'shadow-[0_0_10px_rgba(var(--color-primary-rgb),0.1)]' : ''}
          `}
        >
          <div className={`
            p-2 rounded-lg flex-shrink-0
            ${consent[key] ? 'bg-primary/20 text-primary' : 'bg-surface-elevated text-text-secondary'}
          `}>
            <Icon className={`${isCompact ? 'w-4 h-4' : 'w-5 h-5'}`} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={`font-semibold text-text-primary ${isCompact ? 'text-sm' : ''}`}>
                {label}
              </span>
              {recommended && (
                <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-bold uppercase">
                  Recommended
                </span>
              )}
            </div>
            {!isCompact && (
              <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{description}</p>
            )}
          </div>

          <button
            onClick={() => toggleSetting(key)}
            className={`
              relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0
              ${consent[key] ? 'bg-primary' : 'bg-surface-elevated'}
            `}
          >
            <span
              className={`
                inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm
                ${consent[key] ? 'translate-x-6' : 'translate-x-1'}
              `}
            />
          </button>
        </div>
      ))}
    </div>
  );
};
