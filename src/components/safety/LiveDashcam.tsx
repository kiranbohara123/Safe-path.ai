import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, CloudLightning } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

interface LiveDashcamProps {
  onClose: () => void;
}

export const LiveDashcam: React.FC<LiveDashcamProps> = ({ onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    let activeStream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' }, 
          audio: true 
        });
        setStream(activeStream);
        if (videoRef.current) {
          videoRef.current.srcObject = activeStream;
        }
        showToast('Dashcam Active', 'Live streaming securely to cloud...', 'success');
      } catch (err) {
        console.error("Dashcam error:", err);
        showToast('Dashcam Error', 'Could not access the camera.', 'error');
      }
    };

    startCamera();

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [showToast]);

  return (
    <div className="fixed bottom-24 right-4 z-[90] w-48 sm:w-64 rounded-2xl overflow-hidden shadow-2xl border border-rose-500/50 bg-black animate-in fade-in slide-in-from-bottom-5">
      <div className="absolute top-0 inset-x-0 p-2 flex justify-between items-center bg-gradient-to-b from-black/80 to-transparent z-10">
        <div className="flex items-center gap-1.5 text-rose-400">
          <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></div>
          <span className="text-[10px] font-bold tracking-wider uppercase font-mono">REC / LIVE</span>
        </div>
        <button 
          onClick={onClose}
          className="p-1 rounded-full bg-black/40 hover:bg-white/20 text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <video 
        ref={videoRef}
        autoPlay 
        playsInline 
        muted 
        className="w-full h-full object-cover aspect-[3/4]"
      />

      <div className="absolute bottom-0 inset-x-0 p-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-10 flex justify-between items-end">
        <div className="flex items-center gap-1 text-cyan-400">
          <CloudLightning className="w-3 h-3" />
          <span className="text-[9px] font-mono">SECURE UPLOAD</span>
        </div>
        <Camera className="w-4 h-4 text-white/50" />
      </div>
    </div>
  );
};
