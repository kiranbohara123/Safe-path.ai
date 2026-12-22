import React, { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';

type VoiceStatus = 'idle' | 'starting' | 'listening' | 'detected' | 'error';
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

// Normalize spacing and punctuation, but avoid generic phrases like "help me".
export function matchesVoiceSOS(text: string): boolean {
  const normalized = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return /\b(?:help safe ?path|safe ?path help)\b/.test(normalized);
}

export function VoiceSosDemo() {
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [localReady, setLocalReady] = useState(false);
  const [localSetupBusy, setLocalSetupBusy] = useState(false);
  const setupGeneration = useRef(0);
  const [message, setMessage] = useState('Microphone off. Start listening when you are ready.');

  const releaseRecognition = () => {
    const current = recognitionRef.current;
    recognitionRef.current = null;
    if (current) {
      current.onstart = current.onend = current.onerror = current.onresult = null;
      try { current.abort(); } catch { /* already stopped */ }
    }
  };

  const stop = () => {
    releaseRecognition();
    setStatus('idle');
    setMessage('Listening stopped. Microphone off.');
  };

  const detect = (source: 'voice' | 'sample') => {
    releaseRecognition();
    setStatus('detected');
    setMessage(source === 'voice'
      ? 'Voice keyword detected. Simulated SOS activated; no alert was sent.'
      : 'Sample keyword matched. Simulated SOS activated; no microphone or alert was used.');
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && recognitionRef.current) stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      setupGeneration.current++;
      releaseRecognition();
    };
  }, []);

  const prepareLocal = async () => {
    const Recognition = recognitionConstructor();
    if (!Recognition?.available || !Recognition.install || !window.isSecureContext) {
      setStatus('error');
      setMessage('On-device speech is unavailable in this browser. Try an updated desktop Chrome or the sample test.');
      return;
    }
    const generation = ++setupGeneration.current;
    setLocalSetupBusy(true);
    setStatus('idle');
    setMessage('Checking the browser’s on-device English recognition pack...');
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
      setMessage('English on-device speech is ready. Press Start on-device listening to use your microphone.');
    } catch {
      if (setupGeneration.current === generation) {
        setLocalReady(false);
        setStatus('error');
        setMessage('Could not prepare on-device speech. Try an updated browser, check your connection, or use the sample test.');
      }
    } finally {
      if (setupGeneration.current === generation) setLocalSetupBusy(false);
    }
  };

  const begin = (local = false) => {
    if (recognitionRef.current) return;
    const Recognition = recognitionConstructor();
    if (!Recognition || !window.isSecureContext) {
      setStatus('error');
      setMessage('Speech recognition is unavailable in this browser. Use the sample test or try a supported browser over HTTPS.');
      return;
    }
    setStatus('starting');
    setMessage('Waiting for microphone permission and speech recognition...');
    try {
      const recognition = new Recognition();
      recognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';
      if (local) {
        if (!localReady || !('processLocally' in recognition)) throw new Error('On-device speech unavailable');
        recognition.processLocally = true;
      }
      recognition.onstart = () => {
        if (recognitionRef.current !== recognition) return;
        setStatus('listening');
        setMessage(local ? 'Listening on device. Say HELP SAFEPATH or SAFEPATH HELP.' : 'Listening. Say HELP SAFEPATH or SAFEPATH HELP.');
      };
      recognition.onresult = event => {
        if (recognitionRef.current !== recognition) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal && matchesVoiceSOS(result[0].transcript)) {
            detect('voice');
            return;
          }
        }
      };
      recognition.onerror = event => {
        if (recognitionRef.current !== recognition) return;
        releaseRecognition();
        setStatus('error');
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
        setStatus('idle');
        setMessage('Listening ended. Start again to retry.');
      };
      recognition.start();
    } catch {
      releaseRecognition();
      setStatus('error');
      setMessage('Could not start speech recognition. Check browser support or use the sample test.');
    }
  };

  const active = status === 'starting' || status === 'listening';
  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center"><Mic className="w-6 h-6" /></div>
      <h3 className="text-base font-bold text-slate-900 dark:text-white">Voice Keyword SOS</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">Exam simulation. Start listening and say “HELP SAFEPATH”. A detected keyword demonstrates the SOS response without sending alerts.</p>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">Microphone use is optional; your browser may process speech through its speech service. SafePath does not save the recording or transcript. Listening ends when you leave this page or stop.</p>
      <div role="status" aria-live="polite" className={'rounded-xl p-2 text-xs font-semibold ' + (status === 'detected' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200')}>{message}</div>
      <button type="button" disabled={localSetupBusy} onClick={active ? stop : () => begin(false)} className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
        {active ? 'Stop listening' : 'Start listening'}
      </button>
      <button type="button" disabled={active || localSetupBusy} onClick={localReady ? () => begin(true) : prepareLocal} className="w-full py-2.5 px-3 rounded-xl border border-indigo-500 text-indigo-700 dark:text-indigo-300 text-xs font-bold disabled:opacity-50">
        {localSetupBusy ? 'Preparing on-device speech...' : localReady ? 'Start on-device listening' : 'Set up on-device speech (language pack)'}
      </button>
      <button type="button" disabled={active || localSetupBusy} onClick={() => { if (matchesVoiceSOS('HELP SAFEPATH')) detect('sample'); }} className="w-full py-2 px-3 rounded-xl border border-indigo-500 text-indigo-600 dark:text-indigo-300 text-xs font-bold disabled:opacity-50">Test sample keyword (no microphone)</button>
    </div>
  );
}
