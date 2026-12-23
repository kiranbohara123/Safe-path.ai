import { OsrmRoutingProvider } from './osrm.provider';
import { ProviderHealthProvider } from './provider-health.provider';
jest.mock('../../config/env',()=>({env:{OSRM_BASE_URL:'https://router.project-osrm.org',ROUTING_PROVIDER_TIMEOUT_MS:1000,ROUTING_PROVIDER_RETRY_LIMIT:0}}));
jest.mock('./provider-health.provider',()=>({ProviderHealthProvider:{recordFailure:jest.fn(),recordSuccess:jest.fn()}}));
it('uses only exact public preset snapshots when OSRM fails',async()=>{
 const mock=jest.spyOn(global,'fetch').mockRejectedValue(new TypeError('test outage'));
 try {const p=new OsrmRoutingProvider();const r=await p.getRoute([77.5929,12.9763],[77.6068,12.9756]);expect(r.providerName).toBe('osrm-cached-preset');expect(r.routes.length).toBeGreaterThan(0);expect(r.routes[0].warnings[0]).toMatch(/Cached OSRM route/);expect(r.routes[0].geometry.coordinates.length).toBeGreaterThan(1);await expect(p.getRoute([77.59,12.9763],[77.6068,12.9756])).rejects.toThrow('test outage');expect(ProviderHealthProvider.recordFailure).toHaveBeenCalled();}finally{mock.mockRestore();}
});
