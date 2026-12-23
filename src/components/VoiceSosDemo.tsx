import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { useSosRecording } from '../hooks/useSosRecording';

type VoiceStatus = 'idle' | 'starting' | 'listening' | 'paused' | 'detected' | 'error';
type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
};
type BrowserRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  processLocally?: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechResultEvent) => void) | null;
  start: () => void;
  abort: () => void;
};

type RecognitionOptions = { langs: string[]; processLocally: boolean; quality?: 'command' };
type RecognitionConstructor = {
  new (): BrowserRecognition;
  available?: (options: RecognitionOptions) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>;
  install?: (options: RecognitionOptions) => Promise<boolean>;
};
const LOCAL_OPTIONS: RecognitionOptions = { langs: ['en-US'], processLocally: true, quality: 'command' };

function recognitionConstructor() {
  const speechWindow = window as Window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
}

// Match the explicitly armed demonstration keywords; no real emergency dispatch.
export function matchesVoiceSOS(text: string): boolean {
  const normalized = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return /\b(?:help safe ?path|safe ?path help|help me)\b/.test(normalized);
}

type VoiceControls = {
  status: VoiceStatus; message: string; active: boolean; showAside: boolean;
  recording: ReturnType<typeof useSosRecording>;
  localReady: boolean; localSetupBusy: boolean;
  stop: () => void; begin: (local?: boolean, resumed?: boolean) => void;
  prepareLocal: () => Promise<void>; sample: () => void;
};
const VoiceContext = createContext<VoiceControls | null>(null);

export function VoiceSosProvider({ children }: { children: React.ReactNode }) {
  const recording = useSosRecording();
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const armed = useRef(false);
  const localMode = useRef(false);
  const restartAttempts = useRef(0);
  const restartTimer = useRef<number | undefined>(undefined);
  const beginRef = useRef<(local?: boolean, resumed?: boolean) => void>(() => {});
  const setupGeneration = useRef(0);
  const [previewVisible, setPreviewVisible] = useState(true);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [localReady, setLocalReady] = useState(false);
  const [localSetupBusy, setLocalSetupBusy] = useState(false);
  const [message, setMessage] = useState('Microphone off. Start listening once to arm hands-free Voice SOS.');

  const releaseRecognition = () => {
    const current = recognitionRef.current;
    recognitionRef.current = null;
    if (current) {
      current.onstart = current.onend = current.onerror = current.onresult = null;
      try { current.abort(); } catch { /* already stopped */ }
    }
  };
  const clearRestart = () => {
    if (restartTimer.current !== undefined) window.clearTimeout(restartTimer.current);
    restartTimer.current = undefined;
  };
  const disarm = () => { armed.current = false; clearRestart(); releaseRecognition(); };
  const stop = () => {
    disarm();
    setPreviewVisible(false);
    recording.stop();
    setStatus('idle');
    setMessage('Listening stopped. Microphone off.');
  };
  const detect = (source: 'voice'|'sample') => {
    disarm();
    setPreviewVisible(true);
    if (source === 'voice') void recording.start();
    setStatus('detected');
    setMessage(source === 'voice'
      ? 'Voice keyword detected. Simulated SOS activated; no alert was sent.'
      : 'Sample keyword matched. Simulated SOS activated; no microphone or alert was used.');
  };
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && armed.current) {
        clearRestart(); releaseRecognition(); setStatus('paused');
        setMessage('Voice SOS armed; microphone paused while this tab is hidden.');
      } else if (!document.hidden && armed.current && !recognitionRef.current) {
        beginRef.current(localMode.current, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      setupGeneration.current++;
      disarm();
    };
  }, []);

  const prepareLocal = async () => {
    const Recognition = recognitionConstructor();
    if (!Recognition?.available || !Recognition.install || !window.isSecureContext) {
      setStatus('error'); setMessage('On-device speech is unavailable in this browser. Try an updated desktop Chrome or the sample test.'); return;
    }
    const generation = ++setupGeneration.current;
    setLocalSetupBusy(true); setStatus('idle');
    setMessage('Checking the on-device English recognition pack...');
    try {
      const availability = await Recognition.available(LOCAL_OPTIONS);
      if (setupGeneration.current !== generation) return;
      if (availability === 'unavailable') {
        setStatus('error');
        setMessage('This browser or device does not support on-device English recognition. Try updated Chrome or the sample test.');
        return;
      }
      if (availability !== 'available') {
        setMessage('Preparing English speech recognition on this device. The browser may download a language pack; this can take a moment.');
        if (!await Recognition.install(LOCAL_OPTIONS)) throw new Error('Language pack installation failed');
      }
      if (setupGeneration.current !== generation) return;
      setLocalReady(true);
      setMessage('English on-device speech is ready. Press Start on-device listening once to arm Voice SOS.');
    } catch {
      if (setupGeneration.current === generation) {
        setLocalReady(false); setStatus('error');
        setMessage('Could not prepare on-device speech. Try an updated browser, check your connection, or use the sample test.');
      }
    } finally {
      if (setupGeneration.current === generation) setLocalSetupBusy(false);
    }
  };

  const begin = (local = false, resumed = false) => {
    if (recognitionRef.current || document.hidden) return;
    if (!resumed) { setPreviewVisible(true); armed.current = true; localMode.current = local; restartAttempts.current = 0; }
    if (!armed.current) return;
    clearRestart();
    const Recognition = recognitionConstructor();
    if (!Recognition || !window.isSecureContext) {
      disarm(); setStatus('error');
      setMessage('Speech recognition is unavailable in this browser. Use the sample test or try a supported browser over HTTPS.');
      return;
    }
    setStatus('starting'); setMessage('Waiting for microphone permission and speech recognition...');
    try {
      const recognition = new Recognition();
      recognitionRef.current = recognition;
      recognition.continuous = true; recognition.interimResults = false; recognition.lang = 'en-US';
      if (local) {
        if (!localReady || !('processLocally' in recognition)) throw new Error('On-device speech unavailable');
        recognition.processLocally = true;
      }
      recognition.onstart = () => {
        if (recognitionRef.current !== recognition) return;
        setStatus('listening');
        setMessage(local ? 'Listening on device. Say HELP ME or HELP SAFEPATH.' : 'Listening. Say HELP ME or HELP SAFEPATH.');
      };
      recognition.onresult = event => {
        if (recognitionRef.current !== recognition) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal && matchesVoiceSOS(result[0].transcript)) { detect('voice'); return; }
        }
      };
      recognition.onerror = event => {
        if (recognitionRef.current !== recognition) return;
        disarm(); setStatus('error');
        setMessage(event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'Microphone or speech recognition permission was denied. Check your browser permissions and try again.'
          : event.error === 'audio-capture'
          ? 'No microphone is available. Connect one or use the sample test.'
          : event.error === 'network'
          ? 'The browser speech service could not connect. Try on-device listening or open this page in updated desktop Chrome.'
          : 'Speech recognition stopped (' + event.error + '). Try again or use the sample test.');
      };
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        releaseRecognition();
        if (armed.current && !document.hidden && restartAttempts.current < 3) {
          restartAttempts.current++; setStatus('starting');
          setMessage('Reconnecting hands-free recognition...');
          restartTimer.current = window.setTimeout(() => beginRef.current(localMode.current,true), 600*restartAttempts.current);
        } else {
          disarm(); setStatus('idle'); setMessage('Listening ended. Start again to retry.');
        }
      };
      recognition.start();
    } catch {
      disarm(); setStatus('error');
      setMessage('Could not start speech recognition. Check browser support or use the sample test.');
    }
  };
  beginRef.current = begin;
  const active = status === 'starting' || status === 'listening' || status === 'paused';
  const showAside = active || status==='detected' || (previewVisible && (recording.busy || recording.state==='saved'));
  const sample = () => { if (matchesVoiceSOS('HELP SAFEPATH')) detect('sample'); };
  return <VoiceContext.Provider value={{recording,status,message,active,showAside,localReady,localSetupBusy,stop,begin,prepareLocal,sample}}>
    {children}
    {showAside && <aside aria-label="Hands-free Voice SOS status" className="fixed bottom-20 sm:bottom-4 right-3 z-[2000] max-w-[280px] rounded-xl border border-indigo-500/50 bg-slate-900 p-3 text-xs text-white shadow-xl">
      <div role="status" aria-live="polite">{status==='detected' ? 'Simulated SOS triggered. No real alert sent.' : status==='paused' ? 'Voice SOS armed · paused' : 'Voice SOS armed · simulated'}</div>
      {recording.panel}
      <button type="button" onClick={stop} className="mt-2 rounded-md border border-white/20 px-2 py-1">{status==='detected' ? 'Dismiss preview' : 'Disarm voice SOS'}</button>
    </aside>}
  </VoiceContext.Provider>;
}

export function VoiceSosDemo() {
  const controls = useContext(VoiceContext);
  if (!controls) return null;
  const { recording, status, message, active, showAside, localReady, localSetupBusy, stop, begin, prepareLocal, sample } = controls;
  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center"><Mic className="w-6 h-6" /></div>
      <h3 className="text-base font-bold text-slate-900 dark:text-white">Voice Keyword SOS</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">Exam simulation. Arm Voice SOS once, then say "HELP ME" or "HELP SAFEPATH" on any page. The detected phrase activates a simulated SOS without sending alerts.</p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Microphone use is optional; your browser may process speech through its speech service. Speech transcripts are not saved. Optional camera and microphone recording stays in this tab until downloaded or deleted; it uploads only when you explicitly enable backend saving below. Listening stays armed as you navigate the website, pauses on hidden tabs, and ends when you disarm or close/reload the site.</p>
      <label className="block text-xs"><input type="checkbox" checked={recording.cloud.enabled} disabled={active || recording.busy} onChange={recording.cloud.toggle} /> Save recording and GPS in backend and enable private guardian sharing (authorized exam accounts; 24 hours)</label>
      <button type="button" disabled={active || recording.busy || recording.state==='preparing'} onClick={recording.enabled ? recording.disable : recording.prepare} className="w-full rounded-xl border border-indigo-500 p-3 text-xs disabled:opacity-50">{recording.enabled ? 'Disable keyword video + audio recording' : recording.state==='preparing' ? 'Waiting for camera and microphone...' : 'Enable keyword video + audio recording'}</button>
      {!showAside && recording.panel}
      <div role="status" aria-live="polite" className={'rounded-xl p-2 text-xs font-semibold ' + (status === 'detected' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200')}>{message}</div>
      <button type="button" disabled={localSetupBusy} onClick={active ? stop : () => begin(false)} className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">{active ? 'Stop listening' : 'Start listening'}</button>
      <button type="button" disabled={active || localSetupBusy} onClick={localReady ? () => begin(true) : prepareLocal} className="w-full py-2.5 px-3 rounded-xl border border-indigo-500 text-indigo-700 dark:text-indigo-300 text-xs font-bold disabled:opacity-50">{localSetupBusy ? 'Preparing on-device speech...' : localReady ? 'Start on-device listening' : 'Set up on-device speech (language pack)'}</button>
      <button type="button" disabled={active || localSetupBusy} onClick={sample} className="w-full py-2 px-3 rounded-xl border border-indigo-500 text-indigo-600 dark:text-indigo-300 text-xs font-bold disabled:opacity-50">Test sample keyword (no microphone)</button>
    </div>
  );
}
