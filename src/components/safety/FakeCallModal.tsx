import React, { useState, useEffect } from 'react';
import { Phone, PhoneOff, User, X } from 'lucide-react';

interface FakeCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  callerName?: string;
}

export const FakeCallModal: React.FC<FakeCallModalProps> = ({ 
  isOpen, 
  onClose, 
  callerName = "Mom" 
}) => {
  const [callState, setCallState] = useState<'incoming' | 'connected'>('incoming');
  const [callDuration, setCallDuration] = useState(0);

  // Handle incoming call ringtone
  useEffect(() => {
    if (!isOpen) {
      setCallState('incoming');
      setCallDuration(0);
      window.speechSynthesis.cancel();
      return;
    }

    if (callState === 'incoming') {
      // Vibrate if supported
      if (navigator.vibrate) {
        navigator.vibrate([1000, 1000, 1000, 1000, 1000]);
      }
    }

    if (callState === 'connected') {
      if (navigator.vibrate) navigator.vibrate(0); // Stop vibration

      // Timer
      const interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);

      // Play fake conversation using SpeechSynthesis
      const script = [
        "Hey, it's me. Where are you right now?",
        "Okay, stay right there. I am already in the car.",
        "I'm sharing my live location with you now. Don't go anywhere.",
        "I will be there in about 2 minutes. Stay on the phone with me."
      ];
      
      const timeoutIds: NodeJS.Timeout[] = [];

      let delay = 1000;
      script.forEach((phrase) => {
        const id = setTimeout(() => {
          const utterance = new SpeechSynthesisUtterance(phrase);
          utterance.rate = 0.9; // Slightly slower for realism
          utterance.pitch = 1;
          window.speechSynthesis.speak(utterance);
        }, delay);
        timeoutIds.push(id);
        delay += 5000; // Speak a new phrase every 5 seconds
      });

      return () => {
        clearInterval(interval);
        window.speechSynthesis.cancel();
        timeoutIds.forEach(id => clearTimeout(id));
      };
    }
  }, [isOpen, callState]);

  if (!isOpen) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#06070b]/90 backdrop-blur-xl flex flex-col overflow-hidden">
      {/* Ambient Glows */}
      <div className="absolute top-0 inset-x-0 h-96 bg-emerald-500/20 blur-[100px] pointer-events-none"></div>
      
      {/* Top Bar */}
      <div className="pt-12 pb-6 px-6 flex justify-between items-center text-white relative z-10">
        <button onClick={onClose} className="p-3 bg-white/5 hover:bg-white/10 rounded-full backdrop-blur-md border border-white/10 transition-colors">
          <X className="w-6 h-6 text-slate-300" />
        </button>
      </div>

      {/* Caller Info */}
      <div className="flex-1 flex flex-col items-center justify-start mt-12 text-white relative z-10">
        <div className="relative">
          <div className={`absolute inset-0 bg-emerald-500/30 rounded-full blur-2xl ${callState === 'incoming' ? 'animate-pulse' : 'animate-pulse-glow'}`}></div>
          <div className="w-36 h-36 bg-gradient-to-tr from-slate-800 to-slate-700 rounded-full flex items-center justify-center mb-8 shadow-2xl relative border border-white/10">
            <User className="w-16 h-16 text-slate-300" />
          </div>
        </div>
        <h2 className="text-5xl font-outfit font-extrabold mb-3 tracking-tight">{callerName}</h2>
        <p className="text-emerald-400 font-mono text-lg glow-text-emerald">
          {callState === 'incoming' ? 'Incoming encrypted call...' : formatTime(callDuration)}
        </p>
      </div>

      {/* Call Controls */}
      <div className="pb-24 px-12 flex justify-center gap-12 relative z-10">
        {callState === 'incoming' ? (
          <>
            <button 
              onClick={onClose}
              className="group flex flex-col items-center gap-3"
            >
              <div className="w-20 h-20 bg-rose-500/20 hover:bg-rose-500/40 border border-rose-500/50 rounded-full flex items-center justify-center backdrop-blur-md transition-all">
                <PhoneOff className="w-8 h-8 text-rose-400" />
              </div>
              <span className="text-sm font-mono text-slate-400">Decline</span>
            </button>
            <button 
              onClick={() => setCallState('connected')}
              className="group flex flex-col items-center gap-3"
            >
              <div className="w-20 h-20 bg-emerald-500 hover:bg-emerald-400 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(16,185,129,0.4)] animate-bounce transition-all">
                <Phone className="w-8 h-8 text-white" />
              </div>
              <span className="text-sm font-mono text-slate-300">Accept</span>
            </button>
          </>
        ) : (
          <button 
            onClick={onClose}
            className="group flex flex-col items-center gap-3"
          >
            <div className="w-24 h-24 bg-rose-500 hover:bg-rose-600 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(244,63,94,0.4)] transition-all">
              <PhoneOff className="w-10 h-10 text-white" />
            </div>
            <span className="text-sm font-mono text-slate-300">End Call</span>
          </button>
        )}
      </div>
    </div>
  );
};
