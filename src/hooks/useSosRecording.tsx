import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCloudSosEvidence } from './useCloudSosEvidence';

// Local by default; separate explicit consent enables time-limited backend sharing.
export function useSosRecording() {
  const cloud = useCloudSosEvidence();
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [state, setState] = useState<'off'|'preparing'|'ready'|'starting'|'recording'|'saved'|'error'>('off');
  const [message, setMessage] = useState('Recording is off.');
  const [url, setUrl] = useState('');
  const [extension, setExtension] = useState('webm');
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const blobUrl = useRef('');
  const allowed = useRef(false);
  const release = () => {
    clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  };
  const stop = () => {
    generation.current++;
    cloud.end();
    if (!recorder.current && state !== 'saved') { setState(allowed.current ? 'ready' : 'off'); setMessage('Recording stopped.'); }
    if (recorder.current?.state === 'recording') recorder.current.stop();
    release();
  };
  const clear = () => {
    if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    blobUrl.current = ''; setUrl('');
  };
  const prepare = async () => {
    if (state === 'preparing') return;
    const id = ++generation.current;
    setState('preparing'); setMessage('Allow camera and microphone to enable keyword recording.');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw Error('unsupported');
      const preview = await navigator.mediaDevices.getUserMedia({video: true, audio: true});
      preview.getTracks().forEach(track => track.stop());
      if (generation.current !== id) return;
      allowed.current = true; setEnabled(true); setState('ready');
      setMessage('Ready. A spoken SOS keyword will record camera and microphone for up to 60 seconds.');
    } catch {
      if (generation.current !== id) return;
      allowed.current = false; setEnabled(false); setState('error');
      setMessage('Camera and microphone unavailable or permission denied. No recording will start. Check browser permissions and try again.');
    }
  };
  const start = async () => {
    if (recorder.current || state === 'starting') return;
    const id = ++generation.current;
    const evidence = cloud.start();
    if(!allowed.current){if(evidence){setMessage('Camera recording was not enabled. Authorized GPS sharing can still run for up to 60 seconds.'); timer.current=setTimeout(()=>cloud.end(evidence),60000);}return;}
    setState('starting'); setMessage('Opening camera and microphone...');
    try {
      const capture = await navigator.mediaDevices.getUserMedia({video: {width: {ideal: 640}, height: {ideal: 480}}, audio: true});
      if (generation.current !== id) { capture.getTracks().forEach(track => track.stop()); if(evidence) cloud.end(evidence); return; }
      stream.current = capture;
      const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      const current = new MediaRecorder(capture, { ...(mimeType ? {mimeType} : {}), videoBitsPerSecond: 500000, audioBitsPerSecond: 64000 });
      const chunks: BlobPart[] = [];
      recorder.current = current;
      current.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      current.onstop = () => {
        release(); if (evidence) cloud.end(evidence); recorder.current = null;
        const blob = new Blob(chunks, {type: current.mimeType});
        if (!blob.size) { setState('error'); setMessage('No recording data was captured.'); return; }
        void cloud.upload(blob, evidence);
        clear(); blobUrl.current = URL.createObjectURL(blob); setUrl(blobUrl.current);
        setExtension(current.mimeType.includes('mp4') ? 'mp4' : 'webm');
        setState('saved'); setMessage('Recording stopped. Download before reloading or closing the page. Check backend saving status below.');
      };
      current.onerror = () => { stop(); setState('error'); setMessage('Recording interrupted by the browser.'); };
      capture.getTracks().forEach(track => { track.onended = stop; });
      current.start(1000); setState('recording'); setMessage('Recording camera and microphone. Stops after 60 seconds.');
      timer.current = setTimeout(stop, 60_000);
    } catch {
      release(); if (evidence) cloud.end(evidence); setState('error'); setMessage('Could not start camera and microphone recording. Check permissions and device availability.');
    }
  };
  const disable = () => { allowed.current = false; setEnabled(false); stop(); setState('off'); setMessage('Recording is off.'); };
  useEffect(() => () => {
    generation.current++;
    if (recorder.current) { recorder.current.onstop = null; recorder.current.ondataavailable = null; if (recorder.current.state !== 'inactive') recorder.current.stop(); }
    release(); if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
  }, []);
  useEffect(() => { allowed.current=false; setEnabled(false); generation.current++; if(recorder.current) { recorder.current.onstop=null; recorder.current.ondataavailable=null; if(recorder.current.state!=='inactive') recorder.current.stop(); recorder.current=null; } release(); clear(); setState('off'); setMessage('Recording is off.'); }, [user?.id]);
  const busy = state === 'recording' || state === 'starting';
  const panel = <section aria-label="SOS recording" className="space-y-2 mt-3 text-xs">
    <p role="status">{message}</p>
    {busy && <button type="button" onClick={stop} className="rounded bg-red-600 text-white px-3 py-2">Stop recording</button>}
    {cloud.panel}
    {url && <><video aria-label="Recorded SOS video" src={url} controls playsInline className="w-full max-h-40 rounded" /><a href={url} download={`safepath-sos.${extension}`} className="block underline">Download recording</a><button type="button" onClick={clear} className="underline">Delete recording</button></>}
  </section>;
  return {enabled,state,prepare,disable,start,stop,busy,panel,cloud};
}
