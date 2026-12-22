import bangalore from './data/bengaluru-environmental-evidence.json';
import nyc from './data/manhattan-environmental-evidence.json';
import { getTemporalState } from './solar.utils';

export type PublicEvidenceFactor = {
  name:string; nominal:number; reliability:number; score:number|null; description:string;
  evidenceStatus?:'scored'|'context'|'unavailable';
};
type Point={lat:number;lng:number};
type MappedWay={
  highway:string;lit:string|null;sidewalk:string|null;coords:number[][];bbox:number[];
};
type TransitStop=Point&{name:string;dayScheduled?:number;nightScheduled?:number;routeCount?:number;routes?:string};
type Snapshot={bounds:number[][];lamps:Point[];ways:MappedWay[];transit:TransitStop[]};
const kms=111195;
const clamp=(x:number,min=0,max=100)=>Math.max(min,Math.min(max,x));
function distance(lat:number,lng:number,p:Point){
  return kms*Math.hypot(p.lat-lat,(p.lng-lng)*Math.cos(lat*Math.PI/180));
}
function nearest<T extends Point>(lat:number,lng:number,points:T[],max:number){
  let best:{point:T;meters:number}|null=null;
  for(const point of points){
    const meters=distance(lat,lng,point);
    if(meters<=max&&(!best||best.meters>meters))best={point,meters};
  }
  return best;
}
function pointToWay(lat:number,lng:number,way:MappedWay){
  const scale=kms*Math.cos(lat*Math.PI/180);
  let best=Infinity;
  for(let i=1;i<way.coords.length;i++){
    const a=way.coords[i-1],b=way.coords[i];
    const x=(a[1]-lng)*scale,y=(a[0]-lat)*kms;
    const dx=(b[1]-a[1])*scale,dy=(b[0]-a[0])*kms;
    const t=clamp(-(x*dx+y*dy)/Math.max(1e-9,dx*dx+dy*dy),0,1);
    best=Math.min(best,Math.hypot(x+t*dx,y+t*dy));
  }
  return best;
}
function nearbyWays(lat:number,lng:number,snapshot:Snapshot){
  // Bounding-box prefilter avoids scanning the coordinates of distant roads.
  const out:{way:MappedWay;meters:number}[]=[];
  const marginLat=35/kms,marginLng=marginLat/Math.max(0.2,Math.cos(lat*Math.PI/180));
  for(const way of snapshot.ways){
    const [a,b,c,d]=way.bbox;
    if(lat<a-marginLat||lat>c+marginLat||lng<b-marginLng||lng>d+marginLng)continue;
    const meters=pointToWay(lat,lng,way);
    if(meters<=35)out.push({way,meters});
  }
  return out.sort((a,b)=>a.meters-b.meters);
}
function context(name:string,description:string,observed:boolean):PublicEvidenceFactor{
  return {name,nominal:0,reliability:0,score:null,description,evidenceStatus:observed?'context':'unavailable'};
}

/** Explicitly limited infrastructure support proxies. The nominal weights are
 * interpretable heuristics, not fitted risk coefficients. Missing or ambiguous
 * records do not manufacture either a positive or a negative score.
 */
export function getPublicInfrastructureFactors(lat:number,lng:number,time:Date,isBengaluru:boolean,period:'day'|'night'):PublicEvidenceFactor[]{
  const snapshot:Snapshot=isBengaluru?bangalore:nyc;
  const covered=snapshot.bounds.some(([a,b,c,d])=>lat>=a&&lat<=c&&lng>=b&&lng<=d);
  const local=covered?nearbyWays(lat,lng,snapshot):[];
  const lamp=covered?nearest(lat,lng,snapshot.lamps,40):null;
  const lampsWithin50=covered?snapshot.lamps.filter(p=>distance(lat,lng,p)<=50).length:0;
  const lightTag=local.find(x=>x.meters<=15&&['yes','no','24/7'].includes(x.way.lit??''));
  const contradict=lightTag&&local.some(x=>x.meters<=15&&x.way.lit!==lightTag.way.lit&&['yes','no','24/7'].includes(x.way.lit??'')&&(x.way.lit==='no'||lightTag.way.lit==='no'));
  const sun=getTemporalState(lat,lng,time.getTime());
  let lightScore:number|null=null;
  if(!contradict&&lightTag)lightScore=lightTag.way.lit==='no'?(lamp?null:35):75;
  else if(!lightTag&&lamp)lightScore=60;
  const lightDescription=(!covered?'Outside the scoped map snapshot. ':'')+(lightTag?'Nearest explicitly tagged way '+Math.round(lightTag.meters)+' m away: lit='+lightTag.way.lit+'. ':'No explicit lighting tag within 15 m. ')
    +(lamp?lampsWithin50+' mapped lamp(s) within 50 m; nearest '+Math.round(lamp.meters)+' m. ':'No mapped lamp within 40 m; actual presence unknown. ')
    +(contradict||lightTag?.way.lit==='no'&&lamp?'Nearby evidence may conflict; not scored. ':'')+'OpenStreetMap map listing, not actual light operation, illumination or exact road matching.';
  const side=local.find(x=>x.meters<=15&&['both','left','right','yes','separate','no'].includes(x.way.sidewalk??''));
  const foot=local.find(x=>x.meters<=25&&['footway','pedestrian','path'].includes(x.way.highway));
  const walkScore=side?.way.sidewalk==='no'?(foot?null:40):side?75:foot?60:null;
  const stop=nearest(lat,lng,snapshot.transit,600);
  const nearbyStops=snapshot.transit.filter(p=>distance(lat,lng,p)<=300).length;
  const stopScore=stop?Math.round(clamp(95-stop.meters/10,35,90)):null;
  const factors:PublicEvidenceFactor[]=[
    {name:'Mapped lighting support',nominal:sun==='NIGHT'?0.08:sun==='TRANSITION'?0.04:0.02,reliability:0.40,score:lightScore,description:lightDescription},
    {name:'Mapped pedestrian infrastructure',nominal:0.05,reliability:0.40,score:walkScore,
      description:(!covered?'Outside the scoped map snapshot. ':'')+(side?'Nearest sidewalk-tagged way '+Math.round(side.meters)+' m away: sidewalk='+side.way.sidewalk+'. ':'No explicit sidewalk tag within 15 m. ')
      +(foot?'Mapped '+foot.way.highway+' within '+Math.round(foot.meters)+' m. ':'No mapped path within 25 m; actual availability unknown. ')
      +(walkScore===null&&side&&foot?'Conflicting nearby observations; not scored. ':'')+'OpenStreetMap; nearby ways do not verify exact road, sidewalk quality, accessibility or safety.'},
    {name:'Listed public transport access',nominal:0.09,reliability:isBengaluru?0.45:0.65,score:stopScore,
      description:stop?Math.round(stop.meters)+' m straight-line to '+stop.point.name+'; '+nearbyStops+' listed stop group(s) within 300 m. '+(isBengaluru?'Unofficial BMTC app-derived inventory.':'Official MTA station inventory.')+' Not proof of actual service or personal safety.':
      'No listed transport stop within 600 m in the snapshot; actual availability unknown.'},
  ];
  if(isBengaluru){
    const s=stop?.point;
    const scheduled=period==='day'?s?.dayScheduled:s?.nightScheduled;
    factors.push(context('Listed transit schedule',s&&typeof scheduled==='number'?s.name+': '+scheduled.toLocaleString('en-US')+' listed '+period+' scheduled arrivals on the represented service day. Unofficial BMTC timetable; not real-time, confirmed service, or passengers. Context only.':'No matching listed schedule, not zero actual service.',!!s&&typeof scheduled==='number'));
    const grid=nearest(lat,lng,bangalore.accessibility,220);
    factors.push(context('Modeled amenity accessibility',grid?'Research grid near '+grid.point.ward+': '+(grid.point.metro10??'unavailable')+' metro station(s) and '+(grid.point.hospital10??'unavailable')+' hospital(s) within a modeled 10-minute walk. Ghuriki & Chanti (2026), July 2025 OSM network. Not a physical pavement audit or real-time access. Context only.':'No nearby published research cell; accessibility unknown.',!!grid));
    factors.push(context('Pedestrian activity','No measured local footfall; transport schedules are not crowd counts.',false));
    factors.push(context('Lighting maintenance','No verified streetlight operation or maintenance observations.',false));
  }else{
    const c=nyc.historicalContext.find(x=>x.latCell===Math.floor(lat*100)&&x.lngCell===Math.floor(lng*100));
    const reports=c?.lightingReports2024,entries=c?.subwayEntries2024,ped=c?.pedestrianSampleMean2024,sites=c?.pedestrianSampleSites;
    const newer=period==='day'?c?.dayComplaints2025:c?.nightComplaints2025;
    factors.push(context('Lighting maintenance',reports!==undefined?reports.toLocaleString('en-US')+' recorded 2024 NYC 311 streetlight-condition requests in this coarse cell. Requests measure reported issues, not working lamps or current outages. Context only.':'No matched published maintenance aggregate; not zero outages.',reports!==undefined));
    factors.push(context('Historical transit activity',entries!==undefined?entries.toLocaleString('en-US')+' 2024 recorded MTA subway station entries in this coarse cell. Historical station activity, not current street crowds. Context only.':'No matched measured station-entry aggregate; not zero foot traffic.',entries!==undefined));
    factors.push(context('Sampled pedestrian activity',ped!==undefined?'NYC DOT 2024 mean observed sample count '+ped.toLocaleString('en-US')+' across '+sites+' sampled site(s) in this coarse cell. Selected survey periods, not live crowds or a risk rate. Context only.':'No matched 2024 pedestrian sampling site; actual footfall unknown.',ped!==undefined));
    factors.push(context('2025 reported complaint context',newer!==undefined?newer.toLocaleString('en-US')+' published female-victim complaints in this coarse cell, '+period+' occurrence-time bin, reporting year 2025. Not exposure-normalized; privacy-sensitive geocodes omitted. Context only.':'No publishable 2025 complaint count for this time bin; not zero crime.',newer!==undefined));
  }
  factors.push(context('Daylight and time weighting','Calculated solar state: '+sun.toLowerCase()+'. Lighting support receives more relative weight after dark when mapped evidence is available. No arbitrary penalty for missing observations or darkness by itself.',sun!=='UNKNOWN'));
  return factors.map(f=>({...f,evidenceStatus:f.evidenceStatus??(f.score===null?'unavailable':'scored')}));
}
