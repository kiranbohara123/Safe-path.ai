import React, { useState, useEffect } from 'react';
import { Phone, PhoneOff, MicOff, Grid3x3 } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

interface FakeCallOverlayProps {
  onClose: () => void;
}

export const FakeCallOverlay: React.FC<FakeCallOverlayProps> = ({ onClose }) => {
  const [callState, setCallState] = useState<'incoming' | 'active'>('incoming');
  const [duration, setDuration] = useState(0);
  const { showToast } = useToast();

  useEffect(() => {
    // Vibrate when incoming if supported
    if (callState === 'incoming' && navigator.vibrate) {
      navigator.vibrate([500, 500, 500, 500]);
    }

    let interval: NodeJS.Timeout;
    if (callState === 'active') {
      interval = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
      if (navigator.vibrate) navigator.vibrate(0); // stop vibration
    };
  }, [callState]);

  const handleAnswer = () => {
    setCallState('active');
    if (navigator.vibrate) navigator.vibrate(0);
    // In a real app, play a looping generic audio file here
    showToast('Call Connected', 'Playing fake audio track...', 'info');
    
    // Simulate playing audio
    const audio = new Audio('/fake-call-audio.mp3'); // Assuming this exists or will fail gracefully
    audio.play().catch(() => console.log("Audio playback simulated"));
  };

  const handleDecline = () => {
    if (navigator.vibrate) navigator.vibrate(0);
    onClose();
  };

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900 flex flex-col justify-between animate-in fade-in zoom-in-95 duration-200">
      {/* Top Section */}
      <div className="flex flex-col items-center pt-24 space-y-4">
        <div className="w-24 h-24 rounded-full bg-slate-700 flex items-center justify-center text-4xl text-slate-300">
          D
        </div>
        <div className="text-center">
          <h2 className="text-4xl font-light text-white mb-2">Dad</h2>
          <p className="text-slate-400 text-lg">
            {callState === 'incoming' ? 'Incoming call...' : formatDuration(duration)}
          </p>
        </div>
      </div>

      {/* Controls Section */}
      <div className="pb-24 px-12">
        {callState === 'incoming' ? (
          <div className="flex justify-between items-center w-full max-w-sm mx-auto">
            <button 
              onClick={handleDecline}
              className="flex flex-col items-center gap-2"
            >
              <div className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center hover:bg-red-600 transition-colors animate-pulse">
                <PhoneOff className="w-8 h-8 text-white" />
              </div>
              <span className="text-white text-sm">Decline</span>
            </button>

            <button 
              onClick={handleAnswer}
              className="flex flex-col items-center gap-2"
            >
              <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center hover:bg-green-600 transition-colors animate-pulse">
                <Phone className="w-8 h-8 text-white" />
              </div>
              <span className="text-white text-sm">Accept</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-12 w-full max-w-sm mx-auto">
            <div className="grid grid-cols-3 gap-8 w-full px-8">
              <button className="flex flex-col items-center gap-2 text-white/50 hover:text-white transition-colors">
                <MicOff className="w-6 h-6" />
                <span className="text-xs">Mute</span>
              </button>
              <button className="flex flex-col items-center gap-2 text-white/50 hover:text-white transition-colors">
                <Grid3x3 className="w-6 h-6" />
                <span className="text-xs">Keypad</span>
              </button>
              <button className="flex flex-col items-center gap-2 text-white/50 hover:text-white transition-colors">
                <div className="w-6 h-6 border-2 border-current rounded-full flex items-center justify-center">
                  <span className="text-[10px] font-bold">▶</span>
                </div>
                <span className="text-xs">Speaker</span>
              </button>
            </div>
            <button 
              onClick={handleDecline}
              className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center hover:bg-red-600 transition-colors"
            >
              <PhoneOff className="w-8 h-8 text-white" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
