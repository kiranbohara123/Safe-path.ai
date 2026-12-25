import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

type Application = { id:string; name:string; type:string; address:string; latitude:number; longitude:number;
  representativeRole:string; contactEmail:string; status:string; reviewNote?:string; alertsEnabled:false };
const empty = { name:'',type:'hospital',address:'',latitude:'',longitude:'',representativeRole:'',contactEmail:'',authorizedRepresentative:false,consent:false };
const inputClass = 'w-full mt-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white';
const button = 'rounded-xl bg-emerald-500 px-4 py-2 font-bold text-slate-950 disabled:opacity-50';
const box = 'rounded-2xl border border-slate-700 bg-slate-900 p-5 space-y-4';

export function SafeHavenEnrollmentPage() {
  const { user } = useAuth();
  const session = useRef(user?.token);
  session.current = user?.token;
  const [form, setForm] = useState(empty);
  const [mine,setMine] = useState<Application[]>([]);
  const [reviewRows,setReviewRows] = useState<Application[]>([]);
  const [canReview,setCanReview] = useState(false);
  const [page,setPage] = useState(1);
  const [hasMore,setHasMore] = useState(false);
  const [notes,setNotes] = useState<Record<string,string>>({});
  const [verified,setVerified] = useState<Record<string,boolean>>({});
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const api = useCallback(async (suffix:string, method='GET', body?:unknown) => {
    const res = await fetch('/api/v1/safe-haven-enrollments'+suffix, {
      method, headers: {Authorization:'Bearer '+user?.token,'Content-Type':'application/json'},
      ...(body === undefined ? {} : { body:JSON.stringify(body) }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(res.status === 401 ? 'Session expired. Please sign in again.' : data.message || 'Request failed.');
    return data.data;
  },[user?.token]);
  const load = useCallback(async () => {
    const data = await api('/mine');
    if(session.current !== user?.token) return;
    setMine(data.applications);setCanReview(data.canReview);
    if(data.canReview){const rows=await api('/review?page='+page);if(session.current !== user?.token)return;setReviewRows(rows.applications);setHasMore(rows.hasMore);}
    else {setReviewRows([]);setHasMore(false);}
  },[api,page,user?.token]);
  useEffect(()=>{setNotes({});setVerified({});setForm(empty);},[user?.token]);
  useEffect(()=>{setMine([]);setReviewRows([]);setCanReview(false);setError('');setNotice('');if(user){load().catch(e=>{if(session.current===user.token)setError(e.message);});}},[load,user]);
  const action = async (fn:()=>Promise<void>) => {
    setBusy(true);setError('');setNotice('');
    try { await fn(); await load(); } catch(e) { setError(e instanceof Error ? e.message : 'Request failed'); }
    finally { setBusy(false); }
  };
  const submit = (e:FormEvent) => {
    e.preventDefault();
    void action(async()=>{await api('/','POST',{...form,latitude:Number(form.latitude),longitude:Number(form.longitude)});setForm(empty);setNotice('Application submitted. It is private and pending review. Alerts are not enabled.');});
  };
  const decide = (a:Application, decision:string) => void action(async()=>{
    await api('/'+a.id+'/review','PATCH',{decision,note:notes[a.id]||'',independentlyVerified:!!verified[a.id]});
    setNotice('Review saved. No alert delivery has been activated.');
  });
  const stateBadge=(a:Application)=><span className="rounded-lg bg-slate-800 px-2 py-1 text-sm capitalize">{a.status} · Alerts disabled</span>;
  return <section className="mx-auto max-w-5xl space-y-5 px-4 py-8 text-slate-100">
    <div><Link to="/safe-places" className="text-emerald-300 text-sm">← Safe places</Link>
    <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><ShieldCheck/> Safe-haven enrollment</h1>
    <p className="mt-2 text-slate-300">For authorized facility representatives. Submit your facility for independent review. Enrollment is not emergency dispatch: no messages, location, or recordings are sent to facilities, and approval does not indicate operational availability.</p></div>
    {!user ? <section className={box}><p>Sign in with your own account to submit or track an application.</p><Link className={button} to="/login">Sign in</Link></section> : <>
      {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-950/40 p-3">{error} <Link to="/login" className="underline">Sign in</Link></p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-400/40 p-3">{notice}</p>}
      <form onSubmit={submit} className={box}>
        <h2 className="text-lg font-bold">Apply to enroll a facility</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Facility name<input className={inputClass} required minLength={2} maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
          <label>Facility type<select className={inputClass} value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>
            <option value="hospital">Hospital</option><option value="police">Police station</option><option value="pharmacy">Pharmacy</option><option value="safe_shelter">Safe shelter</option><option value="transit_booth">Transit booth</option>
          </select></label>
          <label className="sm:col-span-2">Public facility address<input className={inputClass} required minLength={2} maxLength={250} value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
          <label>Latitude<input className={inputClass} type="number" required min={-90} max={90} step="any" value={form.latitude} onChange={e=>setForm({...form,latitude:e.target.value})}/></label>
          <label>Longitude<input className={inputClass} type="number" required min={-180} max={180} step="any" value={form.longitude} onChange={e=>setForm({...form,longitude:e.target.value})}/></label>
          <label>Official role<input className={inputClass} required minLength={2} maxLength={100} value={form.representativeRole} onChange={e=>setForm({...form,representativeRole:e.target.value})}/></label>
          <label>Official work email<input className={inputClass} type="email" required maxLength={254} value={form.contactEmail} onChange={e=>setForm({...form,contactEmail:e.target.value})}/></label>
        </div>
        <label className="flex gap-2 items-start"><input type="checkbox" required checked={form.authorizedRepresentative} onChange={e=>setForm({...form,authorizedRepresentative:e.target.checked})}/>I am authorized by this facility to submit its details.</label>
        <label className="flex gap-2 items-start"><input type="checkbox" required checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/>I consent to private storage and administrator review of these details. I understand that alerts are not enabled.</label>
        <button className={button} disabled={busy}>Submit enrollment</button>
      </form>
      <section className={box}><h2 className="text-lg font-bold">My applications</h2>
        {!mine.length && <p>No applications yet.</p>}
        {mine.map(a=><article key={a.id} className="rounded-xl border border-slate-700 p-3 space-y-2 break-words">
          <p className="font-bold">{a.name}</p><p>{a.address}</p>{stateBadge(a)}
          {a.reviewNote && <p>Review note: {a.reviewNote}</p>}
          {['pending','approved'].includes(a.status) && <div><button disabled={busy} className="rounded-lg border border-slate-500 px-3 py-1" onClick={()=>{if(window.confirm('Withdraw this enrollment?'))void action(async()=>{await api('/'+a.id+'/withdraw','PATCH');setNotice('Enrollment withdrawn.');});}}>Withdraw</button></div>}
        </article>)}
      </section>
      {canReview && <section className={box}><h2 className="text-lg font-bold">Administrator review</h2>
        <p>Verify authority and consent independently through an official facility channel before approving. Do not include private personal information in review notes. Approval never enables dispatch.</p>
        {!reviewRows.length && <p>No applications on this page.</p>}
        {reviewRows.map(a=><article key={a.id} className="space-y-2 rounded-xl border border-slate-700 p-3 break-words">
          <p className="font-bold">{a.name} ({a.type})</p><p>{a.address} · {a.latitude}, {a.longitude}</p><p>{a.representativeRole}: {a.contactEmail}</p>{stateBadge(a)}
          {a.reviewNote && <p>{a.reviewNote}</p>}
          {['pending','approved'].includes(a.status) && <>
            <label className="block">Review note<textarea className={inputClass} maxLength={500} value={notes[a.id]||''} onChange={e=>setNotes({...notes,[a.id]:e.target.value})}/></label>
            {a.status==='pending' && <label className="flex gap-2"><input type="checkbox" checked={!!verified[a.id]} onChange={e=>setVerified({...verified,[a.id]:e.target.checked})}/>Facility, representative authority and consent independently verified.</label>}
            <div className="flex flex-wrap gap-2">{a.status==='pending' ? <>
              <button className={button} disabled={busy||!verified[a.id]||(notes[a.id]?.trim().length||0)<2} onClick={()=>decide(a,'approved')}>Approve enrollment</button>
              <button className={button} disabled={busy||(notes[a.id]?.trim().length||0)<2} onClick={()=>decide(a,'rejected')}>Reject</button></> :
              <button className={button} disabled={busy||(notes[a.id]?.trim().length||0)<2} onClick={()=>decide(a,'revoked')}>Revoke approval</button>}</div>
          </>}
        </article>)}
        <div className="flex gap-3 items-center"><button disabled={page===1||busy} className={button} onClick={()=>setPage(page-1)}>Previous</button><span>Page {page}</span><button disabled={!hasMore||busy} className={button} onClick={()=>setPage(page+1)}>Next</button></div>
      </section>}
    </>}
  </section>;
}
