import { analyzePublicCorridorEvidence } from '../public-corridor-evidence';

describe('public corridor evidence', () => {
  const time=new Date('2026-12-23T10:00:00Z');
  test.each([[12.9763,77.5929],[12.9756,77.6068],[40.7128,-74.0060],[40.7359,-73.9911]])('partial evidence at %s,%s',(lat,lng)=>{
    const result=analyzePublicCorridorEvidence(lat,lng,time)!;
    expect(result).not.toBeNull();
    expect(result.dataStatus).toBe('LIMITED_DATA');
    expect(result.riskLevel).toBe('unknown');
    expect(result.safetyScore).toBeGreaterThanOrEqual(0);
    expect(result.safetyScore).toBeLessThanOrEqual(100);
    expect(result.confidenceScore).toBeLessThanOrEqual(55);
    expect(result.factors.reduce((s,f)=>s+f.weight,0)).toBeCloseTo(1);
    expect(Math.round(result.factors.reduce((s,f)=>s+f.contribution,0))).toBe(result.safetyScore);
    expect(result.factors.filter(f=>f.score===null).every(f=>f.weight===0)).toBe(true);
    expect(result.factors.find(f=>/CCTV/i.test(f.name))).toBeUndefined();
    expect(result.factors.find(f=>f.name==='Regional reported-crime trend')?.score).not.toBeNull();
  });
  test('unknown geography stays unknown',()=>{
    expect(analyzePublicCorridorEvidence(13.5,78,time)).toBeNull();
    expect(analyzePublicCorridorEvidence(NaN,78,time)).toBeNull();
  });
  test('local New York time bins reflect actual published aggregates',()=>{
    const day=analyzePublicCorridorEvidence(40.7128,-74.0060,new Date('2026-12-23T16:00:00Z'))!;
    const night=analyzePublicCorridorEvidence(40.7128,-74.0060,new Date('2026-12-23T03:00:00Z'))!;
    expect(day.factors.find(f=>f.name==='Local reported complaint intensity')?.description).toContain('during day');
    expect(night.factors.find(f=>f.name==='Local reported complaint intensity')?.description).toContain('during night');
  });
});
