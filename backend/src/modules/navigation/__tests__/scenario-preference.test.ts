import {selectScenarioCandidate} from '../scenario-preference';
describe('scenario preference ranks only provider-returned routes',()=>{
  const candidates=[{id:'a',duration:100,distance:1000,score:40},{id:'b',duration:120,distance:1250,score:80},{id:'c',duration:90,distance:900,score:null}];
  test('provider default and fastest available',()=>{
    expect(selectScenarioCandidate(candidates).id).toBe('a');
    expect(selectScenarioCandidate(candidates,'standard').id).toBe('c');
  });
  test('highest observed evidence and balanced ranking',()=>{
    expect(selectScenarioCandidate(candidates,'maximum_safety').id).toBe('b');
    expect(selectScenarioCandidate(candidates,'balanced').id).toBe('b');
  });
  test('unknown scores never become fabricated values',()=>{
    const unknown=candidates.map(c=>({...c,score:null}));
    expect(selectScenarioCandidate(unknown,'maximum_safety').id).toBe('c');
    expect(selectScenarioCandidate(unknown,'balanced').score).toBeNull();
    expect(()=>selectScenarioCandidate([],'balanced')).toThrow('NO_ROUTE');
  });
});
