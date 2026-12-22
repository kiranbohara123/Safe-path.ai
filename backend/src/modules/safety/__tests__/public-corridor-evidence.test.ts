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
  test('Bengaluru exposes real mapped infrastructure and timetable context without inventing crowds',()=>{
    const r=analyzePublicCorridorEvidence(12.9763,77.5929,new Date('2026-12-22T20:00:00Z'))!;
    const factors=r.factors;
    expect(factors.find(f=>f.name==='Mapped lighting support')?.description).toContain('OpenStreetMap');
    expect(factors.find(f=>f.name==='Mapped pedestrian infrastructure')?.description).toContain('OpenStreetMap');
    expect(factors.find(f=>f.name==='Listed public transport access')?.score).not.toBeNull();
    expect(factors.find(f=>f.name==='Listed transit schedule')).toMatchObject({score:null,weight:0,evidenceStatus:'context'});
    expect(factors.find(f=>f.name==='Modeled amenity accessibility')).toMatchObject({score:null,weight:0,evidenceStatus:'context'});
    expect(factors.find(f=>f.name==='Pedestrian activity')).toMatchObject({score:null,weight:0,evidenceStatus:'unavailable'});
  });
  test('Manhattan observational data is visible but not falsely scored as crime risk',()=>{
    const result=analyzePublicCorridorEvidence(40.7128,-74.0060,new Date('2026-12-23T16:00:00Z'))!;
    for(const name of ['Lighting maintenance','Historical transit activity','Sampled pedestrian activity','2025 reported complaint context']){
      const f=result.factors.find(f=>f.name===name)!;
      expect(f).toBeDefined();expect(f.score).toBeNull();expect(f.weight).toEqual(0);
    }
    expect(result.factors.find(f=>f.name==='Lighting maintenance')?.description).toContain('311');
    expect(result.factors.find(f=>f.name==='Listed public transport access')?.score).not.toBeNull();
    expect(result.factors.find(f=>f.name==='2025 reported complaint context')?.evidenceStatus).toBe('context');
  });
  test('missing mapped infrastructure outside the small extract is not zero',()=>{
    const r=analyzePublicCorridorEvidence(12.966,77.583,new Date('2026-12-23T10:00:00Z'))!;
    for(const name of ['Mapped lighting support','Mapped pedestrian infrastructure']){
      expect(r.factors.find(f=>f.name===name)).toMatchObject({score:null,weight:0,evidenceStatus:'unavailable'});
    }
  });
  test('daylight weighting is dynamic without a fabricated penalty',()=>{
    const day=analyzePublicCorridorEvidence(12.9763,77.5929,new Date('2026-12-23T06:00:00Z'))!;
    const night=analyzePublicCorridorEvidence(12.9763,77.5929,new Date('2026-12-23T18:00:00Z'))!;
    const a=day.factors.find(f=>f.name==='Daylight and time weighting')!;
    const b=night.factors.find(f=>f.name==='Daylight and time weighting')!;
    expect(a.description).toContain('day');expect(b.description).toContain('night');
    expect(a.score).toBeNull();expect(b.score).toBeNull();
  });

});
