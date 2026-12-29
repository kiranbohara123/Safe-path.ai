import React, { useState, useEffect, useRef } from 'react';
import { Shield, Car, Navigation, CheckCircle, AlertTriangle } from 'lucide-react';
import { globalSocket } from '../context/SafetyContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { RideJourneyDetails, RideJourneyMap, pointDistance } from '../components/map/RideJourneyDetails';

export default function DriverDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [isOnline, setIsOnline] = useState(() => sessionStorage.getItem('driver-online') === user?.id);
  const [pickupCode, setPickupCode] = useState('');
  const [tracking, setTracking] = useState(false);
  const [connected, setConnected] = useState(globalSocket.connected);
  const [lastFix, setLastFix] = useState('');
  const [queue, setQueue] = useState<any[]>([]);
  useEffect(() => {
    if (user?.id && isOnline) sessionStorage.setItem('driver-online', user.id);
    else sessionStorage.removeItem('driver-online');
  }, [isOnline, user?.id]);
  const incomingRequest = queue[0];
  const [completed, setCompleted] = useState<any>(null);
  const [activeRide, setActiveRide] = useState<any>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [safetyAlert, setSafetyAlert] = useState<any>(null);
  const activeRef = useRef<any>(null);
  const toastRef = useRef(showToast);
  toastRef.current = showToast;
  const simulationInterval = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setRide = (ride: any) => { activeRef.current = ride; setActiveRide(ride); };

  useEffect(() => {
    if (!isOnline || !user?.token) return;
    const offline = () => {setConnected(false); setTracking(false); setQueue([]);};
    const online = () => {
      setConnected(true);
      globalSocket.timeout(10000).emit('ride:driver_online', (error: Error | null, result: any) => {
        if (error || !result?.ok) {
          setIsOnline(false);
          toastRef.current('Could not go online', result?.error || 'Verify your driver account and connection.', 'error');
        } else {
          if (result.ride) {setRide(result.ride); setQueue([]);}
          else {
            setRide(null);
            setQueue(result.pending ?? []);
          }
          if (!user?.isExamRideAccount) globalSocket.emit('safety:join_driver_room');
        }
      });
    };
    const request = (data: any) => {
      if (!activeRef.current) { setQueue(q => [...q.filter(x => x._id !== data.ride._id), data.ride]); toastRef.current('New ride request', 'Review and accept the request.', 'info'); }
    };
    const unavailable = (data: any) => setQueue(q => q.filter(x => x._id !== data.rideId));
    const status = (data: any) => {
      if (data.ride?._id !== activeRef.current?._id) return;
      if (['completed', 'cancelled'].includes(data.ride.status)) {
        if (data.ride.status === 'completed') setCompleted(data.ride);
        setRide(null); setIsSimulating(false); setTracking(false); setLastFix(''); setPickupCode(''); setSafetyAlert(null);
        if (simulationInterval.current) clearTimeout(simulationInterval.current);
        toastRef.current(data.ride.status === 'completed' ? 'Ride completed' : 'Ride cancelled');
        online();
      } else setRide(data.ride);
    };
    const alert = (data: any) => { setSafetyAlert(data); toastRef.current('Safety alert', 'Review rider safety status.', 'warning'); };
    const sos = (data: any) => setSafetyAlert((prev: any) => ({ ...prev, ...data, sosActive: true }));
    const resolved = () => setSafetyAlert(null);
    const failed = () => { setConnected(false); toastRef.current('Connection unavailable', 'Driver service could not connect.', 'error'); };
    globalSocket.on('disconnect', offline);
    globalSocket.on('connect', online);
    globalSocket.on('connect_error', failed);
    globalSocket.on('ride:new_request', request);
    globalSocket.on('ride:unavailable', unavailable);
    globalSocket.on('ride:status', status);
    globalSocket.on('safety:driver_alert', alert);
    globalSocket.on('safety:sos_active', sos);
    globalSocket.on('safety:back_on_route', resolved);
    if (globalSocket.connected) online();
    else { globalSocket.auth = { token: user.token }; globalSocket.connect(); }
    return () => {
      globalSocket.emit('ride:driver_offline');
      globalSocket.off('disconnect', offline);
      globalSocket.off('connect', online); globalSocket.off('connect_error', failed);
      globalSocket.off('ride:new_request', request); globalSocket.off('ride:unavailable', unavailable);
      globalSocket.off('ride:status', status); globalSocket.off('safety:driver_alert', alert);
      globalSocket.off('safety:sos_active', sos); globalSocket.off('safety:back_on_route', resolved);
    };
  }, [isOnline, user?.token]);

  useEffect(() => () => { if (simulationInterval.current) clearTimeout(simulationInterval.current); }, []);

  const acceptRide = () => {
    if (!incomingRequest) return;
    globalSocket.timeout(10000).emit('ride:accept', { rideId: incomingRequest._id }, (error: Error | null, result: any) => {
      if (error || !result?.ok) { showToast('Ride not accepted', result?.error || 'Try again.', 'error'); return; }
      setRide(result.ride); setQueue([]); setCompleted(null); setPickupCode('');
      showToast('Ride accepted', 'Proceed to the pickup location.', 'success');
    });
  };

  const acknowledgeSafetyAlert = () => {
    if (safetyAlert) {
      globalSocket.emit('safety:driver_acknowledge', { sessionId: safetyAlert.sessionId });
      showToast('Alert acknowledged', 'Acknowledgement sent.', 'success');
    }
  };

  const sendLocation = (lat: number, lng: number, simulated = false, callback?: (ok: boolean) => void) => {
    if (!activeRef.current) { callback?.(false); return; }
    globalSocket.timeout(10000).emit('ride:telemetry', { rideId: activeRef.current._id, lat, lng, simulated }, (error: Error | null, result: any) => {
      if (error || !result?.ok) { showToast('Location not confirmed', result?.error || 'Connection unavailable.', 'error'); callback?.(false); return; }
      if (activeRef.current?._id === result.ride?._id) {
        setRide(result.ride);
        setLastFix((simulated ? 'Simulated' : 'GPS') + ' · ' + new Date().toLocaleTimeString());
      }
      callback?.(true);
    });
  };
  const sendRef = useRef(sendLocation);
  sendRef.current = sendLocation;
  useEffect(() => {
    if (!tracking || !activeRide?._id || !connected || !navigator.geolocation) return;
    let busy = false;
    let stopped = false;
    const watch = navigator.geolocation.watchPosition(position => {
      if (busy || stopped) return;
      busy = true;
      sendRef.current(position.coords.latitude, position.coords.longitude, false, () => { busy = false; });
    }, () => {
      if (stopped) return;
      setTracking(false);
      toastRef.current('GPS unavailable', 'Allow location access to resume sharing.', 'warning');
    }, { enableHighAccuracy: true, maximumAge: 2500, timeout: 15000 });
    return () => { stopped = true; navigator.geolocation.clearWatch(watch); };
  }, [tracking, activeRide?._id, connected]);
  const sendCurrentLocation = () => {
    if (!navigator.geolocation) { showToast('Location unavailable', 'Browser does not support geolocation.', 'warning'); return; }
    navigator.geolocation.getCurrentPosition(
      pos => sendLocation(pos.coords.latitude, pos.coords.longitude),
      () => showToast('Location unavailable', 'Allow location permission or use the labelled demo in development.', 'warning'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const simulateDrive = () => {
    if (!activeRide || (!import.meta.env.DEV && !(user?.isExamRideAccount && activeRide.simulated)) || isSimulating) return;
    const [pickupLng, pickupLat] = activeRide.pickupLocation.coordinates;
    const approaching = activeRide.status === 'accepted';
    const path: [number, number][] = activeRide.aiSafeRouteGeometry.coordinates;
    const coordinates: [number, number][] = approaching
      ? Array.from({length: 10}, (_, i) => [pickupLng - 0.003 * (1 - i / 9), pickupLat + 0.003 * (1 - i / 9)])
      : Array.from({ length: 30 }, (_, i) => {
          const k = (path.length - 1) * i / 29;
          const a = path[Math.floor(k)], b = path[Math.ceil(k)];
          return [a[0] + (b[0]-a[0])*(k%1), a[1] + (b[1]-a[1])*(k%1)];
        });
    if (!coordinates?.length) return;
    setIsSimulating(true);
    let index = 0;
    const advance = () => {
      if (!activeRef.current || index >= coordinates.length) { setIsSimulating(false); return; }
      const [lng, lat] = coordinates[index++];
      sendLocation(lat, lng, true, ok => {
        if (!ok || !activeRef.current || (approaching && activeRef.current.status === 'arrived') || index >= coordinates.length) { setIsSimulating(false); return; }
        simulationInterval.current = setTimeout(advance, 460);
      });
    };
    advance();
  };
  const canSimulate = import.meta.env.DEV || !!(user?.isExamRideAccount && activeRide?.simulated);
  const reachedDestination = !activeRide?.simulated || (pointDistance(activeRide?.driverLiveLocation, activeRide?.destinationLocation) ?? Infinity) <= 100 || import.meta.env.DEV;
  const changeRideStatus = (action: 'start' | 'complete' | 'cancel') => {
    if (!activeRef.current || (action==='complete' && !reachedDestination)) return;
    globalSocket.timeout(10000).emit('ride:' + action, { rideId: activeRef.current._id, ...(action === 'start' ? {pickupCode} : {}) }, (error: Error | null, result: any) => {
      if (error || !result?.ok) { showToast('Ride update failed', result?.error || 'Try again.', 'error'); return; }
      if (['completed', 'cancelled'].includes(result.ride.status)) setRide(null);
      else setRide(result.ride);
    });
  };

  if (!user?.isDriver) {
    return (
      <div className="p-4 space-y-6 max-w-lg mx-auto mb-20 animate-fade-in">
        <PageHeader title="Driver Dashboard" icon={Car} />
        <div className="bg-slate-900 border border-white/10 p-6 rounded-2xl text-center space-y-4">
          <AlertTriangle className="h-12 w-12 text-warning mx-auto" />
          <h2 className="text-xl font-bold">Driver Access Denied</h2>
          <Link to="/login" className="block text-emerald-300">Sign in as a driver</Link>
          <p className="text-slate-300">You must be registered and verified as a SafePath Driver to access this dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="sp-driver p-4 space-y-6 max-w-4xl mx-auto mb-20 animate-fade-in">
      <PageHeader title="Driver Dashboard" icon={Car} />
      {user.isExamRideAccount && <p className="rounded-xl p-3 bg-amber-500/10 text-amber-200 text-sm">Paired demonstration account — only the assigned passenger, no real dispatch or GPS.</p>}
      <div className="flex items-center justify-between text-sm text-slate-300"><span>{user.name} · {isOnline ? connected ? 'Connected' : 'Reconnecting…' : 'Offline'}</span><a className="text-emerald-300" href="/ride-demo">Presentation ↗</a></div>
      {completed && <div role="status" className="rounded-2xl p-4 bg-emerald-400/10 text-emerald-200">Trip completed · ₹{completed.estimate} estimated · No payment taken</div>}
      {/* Online Toggle */}
      <div className="bg-slate-900 border border-white/10 p-6 rounded-2xl flex items-center justify-between shadow-soft">
        <div>
          <h2 className="text-lg font-bold text-slate-50">Driver Status</h2>
          <p className="text-sm text-slate-300">
            {isOnline ? user.isExamRideAccount ? 'Online for your paired exam passenger only.' : 'You are online and visible to riders.' : 'Go online to receive ride requests.'}
          </p>
        </div>
        <button
          role="switch" aria-checked={isOnline} aria-label="Driver online"
          onClick={() => {setIsOnline(!isOnline); setQueue([]);}}
          disabled={Boolean(activeRide)}
          className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors ${
            isOnline ? 'bg-emerald-500' : 'bg-slate-600'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
              isOnline ? 'translate-x-8' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Incoming Request */}
      {isOnline && incomingRequest && !activeRide && (
        <div className="bg-glass-card border border-primary/50 p-6 rounded-2xl shadow-[0_0_15px_rgba(var(--color-primary-rgb),0.3)] animate-pulse-soft">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="text-xl font-bold text-slate-50">New Ride Request</h3>
              <p className="text-slate-300">{incomingRequest.vehicleClass} · ₹{incomingRequest.estimate} est. · {queue.length} waiting</p>
            </div>
            <div className="bg-success/20 text-success px-3 py-1 rounded-full text-xs font-bold border border-success/30 flex items-center gap-1">
              <Shield className="w-3 h-3" />
              New request
            </div>
          </div>
          
          <RideJourneyDetails ride={incomingRequest} driverView />
          <RideJourneyMap ride={incomingRequest} />
          <button onClick={() => setQueue(q=>q.slice(1))} className="mt-3 text-xs text-slate-300 underline">Skip request</button>
          <button
            onClick={acceptRide}
            className="w-full py-4 mt-4 bg-emerald-500 text-slate-950 font-bold rounded-xl shadow-lg hover:scale-[1.02] active:scale-95 transition-all flex justify-center items-center gap-2"
          >
            <CheckCircle className="w-5 h-5" />
            Accept Ride
          </button>
        </div>
      )}

      {/* Active Safety Alert */}
      {safetyAlert && (
        <div className="bg-red-500/10 border border-red-500/50 p-6 rounded-2xl shadow-[0_0_20px_rgba(239,68,68,0.3)] animate-pulse-soft mb-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/20 blur-[50px] pointer-events-none"></div>
          
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="p-3 bg-red-500/20 text-red-400 rounded-xl">
              <AlertTriangle className="w-8 h-8 animate-pulse" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white uppercase tracking-wider">
                {safetyAlert.sosActive ? 'CRITICAL SOS ACTIVATED' : 'Route Deviation Alert'}
              </h3>
              <p className="text-red-300 font-medium">{safetyAlert.userName} is off their safe route!</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-5 relative z-10">
            <div className="bg-black/30 border border-red-500/20 rounded-xl p-3">
              <span className="block text-xs text-red-400 uppercase tracking-wider mb-1">Distance Off Route</span>
              <span className="text-xl font-bold text-white">{Math.round(safetyAlert.deviationDistance || 0)}m</span>
            </div>
            <div className="bg-black/30 border border-red-500/20 rounded-xl p-3">
              <span className="block text-xs text-red-400 uppercase tracking-wider mb-1">Duration</span>
              <span className="text-xl font-bold text-white">{Math.round(safetyAlert.deviationDuration || 0)}s</span>
            </div>
          </div>

          <div className="flex gap-3 relative z-10">
            <button 
              onClick={acknowledgeSafetyAlert}
              className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl shadow-lg transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle className="w-5 h-5" />
              Acknowledge Alert
            </button>
            <button 
              className="flex-1 py-3 bg-white/10 hover:bg-white/20 border border-red-500/30 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <Navigation className="w-5 h-5" />
              View Live Location
            </button>
          </div>
        </div>
      )}

      {/* Active Ride */}
      {activeRide && (
        <div className="bg-slate-900 border border-white/10 p-6 rounded-2xl space-y-4 shadow-soft">
          <h3 className="text-xl font-bold text-slate-50 flex items-center gap-2">
            <Navigation className="text-primary w-5 h-5" />
            {activeRide.status === 'accepted' ? 'Heading to pickup' : activeRide.status === 'arrived' ? 'Arrived at pickup' : 'Ride in progress'}
          </h3>
          <p className="text-slate-300">Ride status and vehicle position are synchronized with the passenger through the server.</p>
          <RideJourneyDetails ride={activeRide} driverView />
          <RideJourneyMap ride={activeRide} />
          <div className="text-sm text-cyan-200">{activeRide.vehicleClass} · ₹{activeRide.estimate} estimate · {lastFix || 'No updates yet'}</div>
          {!user.isExamRideAccount && <><button disabled={isSimulating || !connected || !navigator.geolocation} onClick={()=>setTracking(!tracking)} className="w-full p-3 bg-cyan-400/10 border border-cyan-500/30 text-cyan-200 rounded-xl">{tracking ? 'Stop sharing GPS' : 'Share continuous GPS'}</button>
          <button onClick={sendCurrentLocation} disabled={isSimulating || tracking || !connected} className="w-full py-3 bg-emerald-500 text-slate-950 font-bold rounded-xl">Send current location</button></>}
          {canSimulate && activeRide.status !== 'arrived' && <button onClick={simulateDrive} disabled={isSimulating || tracking || !connected} className="w-full py-3 border border-primary text-slate-50 font-bold rounded-xl">
            {isSimulating ? 'Simulating location…' : activeRide.status === 'accepted' ? 'Simulate pickup approach (demo)' : 'Simulate journey (demo)'}
          </button>}
          {activeRide.status === 'arrived' && <label className="block text-sm text-slate-200">Ask the passenger for their pickup code<input inputMode="numeric" maxLength={4} value={pickupCode} onChange={e=>setPickupCode(e.target.value.replace(/\D/g,''))} placeholder="4-digit code" className="w-full p-3 mt-2 rounded-xl bg-slate-800 tracking-widest"/></label>}
          {activeRide.status === 'arrived' && <button onClick={() => changeRideStatus('start')} disabled={isSimulating || pickupCode.length!==4 || !connected} className="w-full disabled:opacity-40 py-3 bg-emerald-600 text-white font-bold rounded-xl">Start trip</button>}
          {activeRide.status === 'in_progress' && <button onClick={() => changeRideStatus('complete')} disabled={isSimulating || !reachedDestination} className="w-full disabled:opacity-40 py-3 bg-emerald-600 text-white font-bold rounded-xl">Complete trip</button>}
          {activeRide.status !== 'in_progress' && <button onClick={() => changeRideStatus('cancel')} className="w-full py-2 text-red-400 text-sm">Cancel ride</button>}
        </div>
      )}
      
      {!incomingRequest && !activeRide && isOnline && (
        <div className="text-center p-10 text-slate-300 flex flex-col items-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4 opacity-50"></div>
          <p>Listening for incoming requests...</p>
        </div>
      )}
    </div>
  );
}
