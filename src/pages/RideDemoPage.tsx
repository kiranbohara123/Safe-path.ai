import { useEffect, useState, useRef } from 'react';
import { ShieldCheck, Play, Pause, RotateCcw, Maximize2, Eye, ShieldAlert, Navigation, CircleCheck, ArrowUpRight, Car, Route, Radio, TriangleAlert } from 'lucide-react';
import { DemoCity, demoCities, type DemoCityKey } from '../components/map/DemoCity';
import './ride-demo.css';

const titles=['Choose a route','Finding a driver','Driver approaching','Ready for pickup','Trip in progress','Route check','On the way','Trip complete'];
const actions=['Request ride','Accept as driver','','Verify & start trip','','Continue on route','','Replay trip'];
const phases=['Request','Match','Pickup','Travel','Finish'];
const steps=[0,1,1,2,3,3,3,4];
const pin='5824';
const durations=[0,2.4,8,3.5,5,5,16,0];

export function RideDemoPage(){
  const [city,setCity]=useState<DemoCityKey>('bengaluru');
  const [stage,setStage]=useState(0);
  const [progress,setProgress]=useState(0);
  const [choice,setChoice]=useState(0);
  const [speed,setSpeed]=useState(1);
  const [auto,setAuto]=useState(false);
  const [paused,setPaused]=useState(false);
  const [risk,setRisk]=useState(true);
  const [guardian,setGuardian]=useState(false);
  const [alert,setAlert]=useState(false);
  const [code,setCode]=useState('');
  const [rating,setRating]=useState(0);
  const [rerouted,setRerouted]=useState(false);
  const [focus,setFocus]=useState(false);
  const progressRef=useRef(0);
  const scenario=demoCities[city];
  const corridors=scenario.corridors;
  const route=corridors[choice];
  const duration=stage===6?route.mins:durations[stage];
  const moving=stage===2||stage===4||stage===6;
  const running=stage>0 && stage<7 && (moving||auto);
  const stopped=paused||alert;
  const tripProgress=stage===7?1:stage===6?.2+.8*progress:stage===5?.2:stage===4?.2*progress:0;
  const canSelect=stage===0||stage===5;
  const fare=Math.round(scenario.baseFare+scenario.perKm*route.km);
  function next(value:number){
    progressRef.current=0;setProgress(0);setStage(value);setPaused(false);setAlert(false);
    if(value===7)setAuto(false);
  }
  function reset(){
    next(0);setChoice(0);setGuardian(false);setAuto(false);setRating(0);setCode('');setRisk(true);setRerouted(false);
  }
  function switchCity(value:DemoCityKey){
    if(stage!==0&&stage!==7)return;
    if(value===city)return;
    reset();setCity(value);
  }
  function select(n:number){
    if(!canSelect || stopped) return;
    if(stage===5 && n!==choice) setRerouted(true);
    setChoice(n);
  }
  useEffect(()=>{
    if(!running||stopped)return;
    let id=0,last=performance.now();
    const tick=(now:number)=>{
      const delta=Math.min(100,now-last);last=now;
      progressRef.current=Math.min(1,progressRef.current+delta*speed/(1000*duration));
      if(progressRef.current>=1){next(stage+1);return}
      setProgress(progressRef.current);id=requestAnimationFrame(tick);
    };
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
  },[running,stopped,speed,stage,duration]);
  useEffect(()=>{
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setAlert(false);setFocus(false)}};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[]);
  const fullscreen=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(focus){setFocus(false);return}
    try{await document.documentElement.requestFullscreen()}catch{setFocus(true)}
  };
  const primary=()=>{
    if(stage===7)reset();
    else if(!moving && !stopped)next(stage+1);
  };
  return <main className={'rd'+(focus?' rd-focus':'')}>
    <header>
      <div className="rd-brand"><i><ShieldCheck size={23}/></i>SafePath<span>AI</span></div>
      <div className="rd-pill"><Radio size={14}/> Presentation · Simulation</div>
      {location.protocol!=='file:' && <a href="/map">Live planner <ArrowUpRight size={16}/></a>}
      <button onClick={fullscreen} aria-label="Toggle fullscreen"><Maximize2 size={17}/></button>
    </header>
    <div className="rd-grid">
      <section className="rd-board">
        <div className="rd-bar">
          <strong><Navigation size={15}/> {scenario.name} overview</strong>
          <button aria-pressed={risk} onClick={()=>setRisk(!risk)}><ShieldAlert size={15}/> Risk zones</button>
          <button aria-pressed={guardian} onClick={()=>setGuardian(!guardian)}><Eye size={15}/> Guardian</button>
          <button className="rd-sos" onClick={()=>setAlert(true)}>SOS preview</button>
        </div>
        <div className="rd-scene">
          <DemoCity city={city} route={choice} stage={stage} progress={progress} risks={risk} paused={stopped} speed={speed} select={select}/>
          {guardian && <div className="rd-pop"><button aria-label="Close guardian" onClick={()=>setGuardian(false)}>×</button><strong>Guardian preview</strong><p>{titles[stage]} · {Math.round(100*tripProgress)}% of trip</p><p>{stage<2?'Awaiting match': 'Arjun · DEMO 24'} · No link sent</p></div>}
          {alert && <div className="rd-curtain" role="dialog" aria-modal="true" aria-label="Simulated SOS">
            <div><TriangleAlert size={28}/><h2>Simulated SOS</h2><p>In this preview, a guardian would see the trip status and vehicle position. No message, call or location has been sent.</p>
              <button autoFocus onClick={()=>setAlert(false)}>Dismiss preview</button></div>
          </div>}
        </div>
        <div className="rd-key">{corridors.map(r=><span key={r.name}><i style={{background:r.color}}/>{r.name}</span>)}<span>Schematic • not live geography</span></div>
        <div className="rd-play">
          <button aria-label={paused?'Resume':'Pause'} disabled={!running||alert} onClick={()=>setPaused(!paused)}>{paused?<Play size={17}/>:<Pause size={17}/>}</button>
          <button onClick={reset} aria-label="Reset demo"><RotateCcw size={17}/></button>
          <div className="rd-speeds">{[1,2,4].map(s=><button key={s} aria-pressed={speed===s} onClick={()=>setSpeed(s)}>{s}×</button>)}</div>
          <button className="rd-auto" disabled={alert||stage===7} aria-pressed={auto} onClick={()=>{
            if(stage===0)next(1);
            if(auto&&!moving){progressRef.current=0;setProgress(0)}
            setPaused(false); setAuto(!auto);
          }}><Play size={14}/>{auto?'Switch to manual':'Auto play'}</button>
        </div>
      </section>
      <aside>
        <div className="rd-steps">{phases.map((name,i)=><span key={name} className={steps[stage]>=i?'done':''}>{name}</span>)}</div>
        <div className="rd-kicker">{auto?'Automatic walkthrough':'Interactive ride'} · {paused?'Paused':'Step '+(steps[stage]+1)+' / 5'}</div>
        <h1 aria-live="polite">{titles[stage]}</h1>
        <div className="rd-city" role="group" aria-label="Choose demonstration city">
          {(Object.keys(demoCities) as DemoCityKey[]).map(key=><button key={key} aria-pressed={city===key} disabled={stage!==0&&stage!==7} onClick={()=>switchCity(key)}>{demoCities[key].name}</button>)}
        </div>
        <div className="rd-stops"><span>{scenario.pickup}</span><span>{scenario.destination}</span></div>
        {stage===5 && <p className="rd-note">Junction ahead. Compare the corridors and pick a detour, or keep your route.</p>}
        {canSelect?<div className="rd-routes">{corridors.map((r,i)=>
          <button key={r.name} style={{borderColor:choice===i?r.color:undefined}} aria-pressed={choice===i} onClick={()=>select(i)}>
            <Route size={21} color={r.color}/><div><strong>{r.name}</strong><small>{r.km} km · {r.mins} min</small></div>
            <div className="rd-score" style={{color:r.color}}>{r.score}<small>/100 sample</small></div>
          </button>)}</div>:<>
          <div className="rd-match">{stage===7?<CircleCheck/>:<Car/>}<div><strong>{stage===1?'Matching nearby':stage===7?'Arrived at '+scenario.destination:'Arjun Das · Verified'}</strong><small>{stage===1?'Waiting for acceptance':'Silver Nexon · DEMO 24'}</small></div></div>
          {stage===3 && <div className="rd-pin">Sample pickup code <b>{pin}</b>{!auto && <><input placeholder="Enter pickup code" aria-label="Enter pickup code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,4))} inputMode="numeric"/>{code.length===4 && code!==pin && <small>Incorrect code. Try again.</small>}</>}</div>}
          {stage===7 && <div className="rd-stars">{rating?'You rated this trip '+rating+'/5':'Rate your ride'}<div>{[1,2,3,4,5].map(n=><button key={n} aria-label={n+' stars'} onClick={()=>setRating(n)} style={{color:n<=rating?'#ffc467':'#849bb4'}}>★</button>)}</div></div>}
          <div className="rd-track"><strong>{rerouted?'Detour · ':''}{route.name}</strong><span>{stage===2?Math.round(progress*100)+'% to pickup':Math.round(tripProgress*100)+'% travelled'}</span></div>
          <progress value={stage===2?progress:tripProgress} max="1"/>
          <p className="rd-note">{stage===2?'Watch the white car follow the purple pickup path.':stage===3?'The driver checks the passenger code before leaving.':stage===7?'Simulation complete. No payment collected.':route.description}</p>
        </>}
        {stage===0 && <p className="rd-note">{route.description}</p>}
        <div className="rd-total"><span>{stage===7?'Sample receipt':'Sample fare'}</span><strong>{scenario.currency}{fare}</strong></div>
        {moving || auto ? <div className="rd-moving"><Radio size={17}/>{stopped?'Playback paused':moving?'Vehicle moving':'Automatic next step'} · {Math.ceil((1-progress)*duration/speed)}s</div>:
          <button className="rd-primary" onClick={primary} disabled={alert || (stage===3 && code!==pin)}>{actions[stage]} <ArrowUpRight size={17}/></button>}
        <small className="rd-disclaimer">Illustrative schematic and sample scores, distances and fares. Named city endpoints only; no real rides or alerts.</small>
      </aside>
    </div>
  </main>
}
