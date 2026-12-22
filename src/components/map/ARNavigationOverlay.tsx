import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, X, Navigation2, ShieldCheck, RefreshCw, AlertCircle } from 'lucide-react';
import type { RouteOption } from '../../types';

interface ARNavigationOverlayProps { onClose: () => void; activeRoute?: RouteOption | null; }
type CameraStatus = 'starting' | 'live' | 'unavailable' | 'paused';

function cameraMessage(error:unknown):string {
  const name=(error as {name?:string})?.name;
  if(name==='NotAllowedError'||name==='PermissionDeniedError')return 'Camera permission was denied. Allow camera access in your browser settings, then try again.';
  if(name==='NotFoundError'||name==='DevicesNotFoundError')return 'No camera was found on this device. You can still review the selected route below.';
  if(name==='NotReadableError'||name==='TrackStartError')return 'The camera is busy or unavailable. Close other camera apps, then retry.';
  return 'The camera could not start. Check the device and browser permissions, then retry.';
}

export const ARNavigationOverlay: React.FC<ARNavigationOverlayProps> = ({ onClose, activeRoute }) => {
  const videoRef=useRef<HTMLVideoElement>(null);
  const closeRef=useRef(onClose);
  closeRef.current=onClose;
  const closeButtonRef=useRef<HTMLButtonElement>(null);
  const [status,setStatus]=useState<CameraStatus>('starting');
  const [message,setMessage]=useState('Requesting camera access...');
  const [attempt,setAttempt]=useState(0);

  // One camera request per opening or explicit retry. Do not depend on toast
  // state, parent renders, or time updates. Stop even a permission request
  // that resolves after the overlay was closed.
  useEffect(()=>{
    let disposed=false,paused=false;
    let stream:MediaStream|null=null;
    const el=videoRef.current;
    const release=()=>{
      const current=stream;stream=null;
      current?.getTracks().forEach(track=>track.stop());
      if(el) { el.pause(); el.srcObject=null; }
    };
    const onEnded=()=>{if(!disposed&&!paused){release();setStatus('unavailable');setMessage('Camera disconnected. Try again or return to the map.');}};
    const onHidden=()=>{if(document.hidden&&!disposed){paused=true;release();setStatus('paused');setMessage('Camera paused while this page was hidden. Resume only when you want to use it.');}};
    document.addEventListener('visibilitychange',onHidden);
    const start=async()=>{
      setStatus('starting');setMessage('Requesting camera access...');
      if(!navigator.mediaDevices?.getUserMedia){setStatus('unavailable');setMessage('Camera access requires a supported browser and secure HTTPS connection.');return;}
      try {
        const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        if(disposed||paused||document.hidden){acquired.getTracks().forEach(t=>t.stop());if(!disposed&&!paused){setStatus('paused');setMessage('Camera paused while this page was hidden.');}return;}
        stream=acquired;
        acquired.getVideoTracks().forEach(track=>track.addEventListener('ended',onEnded,{once:true}));
        if(!el)throw new Error('Video element unavailable');
        el.srcObject=acquired;
        await el.play();
        if(!disposed&&!paused&&stream===acquired){setStatus('live');setMessage('Live camera preview');}
      }catch(error){if(!disposed&&!paused){release();setStatus('unavailable');setMessage(cameraMessage(error));}}
    };
    // Defer until the mount is stable; a StrictMode rehearsal cleanup must
    // not open a second device request.
    const startTimer=window.setTimeout(()=>{if(!disposed&&!paused)void start();},0);
    return ()=>{disposed=true;window.clearTimeout(startTimer);document.removeEventListener('visibilitychange',onHidden);release();};
  },[attempt]);

  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';closeButtonRef.current?.focus();
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')closeRef.current();};
    document.addEventListener('keydown',key);
    return ()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',key);previous?.focus();};
  },[]);

  return createPortal(
    <div className="fixed inset-0 z-[10000] bg-[#070b14] text-white overflow-y-auto flex flex-col" role="dialog" aria-modal="true" aria-labelledby="ar-title" style={{minHeight:'100dvh'}}>
      <video ref={videoRef} autoPlay playsInline muted className={'absolute inset-0 w-full h-full object-cover '+(status==='live'?'opacity-100':'opacity-0')} aria-label="Live camera preview"/>
      <div className="relative z-10 p-4 flex justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent" style={{paddingTop:'max(1rem, env(safe-area-inset-top))'}}>
        <div><h2 id="ar-title" className="text-emerald-300 font-bold tracking-wide flex items-center gap-2"><ShieldCheck size={20}/> AR Safe-Walk</h2><p className="text-xs text-slate-200 mt-1">Camera-assisted route preview</p></div>
        <button ref={closeButtonRef} onClick={onClose} aria-label="Close AR Safe-Walk" className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-white bg-slate-900/90 border border-white/20"><X size={22}/></button>
      </div>
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-4 gap-4 min-h-[240px]">
        {status==='live'?<div className="rounded-full w-16 h-16 border-2 border-white/70 bg-black/30 flex items-center justify-center"><Camera size={28}/></div>:
          <div className="max-w-sm w-full p-5 bg-slate-900/95 border border-slate-700 rounded-2xl text-center" role="status">
            <div className="flex justify-center text-indigo-300 mb-3">{status==='starting'?<RefreshCw className="animate-spin" size={28}/>:<AlertCircle size={28}/>}</div>
            <h3 className="font-semibold">{status==='starting'?'Starting camera':status==='paused'?'Camera paused':'Camera unavailable'}</h3>
            <p className="text-sm text-slate-300 mt-2">{message}</p>
            {status!=='starting'&&<button onClick={()=>setAttempt(x=>x+1)} className="mt-4 rounded-xl bg-indigo-600 px-5 py-3 font-semibold">{status==='paused'?'Resume camera':'Retry camera'}</button>}
            <button onClick={onClose} className="mt-3 block mx-auto text-sm text-slate-300 underline">Return to map</button>
          </div>}
      </div>
      <div className="relative z-10 p-4 bg-gradient-to-t from-black via-black/90 to-transparent" style={{paddingBottom:'max(1rem, env(safe-area-inset-bottom))'}}>
        <div className="mx-auto max-w-md rounded-2xl bg-slate-900/90 p-4 border border-slate-600">
          <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold"><Navigation2 size={18}/> Selected route</div>
          {activeRoute?<><p className="font-semibold mt-1">{activeRoute.name}</p><div className="grid grid-cols-2 gap-2 text-sm mt-2"><p>{activeRoute.distance}</p><p>{activeRoute.duration}</p><p className="col-span-2 text-slate-300">{typeof activeRoute.safetyScore==='number'?'Evidence score: '+activeRoute.safetyScore+'/100 (not a safety guarantee)':'Safety evidence unavailable'}</p></div></>:<p className="mt-2 text-slate-300 text-sm">Select a route on the map first to review its details.</p>}
          <p className="text-xs text-slate-300 mt-3">This is a live camera preview, not spatially registered AR guidance. Use the map for directions. No audio or video is recorded by this feature.</p>
          <p className="text-xs mt-2 text-indigo-200" aria-live="polite">{status==='live'?'Camera live':status==='starting'?'Camera starting':status==='paused'?'Camera paused':'Camera off'}</p>
        </div>
      </div>
    </div>,document.body
  );
};
