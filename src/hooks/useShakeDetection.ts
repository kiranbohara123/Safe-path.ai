import { useEffect, useCallback } from 'react';

interface ShakeDetectionOptions {
  threshold?: number;
  timeout?: number;
  onShake: () => void;
}

export const useShakeDetection = ({
  threshold = 15,
  timeout = 1000,
  onShake
}: ShakeDetectionOptions) => {
  const handleDeviceMotion = useCallback(
    (event: DeviceMotionEvent) => {
      const { accelerationIncludingGravity } = event;
      if (!accelerationIncludingGravity) return;

      const { x, y, z } = accelerationIncludingGravity;
      if (x === null || y === null || z === null) return;

      // Calculate total acceleration
      const acceleration = Math.sqrt(x * x + y * y + z * z);

      // Subtract standard gravity (~9.8 m/s^2)
      const netAcceleration = Math.abs(acceleration - 9.8);

      if (netAcceleration > threshold) {
        onShake();
      }
    },
    [threshold, onShake]
  );

  useEffect(() => {
    // Note: iOS 13+ requires user permission to access device motion
    // This hook assumes permission has been granted, or handles non-iOS devices.
    // In a full implementation, you'd request permission first:
    // DeviceMotionEvent.requestPermission()

    let lastShakeTime = 0;
    
    const throttledShakeHandler = (e: DeviceMotionEvent) => {
      const now = Date.now();
      if (now - lastShakeTime > timeout) {
        handleDeviceMotion(e);
        lastShakeTime = now;
      }
    };

    window.addEventListener('devicemotion', throttledShakeHandler, true);

    return () => {
      window.removeEventListener('devicemotion', throttledShakeHandler, true);
    };
  }, [handleDeviceMotion, timeout]);
};
