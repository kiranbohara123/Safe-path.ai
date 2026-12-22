/**
 * SafePath AI — Safety Recording Indicator
 * 
 * A small floating indicator that shows the user they are being
 * recorded (when they have given consent and recording is active).
 * This ensures full transparency — no secret recording.
 */

import React from 'react';
import { Camera, Mic, MapPin, Shield, Radio } from 'lucide-react';
import type { MediaServiceStatus } from '../../services/mediaSafetyService';
import { SafetyState } from '../../services/routeDeviationEngine';

interface SafetyRecordingIndicatorProps {
  safetyState: SafetyState;
  mediaStatus: MediaServiceStatus;
  deviationDistance: number;
  locationSharingActive: boolean;
  driverAcknowledged: boolean;
  isCompact?: boolean;
}

export const SafetyRecordingIndicator: React.FC<SafetyRecordingIndicatorProps> = ({
  safetyState,
  mediaStatus,
  deviationDistance,
  locationSharingActive,
  driverAcknowledged,
  isCompact = false,
}) => {
  // Only show when there's something active
  const isActive =
    safetyState !== SafetyState.IDLE &&
    safetyState !== SafetyState.NAVIGATING &&
    safetyState !== SafetyState.RESOLVED;

  if (!isActive && !mediaStatus.isRecording && !locationSharingActive) return null;

  const stateLabel: Record<string, string> = {
    [SafetyState.MINOR_DEVIATION]: 'Minor Deviation',
    [SafetyState.USER_WARNED]: 'Off Route Warning',
    [SafetyState.PERSISTENT_DEVIATION]: 'Persistent Deviation',
    [SafetyState.DRIVER_NOTIFIED]: 'Safety Contact Notified',
    [SafetyState.EVIDENCE_SHARING]: 'Evidence Sharing',
    [SafetyState.SOS_ACTIVE]: 'SOS ACTIVE',
  };

  const stateColor: Record<string, string> = {
    [SafetyState.MINOR_DEVIATION]: 'text-yellow-400',
    [SafetyState.USER_WARNED]: 'text-orange-400',
    [SafetyState.PERSISTENT_DEVIATION]: 'text-orange-500',
    [SafetyState.DRIVER_NOTIFIED]: 'text-red-400',
    [SafetyState.EVIDENCE_SHARING]: 'text-red-500',
    [SafetyState.SOS_ACTIVE]: 'text-red-500',
  };

  const bgColor: Record<string, string> = {
    [SafetyState.MINOR_DEVIATION]: 'bg-yellow-500/10 border-yellow-500/30',
    [SafetyState.USER_WARNED]: 'bg-orange-500/10 border-orange-500/30',
    [SafetyState.PERSISTENT_DEVIATION]: 'bg-orange-500/15 border-orange-500/40',
    [SafetyState.DRIVER_NOTIFIED]: 'bg-red-500/10 border-red-500/30',
    [SafetyState.EVIDENCE_SHARING]: 'bg-red-500/15 border-red-500/40',
    [SafetyState.SOS_ACTIVE]: 'bg-red-600/20 border-red-600/50',
  };

  if (isCompact) {
    return (
      <div className={`
        flex items-center gap-2 px-3 py-1.5 rounded-full
        ${bgColor[safetyState] || 'bg-surface-elevated border-glass'}
        border backdrop-blur-sm
      `}>
        <Radio className={`w-3 h-3 ${stateColor[safetyState] || 'text-text-secondary'} animate-pulse`} />
        <span className={`text-xs font-semibold ${stateColor[safetyState] || 'text-text-secondary'}`}>
          {stateLabel[safetyState] || 'Active'}
        </span>
        {mediaStatus.isRecording && <Camera className="w-3 h-3 text-red-400" />}
        {locationSharingActive && <MapPin className="w-3 h-3 text-primary" />}
      </div>
    );
  }

  return (
    <div className={`
      ${bgColor[safetyState] || 'bg-glass-card border-glass'}
      border rounded-2xl p-4 backdrop-blur-xl
      shadow-[0_0_20px_rgba(239,68,68,0.1)]
    `}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Shield className={`w-5 h-5 ${stateColor[safetyState] || 'text-text-secondary'}`} />
          <span className={`font-bold text-sm ${stateColor[safetyState] || 'text-text-primary'}`}>
            {stateLabel[safetyState] || 'Safety Monitor Active'}
          </span>
        </div>
        {deviationDistance > 0 && (
          <span className="text-xs font-mono text-white/50 bg-white/5 px-2 py-1 rounded-lg">
            {Math.round(deviationDistance)}m off
          </span>
        )}
      </div>

      {/* Active indicators */}
      <div className="flex items-center gap-3 flex-wrap">
        {locationSharingActive && (
          <div className="flex items-center gap-1.5 text-xs text-primary bg-primary/10 px-2 py-1 rounded-lg">
            <MapPin className="w-3 h-3" />
            <span>Location sharing</span>
          </div>
        )}
        {mediaStatus.isRecording && mediaStatus.hasVideoPermission && (
          <div className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 px-2 py-1 rounded-lg">
            <Camera className="w-3 h-3 animate-pulse" />
            <span>Recording</span>
          </div>
        )}
        {mediaStatus.isRecording && mediaStatus.hasAudioPermission && !mediaStatus.hasVideoPermission && (
          <div className="flex items-center gap-1.5 text-xs text-orange-400 bg-orange-500/10 px-2 py-1 rounded-lg">
            <Mic className="w-3 h-3 animate-pulse" />
            <span>Audio</span>
          </div>
        )}
        {driverAcknowledged && (
          <div className="flex items-center gap-1.5 text-xs text-green-400 bg-green-500/10 px-2 py-1 rounded-lg">
            <Shield className="w-3 h-3" />
            <span>Contact aware</span>
          </div>
        )}
        {mediaStatus.chunksSent > 0 && (
          <span className="text-xs text-white/40">
            {mediaStatus.chunksSent} chunks saved
          </span>
        )}
      </div>

      {mediaStatus.lastError && (
        <p className="text-xs text-red-400/70 mt-2 truncate">{mediaStatus.lastError}</p>
      )}
    </div>
  );
};
