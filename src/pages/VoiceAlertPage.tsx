import { useEffect, useRef, useState } from 'react';

export function VoiceAlertPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('Loading private guardian view...');
  const [media, setMedia] = useState('');
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(Date.now());
  const mediaUrl = useRef('');
  const token = useRef(window.location.hash.slice(1));
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const response = await fetch('/api/v1/voice-alerts/view', {headers:{'X-SafePath-Share':token.current}, signal:AbortSignal.timeout(10000)});
        if (!response.ok) throw Error();
        const json = await response.json();
        if (alive) { setData(json.data); setError(''); setTick(Date.now()); }
      } catch { if (alive) { setData(null); if(mediaUrl.current) URL.revokeObjectURL(mediaUrl.current); mediaUrl.current=''; setMedia(''); setError('Cannot refresh. The private link may be invalid, deleted, expired, or offline.'); setTick(Date.now()); } }
    };
    void refresh(); const timer = setInterval(refresh, 5000);
    return () => { alive = false; clearInterval(timer); if(mediaUrl.current) URL.revokeObjectURL(mediaUrl.current); };
  }, []);
  const loadMedia = async () => {
    setBusy(true);
    try {
      const response = await fetch('/api/v1/voice-alerts/view/media', {headers:{'X-SafePath-Share':token.current},signal:AbortSignal.timeout(30000)});
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (mediaUrl.current) URL.revokeObjectURL(mediaUrl.current);
      mediaUrl.current = URL.createObjectURL(blob); setMedia(mediaUrl.current);
    } catch { setError('Recording could not be loaded. Try again.'); }
    finally { setBusy(false); }
  };
  const location = data?.location;
  const age = location?.timestamp ? Math.max(0,Math.floor((tick-new Date(location.timestamp).getTime())/1000)) : null;
  return <main className="max-w-2xl mx-auto p-6 space-y-5 text-slate-900 dark:text-white">
    <h1 className="text-2xl font-bold">Private guardian evidence view</h1>
    <p>Exam SOS alert · no emergency-service or safe-haven dispatch. This private link grants access to one traveller’s recording and GPS.</p>
    {error && <p role="alert">{error}</p>}
    {data && <><p role="status">{data.status==='armed' ? 'Armed - waiting for the SOS keyword; no location or recording shared yet' : data.status==='active' ? 'Session active · updates every 5 seconds' : 'Session ended · showing last received location'}</p>
      {location?.timestamp ? <section className="rounded-xl border p-4 space-y-2"><h2 className="font-bold">{age!==null && age<=30 && data.status==='active' ? 'Recent GPS fix' : 'Last known GPS fix (not live)'}</h2><p>{location.latitude.toFixed(5)}, {location.longitude.toFixed(5)} · accuracy ±{Math.round(location.accuracy)} m</p><p>Received fix {age} seconds ago</p><a className="underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${location.latitude},${location.longitude}`}>Open location on map</a></section> : <p>GPS unavailable. No location has been received.</p>}
      <p>Recording: {data.mediaBytes ? 'Available in backend storage' : 'Not uploaded yet'}</p>
      {data.mediaBytes>0 && !media && <button disabled={busy} onClick={loadMedia} className="rounded bg-indigo-600 p-3 text-white">{busy ? 'Loading recording...' : 'Load recording'}</button>}
      {media && <video aria-label="Guardian SOS recording" controls playsInline src={media} className="w-full rounded-xl" />}
      <p className="text-xs">Expires {new Date(data.expiresAt).toLocaleString()}. Keep this link private.</p></>}
  </main>;
}
