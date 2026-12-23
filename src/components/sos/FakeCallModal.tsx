import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Volume2, Shield } from 'lucide-react';
import { useSafety } from '../../context/SafetyContext';

export const FakeCallModal: React.FC = () => {
  const { isFakeCallActive, fakeCallerName, endFakeCall } = useSafety();
  const [callState, setCallState] = useState<'ringing' | 'connected'>('ringing');
  const [callTimer, setCallTimer] = useState<number>(0);

  const [audioStatus, setAudioStatus] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState('recorded');
  const audio = useRef<HTMLAudioElement|null>(null);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const speaking = useRef(false);
  const stopVoice = () => {
    speaking.current = false;
    if (audio.current) { audio.current.pause(); audio.current.currentTime=0; }
    if (speech.current) speech.current.onend = speech.current.onerror = null;
    window.speechSynthesis?.cancel();
    speech.current = null;
  };
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const load = () => {
      const available = window.speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('en'));
      setVoices(available);
      setVoiceName(current => current==='recorded' || available.some(v=>v.name===current) ? current : 'recorded');
    };
    load(); window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => { window.speechSynthesis.removeEventListener('voiceschanged', load); stopVoice(); };
  }, []);
  useEffect(() => {
    stopVoice(); setCallState('ringing'); setCallTimer(0); setAudioStatus('');
  }, [isFakeCallActive]);
  const playVoice = () => {
    stopVoice();
    if (voiceName==='recorded' || !('speechSynthesis' in window) || !voices.length) {
      if(!audio.current) {setAudioStatus('Audio unavailable. Try Replay voice.');return;}
      setAudioStatus('Starting voice...');
      void audio.current.play().catch(()=>setAudioStatus('Audio playback blocked. Check device volume and tap Replay voice.'));
      return;
    }
    const line = new SpeechSynthesisUtterance("Hello, are you on your way? I am waiting for you. Tell me where you are. Okay, stay on the phone with me. I will meet you at the entrance. Take your time. I am right here.");
    line.voice = voices.find(v => v.name === voiceName) || voices[0];
    line.lang = line.voice.lang; line.rate = 0.9; line.volume = 1;
    line.onstart = () => { speaking.current = true; setAudioStatus('Simulated caller speaking'); };
    line.onend = () => { speaking.current = false; setAudioStatus('Voice finished. Tap Replay voice to hear it again.'); };
    line.onerror = () => { speaking.current = false; setAudioStatus('Voice playback failed. Check device volume and tap Replay voice.'); };
    speech.current = line; setAudioStatus('Starting voice...');
    window.speechSynthesis.speak(line);
  };
  const endCall = () => { stopVoice(); endFakeCall(); };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (callState === 'connected') {
      interval = setInterval(() => {
        setCallTimer((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [callState]);

  if (!isFakeCallActive) return null;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[3000] overflow-y-auto bg-slate-950/90 backdrop-blur-2xl flex flex-col items-center justify-between p-8 text-white animate-in fade-in duration-300">
      
      <audio ref={audio} src="/audio/fake-call.wav" preload="auto" onPlaying={()=>setAudioStatus('Simulated caller speaking')} onEnded={()=>setAudioStatus('Voice finished. Tap Replay voice to hear it again.')} onError={()=>setAudioStatus('Audio file unavailable. Choose a device voice and replay.')} />
      {/* Top Header */}
      <div className="flex flex-col items-center gap-2 pt-3 text-center">
        <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold uppercase tracking-widest bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
          <Shield className="w-3.5 h-3.5" />
          <span>SAFEPATH Discreet Call</span>
        </div>
        <p className="text-slate-400 text-xs mt-1">
          {callState === 'ringing' ? 'Incoming Call...' : 'Call in progress'}
        </p>
      </div>

      {/* Center Caller Profile */}
      <div className="flex flex-col items-center gap-4 text-center my-auto">
        <div className="relative">
          <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden border-4 border-white/20 shadow-2xl">
            <img
              src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80"
              alt="Caller Avatar"
              className="w-full h-full object-cover"
            />
          </div>
          {callState === 'ringing' && (
            <div className="absolute inset-0 rounded-full border-4 border-emerald-500 animate-ping opacity-50" />
          )}
        </div>

        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{fakeCallerName}</h2>
          <p className="text-slate-400 text-sm mt-1">
            {callState === 'ringing' ? 'Simulated incoming call' : formatTime(callTimer)}
          </p>
        </div>

        {callState === 'connected' && (
          <div className="flex items-center gap-1 mt-4 bg-white/10 px-4 py-2 rounded-2xl">
            <div className="w-1.5 h-6 bg-emerald-400 rounded-full animate-pulse" />
            <div className="w-1.5 h-8 bg-emerald-400 rounded-full animate-pulse delay-75" />
            <div className="w-1.5 h-4 bg-emerald-400 rounded-full animate-pulse delay-150" />
            <span role="status" className="text-xs font-semibold text-emerald-300 ml-2">{audioStatus}</span>
          </div>
        )}
      </div>

      <div className="w-full max-w-sm mb-4 text-center text-xs text-slate-300">
        <label htmlFor="fake-call-voice">Caller voice</label>
        <select id="fake-call-voice" value={voiceName} onChange={e => { stopVoice(); setVoiceName(e.target.value); setAudioStatus('Voice changed. Tap Replay voice.'); }} className="block w-full mt-1 bg-slate-800 rounded-lg p-2">
          <option value="recorded">Recorded female voice (offline)</option>{voices.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
        </select>
        <p className="mt-2">Simulated call · no microphone or actual phone call. Recorded female voice by default, with optional device voices.</p>
      </div>
      {/* Bottom Actions */}
      <div className="w-full max-w-sm pb-3 flex items-center justify-around gap-6">
        {callState === 'ringing' ? (
          <>
            <button
              onClick={endCall}
              className="flex flex-col items-center gap-2 group"
            >
              <div className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg shadow-red-600/40 group-hover:scale-110 transition-transform">
                <PhoneOff className="w-7 h-7 text-white" />
              </div>
              <span className="text-xs font-medium text-slate-300">Decline</span>
            </button>

            <button
              onClick={() => { setCallState('connected'); playVoice(); }}
              className="flex flex-col items-center gap-2 group"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/40 group-hover:scale-110 transition-transform">
                <Phone className="w-7 h-7 text-white" />
              </div>
              <span className="text-xs font-medium text-slate-300">Accept</span>
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center justify-around w-full gap-4">
              <button onClick={playVoice} className="p-3 rounded-xl bg-white/10 text-slate-300"><Volume2 className="w-6 h-6 mx-auto" /><span className="text-xs">Replay voice</span></button>
              <button onClick={() => { stopVoice(); setAudioStatus('Voice muted. Tap Replay voice to resume.'); }} className="p-3 rounded-xl bg-white/10 text-xs">Mute voice</button>
              <button
                onClick={endCall}
                aria-label="End fake call"
                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg shadow-red-600/40 transition-transform"
              >
                <PhoneOff className="w-7 h-7 text-white" />
              </button>
            </div>
          </>
        )}
      </div>

    </div>
  );
};
