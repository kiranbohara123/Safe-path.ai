import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';

type EvidenceSession = { id: Promise<string | null>; token: string; stopped: boolean; triggered: boolean; activation: Promise<boolean> | null; watch: number | null; deleted: boolean };

export function useCloudSosEvidence() {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const enabledRef = useRef(false);
  const [message, setMessage] = useState('Backend saving and guardian sharing are off.');
  const [locationMessage, setLocationMessage] = useState('GPS not requested.');
  const [shareLink, setShareLink] = useState('');
  const session = useRef<EvidenceSession | null>(null);
  const alive = useRef(true);
  const request = async (capture: EvidenceSession, path: string, init: RequestInit = {}) => {
    const response = await fetch('/api/v1/voice-alerts' + path, {...init, headers: {Authorization: `Bearer ${capture.token}`, ...init.headers}, signal: AbortSignal.timeout(15000)});
    if (!response.ok) throw Error('Request failed');
    return response;
  };
  const isCurrent = (capture: EvidenceSession) => alive.current && session.current === capture && !capture.deleted;
  const end = (capture = session.current) => {
    if (!capture || capture.stopped || !capture.triggered) return;
    capture.stopped = true;
    if (capture.watch !== null) navigator.geolocation.clearWatch(capture.watch);
    capture.watch = null;
    void Promise.all([capture.id,capture.activation]).then(([id,activated]) => id && activated ? request(capture, `/${id}/end`, {method:'PATCH'}) : null)
      .catch(() => { if (isCurrent(capture)) setMessage('Could not confirm session end. GPS updates stopped on this device.'); });
  };
  const prepare = () => {
    if (!user?.token || !user.isExamRideAccount) return;
    if(session.current&&!session.current.deleted){setMessage('Delete prior evidence before preparing another private link.');return;}
    const capture:EvidenceSession={id:Promise.resolve(null),token:user.token,stopped:false,triggered:false,activation:null,watch:null,deleted:false};
    session.current=capture;setShareLink('');setLocationMessage('Checking GPS permission; no location is shared yet.');setMessage('Preparing private guardian link before travel...');
    if(navigator.geolocation)navigator.geolocation.getCurrentPosition(()=>{if(isCurrent(capture)&&!capture.triggered)setLocationMessage('GPS permission ready. No location shared until keyword detection.');},()=>{if(isCurrent(capture)&&!capture.triggered)setLocationMessage('GPS permission unavailable. Allow location before travelling.');},{enableHighAccuracy:true,maximumAge:0,timeout:10000});
    capture.id=(async()=>{try{
      const response=await request(capture,'',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:true})});const {data}=await response.json();
      if(isCurrent(capture)){setShareLink(`${window.location.origin}/voice-alert#${data.shareToken}`);setMessage('Private link ready. Share it with your trusted guardian BEFORE travelling. No recording or GPS is shared until keyword detection.');}
      return data.id as string;
    }catch{if(isCurrent(capture)){setMessage('Could not prepare guardian link. Recording stays local.');session.current=null;enabledRef.current=false;setEnabled(false);}return null;}})();
  };
  const start=():EvidenceSession|null=>{
    const capture=session.current;
    if(!enabledRef.current||!capture||capture.deleted||capture.triggered)return null;
    capture.triggered=true;
    capture.activation=(async()=>{
      const id=await capture.id;if(!id||capture.deleted)return false;
      try{
        await request(capture,`/${id}/activate`,{method:'PATCH'});
        if(isCurrent(capture))setMessage('SOS session activated. Guardian can see GPS updates and recording will upload when stopped.');
        if(!capture.stopped&&isCurrent(capture)&&navigator.geolocation){
          setLocationMessage('Waiting for a fresh GPS fix...');let lastSent=0;
          capture.watch=navigator.geolocation.watchPosition(position=>{
            if(capture.stopped||!isCurrent(capture)||Date.now()-lastSent<5000)return;lastSent=Date.now();
            void request(capture,`/${id}/location`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy,timestamp:position.timestamp})}).then(()=>{if(isCurrent(capture))setLocationMessage(`GPS shared at ${new Date(position.timestamp).toLocaleTimeString()} (accuracy ${Math.round(position.coords.accuracy)} m)`);}).catch(()=>{if(isCurrent(capture))setLocationMessage('GPS update failed. Guardian may see an older location.');});
          },()=>{if(isCurrent(capture))setLocationMessage('GPS unavailable or denied. No new location is shared.');},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
        }return true;
      }catch{if(isCurrent(capture))setMessage('Backend activation failed; recording stays local.');return false;}
    })();return capture;
  };
  const upload = async (blob: Blob, capture: EvidenceSession | null) => {
    if (!capture || capture.deleted) return;
    const id = await capture.id;
    if (!id || capture.deleted || !await capture.activation) return;
    if(isCurrent(capture)) setMessage('Uploading recording to private backend storage...');
    try {
      const data = new FormData(); const mime=blob.type.includes('mp4')?'video/mp4':'video/webm'; data.append('media',new Blob([blob],{type:mime}),mime==='video/mp4'?'recording.mp4':'recording.webm');
      await request(capture, `/${id}/media`, {method:'PUT', body:data});
      if(isCurrent(capture)) setMessage('Recording saved in backend storage. The private guardian link can view it for up to 24 hours.');
    } catch { if(isCurrent(capture)) setMessage('Backend upload failed (maximum 8 MB). Download the local copy before leaving.'); }
  };
  const remove = async () => {
    const capture = session.current;
    if (!capture) return;
    end(capture); const id = await capture.id;
    if (!id) return;
    capture.deleted=true;
    try { await request(capture, `/${id}`, {method:'DELETE'}); if(session.current===capture) {setShareLink('');setLocationMessage('GPS sharing stopped.');setMessage('Backend recording deleted and guardian link revoked.'); session.current=null;} }
    catch { capture.deleted=false; if(isCurrent(capture)) setMessage('Could not delete backend evidence. Try again; the link still expires after 24 hours.'); }
  };
  const toggle = () => {
    if (!enabledRef.current && (!user?.token || !user.isExamRideAccount)) { setMessage('Sign in using an authorized exam account to enable backend saving.'); return; }
    enabledRef.current = !enabledRef.current; setEnabled(enabledRef.current);
    if(enabledRef.current)prepare();else {end();setMessage('New backend sharing disabled. Delete existing evidence to revoke its link.');}
  };
  useEffect(() => { alive.current=true; return () => { alive.current=false; end(); }; }, []);
  useEffect(() => {
    end(); session.current=null; enabledRef.current=false; setEnabled(false); setShareLink(''); setLocationMessage('GPS not requested.'); setMessage('Backend saving and guardian sharing are off.');
  }, [user?.id]);
  const panel = <section aria-label="Backend SOS evidence" className="space-y-2 mt-3 text-xs">
    <p role="status">{message}</p><p>{locationMessage}</p>
    {shareLink && <><label className="block">Private guardian link<input aria-label="Private guardian link" readOnly value={shareLink} className="block w-full rounded bg-slate-800 text-white p-2" onFocus={e=>e.target.select()} /></label><button type="button" onClick={() => void navigator.clipboard.writeText(shareLink).then(()=>setMessage('Guardian link copied. Anyone with this link can see the recording and location until expiry or deletion.')).catch(()=>setMessage('Copy unavailable. Select and copy the private link above.'))} className="underline">Copy guardian link</button><button type="button" onClick={() => void remove()} className="block underline">Delete backend evidence and revoke link</button></>}
    <p>No automatic messages or safe-haven dispatch. Share the private link only with a trusted guardian; anyone with the link can view the evidence. Recording and location expire after 24 hours.</p>
  </section>;
  return {enabled,toggle,start,end,upload,panel};
}
