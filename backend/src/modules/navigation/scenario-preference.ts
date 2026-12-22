export type ScenarioPreference = 'standard'|'balanced'|'maximum_safety';
export type ScenarioCandidate = {duration:number; distance:number; score:number|null};
/** Rank only actually returned provider routes. Missing evidence is never
 * filled with a fabricated safety score. Time remains an available baseline.
 */
export function selectScenarioCandidate<T extends ScenarioCandidate>(candidates:T[],preference?:ScenarioPreference):T{
  if(!candidates.length)throw new Error('NO_ROUTE');
  if(!preference)return candidates[0];
  const fastest=[...candidates].sort((a,b)=>a.duration-b.duration||a.distance-b.distance)[0];
  if(preference==='standard')return fastest;
  const observed=candidates.filter(r=>typeof r.score==='number'&&Number.isFinite(r.score));
  if(!observed.length)return fastest;
  if(preference==='maximum_safety')return [...observed].sort((a,b)=>b.score!-a.score!||a.duration-b.duration)[0];
  const rank=(r:T)=>0.5*r.score!+0.5*Math.min(1,fastest.duration/Math.max(1,r.duration))*100;
  return [...observed].sort((a,b)=>rank(b)-rank(a)||a.duration-b.duration)[0];
}
