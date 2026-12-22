import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, Navigation2, Compass, ShieldCheck } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

interface ARNavigationOverlayProps {
  onClose: () => void;
}

export const ARNavigationOverlay: React.FC<ARNavigationOverlayProps> = ({ onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    let activeStream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' }
        });
        setStream(activeStream);
        if (videoRef.current) {
          videoRef.current.srcObject = activeStream;
        }
        showToast('AR Mode Active', 'Camera view is now live.', 'success');
      } catch (err) {
        console.error("Camera error:", err);
        showToast('AR Error', 'Could not access the camera for AR.', 'error');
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
    <div className="fixed inset-0 z-[100] bg-black overflow-hidden animate-in fade-in duration-300">
      <video 
        ref={videoRef}
        autoPlay 
        playsInline 
        muted 
        className="w-full h-full object-cover"
      />

      {/* Top Header */}
      <div className="absolute top-0 inset-x-0 p-6 flex justify-between items-start bg-gradient-to-b from-black/80 to-transparent z-10">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
            <span className="font-bold tracking-wider font-outfit">AR SAFE-WALK</span>
          </div>
          <span className="text-white/70 text-xs font-mono">STAY ON PATH • 5G CONNECTED</span>
        </div>
        <button 
          onClick={onClose}
          className="p-3 rounded-full bg-black/40 hover:bg-white/20 text-white transition-colors border border-white/20 backdrop-blur-md"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* AR Overlays (Simulated) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
        <div className="flex flex-col items-center gap-8 animate-pulse-soft">
          {/* Path Arrow */}
          <div className="w-32 h-32 rounded-full border-4 border-emerald-500/50 bg-emerald-500/20 flex items-center justify-center shadow-[0_0_50px_rgba(16,185,129,0.3)] backdrop-blur-sm transform perspective-1000 rotateX-[30deg]">
            <Navigation2 className="w-16 h-16 text-emerald-300" />
          </div>
          
          {/* Distance / Instruction */}
          <div className="glass-panel px-6 py-3 rounded-2xl border-emerald-500/30 text-center">
            <h3 className="text-2xl font-bold text-white font-outfit">200m</h3>
            <p className="text-emerald-300 text-sm font-bold uppercase tracking-widest">Straight Ahead</p>
          </div>
        </div>
      </div>

      {/* Safe Zones AR Indicators (Simulated objects in 3D space) */}
      <div className="absolute top-1/3 right-1/4 pointer-events-none z-10 flex flex-col items-center animate-bounce-slow">
        <div className="bg-cyan-500 text-white text-xs px-2 py-1 rounded-md font-bold mb-1 shadow-lg">Safe Haven</div>
        <div className="w-2 h-2 rounded-full bg-cyan-500 shadow-[0_0_20px_rgba(6,182,212,0.8)]"></div>
        <div className="w-px h-16 bg-gradient-to-b from-cyan-500 to-transparent"></div>
      </div>

      {/* Bottom Compass/Status */}
      <div className="absolute bottom-0 inset-x-0 p-8 pb-12 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-10 flex justify-center items-end">
        <div className="glass-panel px-6 py-4 rounded-3xl flex items-center gap-6 border-white/10 w-full max-w-sm justify-between">
          <div className="flex flex-col items-center gap-1 text-slate-400">
            <Compass className="w-5 h-5 text-emerald-400" />
            <span className="text-[10px] font-mono">NW 315°</span>
          </div>
          <div className="flex flex-col items-center">
            <div className="text-xs text-slate-400 font-bold tracking-widest uppercase mb-1">Confidence</div>
            <div className="w-32 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 w-[92%]"></div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1 text-slate-400">
            <Camera className="w-5 h-5 text-emerald-400" />
            <span className="text-[10px] font-mono">ACTIVE</span>
          </div>
        </div>
      </div>
    </div>
  );
};
