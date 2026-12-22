import React, { useState, useEffect } from 'react';
import { Timer, X, AlertTriangle, KeyRound } from 'lucide-react';
import { useSafety } from '../../context/SafetyContext';

interface SafetyTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SafetyTimerModal: React.FC<SafetyTimerModalProps> = ({ isOpen, onClose }) => {
  const { triggerSOS } = useSafety();

  const [minutes, setMinutes] = useState(15);
  const [isActive, setIsActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isDisarming, setIsDisarming] = useState(false);
  const [pin, setPin] = useState('');

  // Dummy PIN for the prototype (in production this would be hashed in DB)
  const CORRECT_PIN = '1234';

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            // Timer hit zero!
            setIsActive(false);
            triggerSOS();
            onClose();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timeLeft === 0 && isActive) {
      setIsActive(false);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isActive, timeLeft, triggerSOS, onClose]);

  if (!isOpen) return null;

  const startTimer = () => {
    setTimeLeft(minutes * 60);
    setIsActive(true);
  };

  const handleDisarm = () => {
    if (pin === CORRECT_PIN) {
      setIsActive(false);
      setIsDisarming(false);
      setPin('');
      setTimeLeft(0);
    } else {
      alert("Incorrect PIN. Try again. (Hint: 1234)");
      setPin('');
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#06070b]/80 backdrop-blur-md"
        onClick={() => {
          if (!isActive) onClose();
        }}
      />

      {/* Modal */}
      <div className="glass-panel rounded-3xl w-full max-w-sm relative z-10 overflow-hidden shadow-2xl border-rose-500/20">

        {/* Ambient Glow */}
        <div className="absolute top-0 inset-x-0 h-40 bg-rose-500/10 blur-[50px] pointer-events-none"></div>

        {/* Header */}
        <div className="p-6 pb-0 flex justify-between items-center relative z-10">
          <div className="flex items-center gap-3 text-rose-400">
            <Timer className="w-6 h-6 animate-pulse-glow" />
            <h3 className="text-xl font-bold font-outfit">Safety Timer</h3>
          </div>
          {!isActive && (
            <button onClick={onClose} className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full transition-colors">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-6 relative z-10">
          {!isActive ? (
            <div className="space-y-6">
              <p className="text-sm text-slate-300 font-mono">
                Set a "Dead Man's Switch". If you don't cancel the timer with your PIN before it hits zero, an SOS will automatically trigger.
              </p>

              <div className="flex flex-col items-center">
                <span className="text-6xl font-outfit font-extrabold text-white mb-4 tracking-tighter">
                  {minutes}<span className="text-3xl text-rose-500/50">:00</span>
                </span>

                <input
                  type="range"
                  min="1"
                  max="60"
                  value={minutes}
                  onChange={(e) => setMinutes(parseInt(e.target.value))}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
                />
                <div className="w-full flex justify-between text-xs text-slate-500 font-bold mt-2 font-mono uppercase">
                  <span>1m</span>
                  <span>30m</span>
                  <span>60m</span>
                </div>
              </div>

              <button
                onClick={startTimer}
                className="w-full py-4 glass-button bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-400 font-bold rounded-2xl transition-all font-outfit text-lg tracking-wide shadow-[0_0_20px_rgba(244,63,94,0.1)] hover:shadow-[0_0_30px_rgba(244,63,94,0.3)]"
              >
                Start Safety Timer
              </button>
            </div>
          ) : (
            <div className="space-y-6 flex flex-col items-center py-4">
              <div className="w-40 h-40 rounded-full border border-rose-500/30 bg-rose-500/5 flex items-center justify-center relative">
                <div className="absolute inset-0 rounded-full border border-rose-500/50 animate-ping opacity-30"></div>
                <div className="absolute inset-4 rounded-full border-2 border-rose-500 flex items-center justify-center bg-[#06070b]/50 backdrop-blur-sm shadow-[0_0_30px_rgba(244,63,94,0.2)]">
                  <span className="text-4xl font-outfit font-extrabold text-rose-400 glow-text-rose">
                    {formatTime(timeLeft)}
                  </span>
                </div>
              </div>

              <p className="text-center text-sm font-bold text-rose-400/80 font-mono flex items-center justify-center gap-2 bg-rose-500/10 px-4 py-2 rounded-full border border-rose-500/20">
                <AlertTriangle className="w-4 h-4" />
                SOS activates at 00:00
              </p>

              {!isDisarming ? (
                <button
                  onClick={() => setIsDisarming(true)}
                  className="w-full py-4 glass-button text-white font-bold rounded-2xl transition-colors flex items-center justify-center gap-2 font-outfit"
                >
                  <KeyRound className="w-5 h-5 text-cyan-400" />
                  Enter PIN to Disarm
                </button>
              ) : (
                <div className="w-full space-y-3 animate-in fade-in slide-in-from-bottom-2">
                  <input
                    type="password"
                    placeholder="Enter 4-digit PIN"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className="w-full px-4 py-3 glass-input border-white/10 rounded-xl text-center text-xl tracking-[0.5em] font-mono focus:border-rose-500/50 text-white outline-none"
                    maxLength={4}
                    autoFocus
                  />
                  <div className="flex gap-3">
                    <button
                      onClick={() => setIsDisarming(false)}
                      className="flex-1 py-3 glass-button text-slate-300 font-bold rounded-xl text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleDisarm}
                      className="flex-1 py-3 glass-button bg-rose-500/20 border-rose-500/30 hover:bg-rose-500/40 text-rose-300 font-bold rounded-xl text-sm transition-colors"
                    >
                      Disarm
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
