import bengaluruFacilities from './data/bengaluru-osm-facilities.json';
import manhattanFacilities from './data/manhattan-public-facilities.json';
import bengaluruCrimes from './data/bengaluru-reported-crimes.json';
import manhattanCrimes from './data/manhattan-aggregated-complaints.json';
import type { ISafetyAnalysisResult, ISafetyFactor } from './safety.interfaces';
import { getPublicInfrastructureFactors, type PublicEvidenceFactor } from './public-infrastructure-evidence';

type PublicPlace = { kind: string; name: string; lat: number; lng: number };
type Annual = { year: number; count: number };
type RawFactor = PublicEvidenceFactor;
const clamp = (x: number, lo=0, hi=100) => Math.max(lo,Math.min(hi,x));
const distanceMeters = (lat: number,lng: number,point:PublicPlace) => {
  const rad=Math.PI/180;
  const a=Math.sin((point.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(point.lat*rad)*Math.sin((point.lng-lng)*rad/2)**2;
  return 6371000*2*Math.asin(Math.min(1,Math.sqrt(a)));
};
function nearest(lat:number,lng:number,places:PublicPlace[],kind:string) {
  let best: { place:PublicPlace; meters:number } | null=null;
  for(const place of places) if(place.kind===kind) {
    const meters=distanceMeters(lat,lng,place);
    if(!best || meters<best.meters)best={place,meters};
  }
  return best && best.meters<=3000 ? best : null;
}
function inBounds(lat:number,lng:number,bounds:number[]) {
  return lat>=bounds[0] && lng>=bounds[1] && lat<=bounds[2] && lng<=bounds[3];
}
function trend(annual:Annual[]) {
  const ordered=[...annual].sort((a,b)=>a.year-b.year);
  const latest=ordered[ordered.length-1];
  const past=ordered.slice(-4,-1);
  const base=past.reduce((sum,x,i)=>sum+x.count*(i+1),0)/6;
  return { latest, base, score:Math.round(clamp(50+100*(base-latest.count)/Math.max(1,base),15,85)) };
}

/** Partial, interpretable evidence index, not a trained crime-probability model.
 * Only the two preset corridors are covered. Missing evidence contributes zero
 * weight, never a fabricated safety signal. Confidence is a heuristic source
 * completeness indicator, not model accuracy or likelihood of personal safety.
 */
export function analyzePublicCorridorEvidence(lat:number,lng:number,time:Date):ISafetyAnalysisResult|null {
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Number.isNaN(time.getTime()))return null;
  const bangalore=inBounds(lat,lng,[12.965,77.580,12.989,77.621]);
  const manhattan=inBounds(lat,lng,[40.704,-74.020,40.744,-73.975]);
  if(!bangalore&&!manhattan)return null;
  const region=bangalore?'Bengaluru':'Manhattan';
  const places=bangalore?bengaluruFacilities.places:manhattanFacilities.places;
  const source=bangalore?'OpenStreetMap contributors (ODbL; map snapshot June 2026)':'NYC Department of City Planning Facilities Database (June 2026)';
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:bangalore?'Asia/Kolkata':'America/New_York',hour:'2-digit',hourCycle:'h23'}).format(time));
  const period=hour<6||hour>=18?'night':'day';
  const claimedHour=String(hour).padStart(2,'0')+':00 local hour';
  const raw:RawFactor[]=[];
  for(const [kind,nominal] of [['police',0.26],['hospital',0.20]] as const) {
    const n=nearest(lat,lng,places,kind);
    raw.push({name:kind==='police'?'Listed police proximity':'Listed hospital proximity',
      nominal,reliability:bangalore?0.60:0.85,score:n?Math.round(clamp(100-n.meters/30,0,95)):null,
      description:n?Math.round(n.meters)+' m straight-line to '+n.place.name+'; '+source+'. Map listing only; operating hours and accessibility not verified.':
      'No listed '+kind+' within 3 km in the available snapshot; real availability unknown. '+source+'.'});
  }
  const hist=trend(bangalore?bengaluruCrimes.annual:manhattanCrimes.annual);
  raw.push({name:'Regional reported-crime trend',nominal:0.14,reliability:0.30,score:hist.score,
    description:region+' '+hist.latest.year+': '+hist.latest.count.toLocaleString('en-US')+' published reports ('+(bangalore?'registered crimes against women; NCRB/Karnataka police':'complaints with recorded female victim sex; NYPD')+'). Compared with weighted prior three-year count, not population-adjusted or road-specific.'});
  const cell=manhattan?manhattanCrimes.cells.find(x=>x.latCell===Math.floor(lat*100)&&x.lngCell===Math.floor(lng*100)):undefined;
  if(cell) {
    const count=cell[period];const peers=manhattanCrimes.cells.map(x=>x[period]);
    const percentile=(peers.filter(x=>x<count).length+0.5*peers.filter(x=>x===count).length)/peers.length;
    raw.push({name:'Local reported complaint intensity',nominal:0.18,reliability:0.45,score:Math.round(clamp(100*(1-percentile),15,85)),
      description:'NYPD 2021–2024 female-victim complaint count in coarse ~1 km cell during '+period+': '+count.toLocaleString('en-US')+'. Relative to other published cells in the same time bin; counts are not exposure-normalized and some offenses have no coordinates.'});
  } else raw.push({name:'Local reported complaint intensity',nominal:0.18,reliability:0,score:null,
    description:bangalore?'Location-specific complaint records unavailable; city counts are regional context only.':'No publishable complaint aggregate in this cell; not zero crime.'});
  raw.push(...getPublicInfrastructureFactors(lat,lng,time,bangalore,period));
  raw.push({name:'Live safety observations',nominal:0,reliability:0,score:null,evidenceStatus:'unavailable',description:'No representative current incident or live crowd measurements; not scored.'});
  raw.push({name:'Time of day',nominal:0,reliability:0,score:null,evidenceStatus:'context',
    description:claimedHour+' ('+period+'). '+(cell?'The historical complaint factor uses this published clock-time bin.':'No validated local time-bin crime measurements for Bengaluru.')});
  // Require at least one genuinely nearby mapped facility before issuing any route index.
  if(raw[0].score===null&&raw[1].score===null) return null;
  const observed=raw.filter(x=>x.score!==null).reduce((n,x)=>n+x.nominal,0);
  const factors:ISafetyFactor[]=raw.map(x=>{const weight=x.score!==null?x.nominal/observed:0;return {name:x.name,score:x.score,weight,contribution:x.score!==null?x.score*weight:0,description:x.description,evidenceStatus:x.evidenceStatus??(x.score===null?'unavailable':'scored')};});
  const confidence=Math.round(clamp(raw.reduce((n,x)=>n+(x.score!==null?x.nominal*x.reliability:0),0)*100,0,55));
  return {safetyScore:Math.round(factors.reduce((n,x)=>n+x.contribution,0)),riskLevel:'unknown',confidenceScore:confidence,dataStatus:'LIMITED_DATA',
    explainableAnalysis:['Partial public-evidence index for '+region+'; not a calibrated probability of safety.',...factors.map(x=>x.description)],factors,timestamp:new Date()};
}
