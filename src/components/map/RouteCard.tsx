import React from 'react';
import type { RouteOption } from '../../types';

interface RouteCardProps {
  route: RouteOption;
  sample?: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onStartNavigation: () => void;
  onRequestRide?: () => void;
  onSimulate?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}


export const RouteCard: React.FC<RouteCardProps> = ({route,isSelected,sample,onSelect,onStartNavigation,onRequestRide,onSimulate,onMouseEnter,onMouseLeave})=>{
  const color = route.type==='fastest'?'#fbbf24':route.type==='balanced'?'#60a5fa':'#34d399';
  const scored=typeof route.safetyScore==='number';
  return <article className="sp-route" style={{borderColor:isSelected?color:undefined}} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
    <button className="sp-choice" aria-pressed={isSelected} onClick={onSelect}>
      <strong><i style={{background:color}}/>{route.name}</strong><b style={{color}}>{route.duration}</b>
      <span>{route.distance} · {scored ? route.safetyScore+(route.dataStatus==='LIMITED_DATA'?'/100 partial evidence':'/100 safety') : 'Safety data unavailable'}</span>
      <span>{isSelected?'✓ Selected':'Choose'}</span>
    </button>
    <p className="sp-evidence">Coverage: {typeof route.safetyDataCoverage === 'number' ? Math.round(route.safetyDataCoverage*100)+'%' : 'Unavailable'} · Confidence: {route.dataStatus === 'UNAVAILABLE' ? 'Unavailable' : typeof route.confidenceScore === 'number' ? route.confidenceScore+'%' : 'Unavailable'}</p>
    {isSelected && (sample ? <a className="sp-book" href="/ride-demo">Preview a simulated trip →</a> : <>
      {onRequestRide && (localStorage.getItem('safepath_token')?<button className="sp-book" onClick={onRequestRide}>Request Safe Ride →</button>:<a className="sp-book" href="/login">Sign in to request a ride</a>)}
      <div className="sp-presets"><button onClick={onStartNavigation}>Preview navigation</button>{onSimulate && <button onClick={onSimulate}>What if?</button>}</div>
    </>)}
  </article>
}
