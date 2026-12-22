import { useState, useEffect, useCallback, useRef } from 'react';
import { AudioThreatDetector } from '../services/audioThreatDetector';
import { useSafety } from '../context/SafetyContext';
import { useToast } from '../context/ToastContext';

export const useThreatDetection = () => {
  const [isDetectorActive, setIsDetectorActive] = useState(false);
  const [threatLevel, setThreatLevel] = useState(0);
  const detectorRef = useRef<AudioThreatDetector | null>(null);
  const { triggerSOS } = useSafety();
  const { showToast } = useToast();

  const handleThreatDetected = useCallback((level: number) => {
    setThreatLevel(level);
    showToast('THREAT DETECTED!', 'High-intensity audio detected. Auto-triggering SOS...', 'error');
    triggerSOS();
  }, [triggerSOS, showToast]);

  const handleWarning = useCallback(() => {
    showToast('Warning', 'Loud noise detected, evaluating...', 'warning');
  }, [showToast]);

  const toggleThreatDetection = useCallback(async () => {
    if (isDetectorActive) {
      if (detectorRef.current) {
        detectorRef.current.stopListening();
      }
      setIsDetectorActive(false);
      setThreatLevel(0);
      showToast('Threat Detection Disabled', 'Background audio monitoring is now off.', 'info');
    } else {
      if (!detectorRef.current) {
        detectorRef.current = new AudioThreatDetector();
      }
      const started = await detectorRef.current.startListening(handleThreatDetected, handleWarning);
      if (started) {
        setIsDetectorActive(true);
        showToast('Threat Detection Active', 'Listening for screams or high-intensity impacts.', 'success');
      } else {
        showToast('Microphone Error', 'Could not access the microphone for threat detection.', 'error');
      }
    }
  }, [isDetectorActive, handleThreatDetected, handleWarning, showToast]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (detectorRef.current) {
        detectorRef.current.stopListening();
      }
    };
  }, []);

  return {
    isDetectorActive,
    threatLevel,
    toggleThreatDetection
  };
};
