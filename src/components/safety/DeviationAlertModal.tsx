/**
 * SafePath AI — Deviation Alert Modal
 * 
 * Shows the user a warning when route deviation is detected.
 * Provides three actions: Recalculate Safe Route, Continue Anyway, Instant SOS.
 */

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Navigation,
  ArrowRight,
  ShieldAlert,
  MapPin,
  X,
} from 'lucide-react';

interface DeviationAlertModalProps {
  isVisible: boolean;
  deviationDistance: number;
  deviationDuration: number;
  onRecalculate: () => void;
  onContinue: () => void;
  onSOS: () => void;
  onClose: () => void;
}

export const DeviationAlertModal: React.FC<DeviationAlertModalProps> = ({
  isVisible,
  deviationDistance,
  deviationDuration,
  onRecalculate,
  onContinue,
  onSOS,
  onClose,
}) => {
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    if (isVisible) {
      const interval = setInterval(() => {
        setPulseCount((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isVisible]);

  if (!isVisible) return null;

  const urgencyLevel =
    deviationDuration > 45
      ? 'critical'
      : deviationDuration > 20
        ? 'high'
        : 'moderate';

  const urgencyColor =
    urgencyLevel === 'critical'
      ? 'from-red-600/30 to-red-900/30'
      : urgencyLevel === 'high'
        ? 'from-orange-600/30 to-red-700/30'
        : 'from-yellow-600/30 to-orange-600/30';

  const borderColor =
    urgencyLevel === 'critical'
      ? 'border-red-500/60'
      : urgencyLevel === 'high'
        ? 'border-orange-500/50'
        : 'border-yellow-500/40';

  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-center p-4" style={{ pointerEvents: 'auto' }}>
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className={`
          relative w-full max-w-md
          bg-gradient-to-b ${urgencyColor}
          backdrop-blur-xl
          border ${borderColor}
          rounded-3xl
          shadow-[0_0_40px_rgba(239,68,68,0.2)]
          mb-20 p-6
          animate-slide-up
        `}
        style={{
          animation: 'slideUp 0.3s ease-out',
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
        >
          <X className="w-4 h-4 text-white/70" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div
            className={`
              p-3 rounded-2xl
              ${urgencyLevel === 'critical'
                ? 'bg-red-500/30 text-red-400'
                : urgencyLevel === 'high'
                  ? 'bg-orange-500/30 text-orange-400'
                  : 'bg-yellow-500/30 text-yellow-400'
              }
            `}
            style={{
              animation: pulseCount % 2 === 0 ? 'pulse 1s ease-in-out' : 'none',
            }}
          >
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Route Deviation Detected</h3>
            <p className="text-sm text-white/60">You appear to be off your safe route</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <div className="flex items-center gap-2 text-white/50 text-xs mb-1">
              <MapPin className="w-3 h-3" />
              Distance Off Route
            </div>
            <p className="text-xl font-bold text-white">
              {Math.round(deviationDistance)}
              <span className="text-sm font-normal text-white/50 ml-1">m</span>
            </p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <div className="flex items-center gap-2 text-white/50 text-xs mb-1">
              <Navigation className="w-3 h-3" />
              Duration
            </div>
            <p className="text-xl font-bold text-white">
              {Math.round(deviationDuration)}
              <span className="text-sm font-normal text-white/50 ml-1">sec</span>
            </p>
          </div>
        </div>

        {/* Escalation note */}
        {deviationDuration > 20 && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 mb-4 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-red-300">
              {deviationDuration > 45
                ? 'Your safety contact has been notified of this persistent deviation.'
                : 'If this continues, your safety contact will be automatically notified.'}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-3">
          <button
            onClick={onRecalculate}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4
              bg-primary hover:bg-primary-hover
              text-white font-semibold rounded-xl
              shadow-lg shadow-primary/30
              transition-all hover:scale-[1.02] active:scale-95"
          >
            <Navigation className="w-5 h-5" />
            Recalculate Safe Route
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={onContinue}
              className="flex items-center justify-center gap-2 py-3 px-4
                bg-white/10 hover:bg-white/20
                text-white/80 font-medium rounded-xl
                border border-white/10
                transition-all hover:scale-[1.02] active:scale-95"
            >
              <ArrowRight className="w-4 h-4" />
              Continue
            </button>

            <button
              onClick={onSOS}
              className="flex items-center justify-center gap-2 py-3 px-4
                bg-red-600 hover:bg-red-700
                text-white font-bold rounded-xl
                shadow-lg shadow-red-600/30
                transition-all hover:scale-[1.02] active:scale-95"
              style={{
                animation: urgencyLevel === 'critical' ? 'pulse 2s infinite' : 'none',
              }}
            >
              <ShieldAlert className="w-4 h-4" />
              SOS
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
};
