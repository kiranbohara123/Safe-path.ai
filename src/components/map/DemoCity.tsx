import { memo, useEffect, useRef } from 'react';

const bengaluruCorridors = [
  {name:'Safety-aware',color:'#53efbe',km:5.4,mins:16,score:92,description:'Illustrative safety-aware route passing a sample assistance facility.',path:'M300 350 H353 Q370 350 370 367 V414 Q370 430 386 430 H554 Q570 430 570 414 V151 Q570 135 586 135 H690'},
  {name:'Balanced',color:'#74b6ff',km:4.7,mins:13,score:79,description:'Illustrative balanced route using the central district.',path:'M300 350 H345 Q360 350 370 340 L460 250 Q470 240 485 240 H634 Q650 240 650 224 V151 Q650 135 666 135 H690'},
  {name:'Fastest',color:'#ffc467',km:4.1,mins:11,score:61,description:'Illustrative fastest route through a sample low-light zone.',path:'M300 350 V150 Q300 135 315 135 H690'}
];

export const demoCities = {
  bengaluru:{name:'Bengaluru',pickup:'Cubbon Park',destination:'MG Road Metro',currency:'₹',baseFare:40,perKm:16,corridors:bengaluruCorridors,
    districts:['CUBBON DISTRICT','CIVIC CENTRE','CENTRAL MARKET','METRO DISTRICT','EAST DISTRICT','SOUTH LOOP']},
  manhattan:{name:'Manhattan',pickup:'City Hall',destination:'Union Square',currency:'$',baseFare:3,perKm:2.5,corridors:[
    {name:'Safety-aware',color:'#53efbe',km:6.1,mins:18,score:90,description:'Illustrative longer route via a sample assistance facility.',path:'M300 350 H370 V430 H570 V240 H650 V135 H690'},
    {name:'Balanced',color:'#74b6ff',km:4.9,mins:14,score:79,description:'Illustrative balanced route across the midtown grid.',path:'M300 350 H470 V240 H570 V135 H690'},
    {name:'Fastest',color:'#ffc467',km:4.4,mins:12,score:65,description:'Illustrative shorter route through a sample risk zone.',path:'M300 350 V135 H690'}],
    districts:['CIVIC DISTRICT','DOWNTOWN GRID','CENTRAL AVENUES','SQUARE DISTRICT','EAST DISTRICT','SOUTH GRID']},
} as const;
export type DemoCityKey = keyof typeof demoCities;
const approach='M60 75 V224 Q60 240 76 240 H134 Q150 240 150 256 V350';
const firstLeg='M150 350 H300';
const streets=['M0 75H840','M0 135H840','M0 240H840','M0 350H840','M0 430H840','M0 505H840',
  ...[60,150,223,300,370,470,570,650,747,802].map(x=>'M'+x+' 0V550'),
  'M-35 367L209 611','M215 495L691 19','M465 550L530 485H690L855 320','M-20 195H242L447 -10'];
const river='M410 -30C390 69 549 133 516 270S423 407 448 570';
const City=memo(function City({city}:{city:DemoCityKey}){
  return <>
    <defs>
      <pattern id="blocks" patternUnits="userSpaceOnUse" width="75" height="62">
        <rect width="75" height="62" fill="#122130"/>
        <path d="M0 0H75M0 31H75M36 0V62M0 0V62" stroke="#273747" strokeWidth="2"/>
        <path fill="#1c3041" d="M5 5h26v9H16v10H5z M41 6h13v19H41z M58 6h12v19H58z M5 36h11v21H5z M19 36h12v21H19z M41 36h29v20H55V46H41z"/>
        <path stroke="#2a4051" d="M5 5h26M40 6h14M5 36h11M41 36h28"/>
        <path stroke="#d4ac6850" d="M7 6h3M43 37h5M66 25h3"/>
      </pattern>
      <pattern id="trees" width="31" height="24" patternUnits="userSpaceOnUse">
        <rect width="31" height="24" fill="#123933"/><circle cx="6" cy="8" r="6" fill="#1b4a40"/><circle cx="22" cy="18" r="5" fill="#1b5144"/>
      </pattern>
      <filter id="halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
      <radialGradient id="zone"><stop stopColor="#ff655c" stopOpacity=".45"/><stop offset="1" stopColor="#ef465d" stopOpacity=".07"/></radialGradient>
      <linearGradient id="beam"><stop stopColor="#fff7cb" stopOpacity=".52"/><stop offset="1" stopColor="#fff7cb" stopOpacity="0"/></linearGradient>
    </defs>
    <rect width="840" height="550" fill="url(#blocks)"/>
    <path fill="url(#trees)" d="M62 78H210L100 188H62zM65 250H141V341H65z M575 254H733V338H575z M232 358H344L232 469z M660 10H740V125H660zM10 440H134V499H10z"/>
    <path fill="none" stroke="#56928070" strokeWidth="3" d="M586 264L729 330M601 338L702 254M75 252L130 340M66 86L161 112"/>
    <path d={river} stroke="#224655" strokeWidth="58" fill="none"/>
    <path d={river} stroke="#0c344d" strokeWidth="48" fill="none"/>
    <path d={river} stroke="#146386" strokeWidth="1.5" strokeDasharray="24 14 6 4" fill="none"/>
    {[['#0a1622',17],['#34485a',13],['#25384a',10],['#516578',.85]].map(([stroke,width],i)=>
      <g key={i} fill="none" stroke={String(stroke)} strokeWidth={width} strokeDasharray={i===3?'5 6':undefined}>{streets.map(d=><path key={d} d={d}/>)}</g>)}
    {[[122,52],[181,292],[361,105],[655,299],[706,405],[305,483]].map(([x,y],i)=>{const name=demoCities[city].districts[i];return <text key={name} x={x} y={y} textAnchor="middle" fill="#acc4d5" letterSpacing="2.4" fontSize="11" fontWeight="700" stroke="#0f2133" strokeWidth="4" paintOrder="stroke">{name}</text>})}
    <g fontSize="12" fontWeight="700" fill="#b4dcf6"><rect x="592" y="363" width="22" height="22" rx="7" fill="#167686"/><path stroke="white" strokeWidth="3" d="M596 374h14m-7-7v14"/><text x="620" y="379">Sample facility</text>
      <rect x="244" y="207" width="22" height="22" rx="7" fill="#4264af"/><text x="249" y="222" fill="white">M</text><text x="192" y="222">Sample transit</text></g>
    {streets.slice(0,16).map((d,i)=><g key={i}>
      <rect x="-5" y="-2" rx="2" width="10" height="4" fill={i%3?'#bcd1d9':'#e6a962'}/><rect x="4" y="-2" width="2" height="4" fill="#fff3c2"/>
      <animateMotion path={d} rotate="auto" dur={12+i%6+'s'} begin={-i*2.7+'s'} repeatCount="indefinite"/>
    </g>)}
  </>;
});

function Pin({x,y,name,color}:{x:number;y:number;name:string;color:string}){
  return <g transform={'translate('+x+' '+y+')'}>
    <circle r="17" fill={color} opacity=".2"/><circle r="9" fill="#081620" stroke={color} strokeWidth="4"/>
    <path stroke={color} strokeWidth="2" d="M0 -9V-25"/><rect x="-69" y="-56" width="138" height="33" rx="10" fill="#091622" stroke={color}/>
    <text textAnchor="middle" y="-35" fill="white" fontSize="14" fontWeight="700">{name}</text>
  </g>
}
interface Props {city:DemoCityKey;route:number; stage:number; progress:number; risks:boolean; paused:boolean; speed:number; select:(n:number)=>void}
export function DemoCity({city,route,stage,progress,risks,paused,speed,select}:Props){
  const svg=useRef<SVGSVGElement>(null);
  const track=useRef<SVGPathElement>(null);
  const vehicle=useRef<SVGGElement>(null);
  const scenario=demoCities[city];
  const corridors=scenario.corridors;
  const selected=corridors[route];
  const d=stage<3?approach:stage<5?firstLeg:selected.path;
  const fraction=stage<2?0:stage===2 || stage===4 || stage===6?progress:stage===5?0:1;
  useEffect(()=>{
    const path=track.current!;
    const len=path.getTotalLength(), at=len*fraction;
    const p=path.getPointAtLength(at), a=path.getPointAtLength(Math.max(at-1,0)), b=path.getPointAtLength(Math.min(at+1,len));
    vehicle.current?.setAttribute('transform','translate('+p.x+' '+p.y+') rotate('+Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+')');
  },[d,fraction]);
  useEffect(()=>{if(paused)svg.current?.pauseAnimations();else svg.current?.unpauseAnimations()},[paused]);
  return <svg ref={svg} viewBox="0 0 840 550" role="img" aria-label={`Illustrative ${scenario.name} schematic with three sample routes from ${scenario.pickup} to ${scenario.destination}`}>
    <City city={city}/>
    {risks && <g><circle cx="345" cy="181" r="79" fill="url(#zone)" stroke="#ff7c80" strokeDasharray="5 5"/><rect x="316" y="165" width="91" height="26" rx="9" fill="#502331"/><text x="361" y="182" fontSize="13" fill="#ffb5ae" textAnchor="middle">Low light</text>
      <circle cx="663" cy="446" r="47" fill="url(#zone)" stroke="#ff7c80" strokeDasharray="5 5"/></g>}
    {corridors.map((r,i)=>i!==route && <g key={i} onClick={()=>select(i)} style={{cursor:stage===0||stage===5?'pointer':'default'}}>
      <path d={r.path} stroke="transparent" strokeWidth="21" fill="none"/>
      <path d={r.path} stroke={r.color} opacity=".85" strokeDasharray="7 7" strokeWidth="3.5" fill="none"/>
    </g>)}
    {[firstLeg,selected.path].map(path=><g key={path} fill="none" stroke={selected.color} strokeLinecap="round">
      <path d={path} strokeWidth="14" opacity=".55" filter="url(#halo)"/><path d={path} stroke="#071528" strokeWidth="10"/><path d={path} strokeWidth="6"/>
      <path d={path} stroke="white" strokeWidth="2" strokeDasharray="5 36" opacity=".8"><animate attributeName="stroke-dashoffset" from="41" to="0" dur={1.5/speed+'s'} repeatCount="indefinite"/></path>
    </g>)}
    {stage<3 && <path d={approach} fill="none" stroke="#bda0ff" strokeDasharray="5 6" strokeWidth="4"/>}
    <path ref={track} d={d} pathLength="1" stroke="#ebfffc" strokeWidth="4" strokeDasharray={fraction+' 1'} fill="none"/>
    <Pin x={150} y={350} name={scenario.pickup} color="#62f4c2"/><Pin x={690} y={135} name={scenario.destination} color="#9acaff"/>
    <g ref={vehicle}>
      <circle r="26" fill="#48d7ff33" stroke="#e0fffe99"/>
      <path fill="url(#beam)" d="M13 -10L63 -24V24L13 10Z"/>
      <rect x="-21" y="-11" width="42" height="24" rx="8" fill="#07131a"/>
      <rect x="-20" y="-12" width="40" height="22" rx="7" fill="#f3fffc"/>
      <path d="M-13 -8H9L13 -5V4L9 7H-13L-16 4V-5Z" fill="#133044"/><rect x="-9" y="-8" width="13" height="15" fill="#c9f7e7" rx="3"/>
      <path stroke="#ff5757" strokeWidth="3" d="M-19 -8v5m0 4v5"/><path stroke="#ffffcf" strokeWidth="3" d="M19 -8v5m0 4v5"/>
    </g>
  </svg>
}
