import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Clock, Navigation, Navigation2, ShieldAlert } from 'lucide-react';
import type { RouteOption, SimulationResponse } from '../../types';
import { SimulatorStateRenderer } from './SimulatorStateRenderer';

export function routeTimeZone(route:RouteOption|null):string {
  const p=route?.coordinates?.[0]??route?.path?.[0];
  if(p&&p[0]>12&&p[0]<14&&p[1]>77&&p[1]<79)return 'Asia/Kolkata';
  if(p&&p[0]>40&&p[0]<41&&p[1]>-75&&p[1]<-73)return 'America/New_York';
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
// Compute the next occurrence of a wall-clock time in the route's timezone.
export function nextRouteDeparture(clock:string,zone:string,now=new Date()):string {
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock))throw new Error('Choose a valid departure time.');
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const parts=(d:Date)=>Object.fromEntries(formatter.formatToParts(d).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
  const current=parts(now),[hour,minute]=clock.split(':').map(Number);
  const target=(dayOffset:number)=>{
    const desired=Date.UTC(current.year,current.month-1,current.day+dayOffset,hour,minute);
    let guess=desired;
    for(let i=0;i<3;i++){const p=parts(new Date(guess));const represented=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);guess+=desired-represented;}
    const p=parts(new Date(guess));
    if(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)!==desired)throw new Error('This local time is unavailable due to a clock change. Choose another time.');
    return guess;
  };
  let t=target(0);if(t<=now.getTime())t=target(1);
  return new Date(t).toISOString();
}

type Preference='standard'|'balanced'|'maximum_safety';
interface Props {
  onClose:()=>void;
  onKeepPreview:()=>void;
  activeRoute:RouteOption|null;
  simulationData:SimulationResponse|null;
  isLoading:boolean;
  error:Error|null;
  isStale:boolean;
  onSimulate:(time:string,preference:Preference)=>Promise<void>;
}
export const WhatIfSimulator:React.FC<Props>=({onClose,onKeepPreview,activeRoute,simulationData,isLoading,error,isStale,onSimulate})=>{
  const [departureTime,setDepartureTime]=useState('23:00');
  const [preference,setPreference]=useState<Preference>('balanced');
  const [dirty,setDirty]=useState(false);
  const ref=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const zone=routeTimeZone(activeRoute);
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const old=document.body.style.overflow;document.body.style.overflow='hidden';ref.current?.focus();
    const h=(e:KeyboardEvent)=>{if(e.key==='Escape')closeRef.current();};
    document.addEventListener('keydown',h);
    return()=>{document.body.style.overflow=old;document.removeEventListener('keydown',h);previous?.focus();};
  },[]);
  const run=async()=>{setDirty(false);await onSimulate(departureTime,preference);};
  return createPortal(<div className="fixed inset-0 z-[9000] bg-black/75 p-2 sm:p-5 flex items-center justify-center">
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="simulator-title" className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#0a0f18] text-white border border-slate-700 outline-none shadow-xl">
      <div className="sticky top-0 bg-[#0a0f18] z-10 p-4 border-b border-white/10 flex justify-between gap-3">
        <div><h2 id="simulator-title" className="text-lg font-bold">What if?</h2><p className="text-xs text-slate-300 mt-1">Compare a hypothetical trip without changing your current route or booking.</p></div>
        <button onClick={onClose} aria-label="Close simulator" className="w-10 h-10 shrink-0 rounded-full hover:bg-white/10 flex items-center justify-center"><X size={22}/></button>
      </div>
      <div className="p-4 space-y-4">
        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">Selected map route</h3>
          <p className="text-sm mt-1">{activeRoute?.name??'No selected route'} · {activeRoute?.distance??'Distance unavailable'} · {activeRoute?.duration??'Time unavailable'}</p>
          <p className="text-xs text-slate-300 mt-1">The simulation compares the routing provider's default route now with your requested scenario, not necessarily the selected map alternative.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label htmlFor="sim-time" className="block text-xs font-bold text-slate-300 mb-1">Departure time ({zone})</label><div className="relative"><Clock className="absolute top-3 left-3 text-slate-400" size={16}/><input id="sim-time" type="time" value={departureTime} onChange={e=>{setDepartureTime(e.target.value);setDirty(true);}} className="w-full bg-slate-900 border border-slate-600 rounded-xl py-2.5 pl-10 pr-3 text-white" /></div><p className="text-[11px] text-slate-400 mt-1">Next occurrence in route local time.</p></div>
          <div><label htmlFor="sim-pref" className="block text-xs font-bold text-slate-300 mb-1">Route preference</label><div className="relative"><Navigation2 className="absolute top-3 left-3 text-slate-400" size={16}/><select id="sim-pref" value={preference} onChange={e=>{setPreference(e.target.value as Preference);setDirty(true);}} className="w-full bg-slate-900 border border-slate-600 rounded-xl py-2.5 pl-10 pr-2 text-white"><option value="balanced">Balanced</option><option value="maximum_safety">Higher evidence score</option><option value="standard">Fastest available</option></select></div></div>
        </div>
        <button onClick={()=>void run()} disabled={isLoading||!departureTime||!activeRoute} className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 font-bold flex justify-center items-center gap-2">{isLoading?<><Navigation className="animate-spin" size={16}/>Comparing routes...</>:<><ShieldAlert size={16}/>Simulate scenario</>}</button>
        <SimulatorStateRenderer simulationData={simulationData} isLoading={isLoading} error={error} isDirty={dirty} isStale={isStale} applyLoading={false} onApply={onKeepPreview} onRefresh={run}/>
      </div>
    </div>
  </div>,document.body);
};
