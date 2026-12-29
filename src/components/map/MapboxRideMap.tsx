import React from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { RouteOption } from '../../types';
import { globalSocket } from '../../context/SafetyContext';

type LatLng = [number, number];
type PublishedCell = {
  cellId: string;
  bounds: [number, number, number, number];
  safetyScore: number | null;
  confidence: number | null;
  dataStatus: string;
  freshness: string;
  evidenceQuality: string;
};
type Props = {
  routes: RouteOption[];
  selectedRouteId?: string;
  onSelectRoute?: (route: RouteOption) => void;
  userLocation: LatLng;
  driverLocation?: LatLng;
  driverSimulated?: boolean;
  sampleData?: boolean;
  onFallback?: () => void;
  token: string;
  satelliteEnabled?: boolean;
  nightMode?: boolean;
};

const toLngLat = ([lat, lng]: LatLng): [number, number] => [lng, lat];
const colors = {safest: '#42dfaa', balanced: '#67aaff', fastest: '#ffcd67'};

export function MapboxRideMap({routes, selectedRouteId, onSelectRoute, userLocation, driverLocation, driverSimulated, sampleData, onFallback, token, satelliteEnabled = false, nightMode = false}: Props) {
  const host = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<mapboxgl.Map | null>(null);
  const markers = React.useRef<mapboxgl.Marker[]>([]);
  const [ready, setReady] = React.useState(false);
  const [satellite, setSatellite] = React.useState(satelliteEnabled);
  const [threeD, setThreeD] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  const [showCells, setShowCells] = React.useState(false);
  const [cells, setCells] = React.useState<PublishedCell[]>([]);
  const [cellState, setCellState] = React.useState('Turn on cell intelligence to inspect published evidence.');
  const [selectedCellId, setSelectedCellId] = React.useState<string | null>(null);
  const fallbackRef = React.useRef(onFallback);
  fallbackRef.current = onFallback;
  const fallbackTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackTriggered = React.useRef(false);
  const routeRef = React.useRef(routes);
  const selectRef = React.useRef(onSelectRoute);
  routeRef.current = routes;
  selectRef.current = onSelectRoute;

  const data = React.useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: routes.flatMap(route => route.coordinates && route.coordinates.length > 1 ? [{
      type: 'Feature' as const,
      properties: {id: route.id, type: route.type},
      geometry: {type: 'LineString' as const, coordinates: route.coordinates.map(toLngLat)},
    }] : []),
  }), [routes]);
  const cellData = React.useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: cells.map(cell => {
      const [minLat, minLng, maxLat, maxLng] = cell.bounds;
      return {type: 'Feature' as const, properties: {cellId: cell.cellId}, geometry: {
        type: 'Polygon' as const, coordinates: [[
          [minLng, minLat], [maxLng, minLat], [maxLng, maxLat], [minLng, maxLat], [minLng, minLat],
        ]],
      }};
    }),
  }), [cells]);
  const selectedCell = cells.find(cell => cell.cellId === selectedCellId);
  const activeRoute = routes.find(route => route.id === selectedRouteId) || routes[0];
  const providerLabel = activeRoute?.routingProvider?.startsWith('graphhopper') ? 'GraphHopper' :
    activeRoute?.routingProvider?.startsWith('osrm') ? 'OSRM' : 'Server';

  React.useEffect(() => {
    if (!host.current || !token) return;
    mapboxgl.accessToken = token;
    // Keep initial raster concurrency small. Provider limits still apply.
    const previousParallelImages = mapboxgl.maxParallelImageRequests;
    mapboxgl.maxParallelImageRequests = Math.min(previousParallelImages, 4);
    const clearFallback = () => {
      if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
      fallbackTimer.current = null;
    };
    const fallback = () => {
      if (fallbackTriggered.current) return;
      fallbackTriggered.current = true;
      clearFallback();
      setFailed(true);
      fallbackRef.current?.();
    };
    let instance: mapboxgl.Map;
    try {
      if (!mapboxgl.supported()) { mapboxgl.maxParallelImageRequests = previousParallelImages; fallback(); return; }
      instance = new mapboxgl.Map({
      container: host.current, style: satelliteEnabled ? 'mapbox://styles/mapbox/standard-satellite' : 'mapbox://styles/mapbox/standard',
      center: toLngLat(userLocation), zoom: 13, pitch: 40, bearing: 0,
      config: {basemap: {show3dObjects: true, lightPreset: nightMode ? 'night' : 'day'}},
      maxTileCacheSize: 80,
      attributionControl: true,
      });
    } catch {
      mapboxgl.maxParallelImageRequests = previousParallelImages;
      fallback();
      return;
    }
    fallbackTimer.current = setTimeout(fallback, 15000);
    map.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(host.current);
    instance.addControl(new mapboxgl.NavigationControl({showCompass: true}), 'bottom-right');
    const onStyle = () => {
      if (!instance.getSource('sp-cells')) instance.addSource('sp-cells', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      if (!instance.getLayer('sp-cell-fill')) instance.addLayer({id: 'sp-cell-fill', type: 'fill', source: 'sp-cells',
        paint: {'fill-color': '#42dfaa', 'fill-opacity': 0.16}});
      if (!instance.getLayer('sp-cell-outline')) instance.addLayer({id: 'sp-cell-outline', type: 'line', source: 'sp-cells',
        paint: {'line-color': '#0d705e', 'line-width': 1.5, 'line-opacity': 0.8}});
      if (!instance.getSource('sp-routes')) instance.addSource('sp-routes', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      if (!instance.getLayer('sp-route-outline')) instance.addLayer({id: 'sp-route-outline', type: 'line', source: 'sp-routes',
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {'line-color': '#132322', 'line-width': 11, 'line-opacity': 0.7}});
      if (!instance.getLayer('sp-route-line')) instance.addLayer({id: 'sp-route-line', type: 'line', source: 'sp-routes',
        layout: {'line-cap': 'round', 'line-join': 'round'},
        paint: {'line-color': ['match', ['get', 'type'], 'balanced', colors.balanced, 'fastest', colors.fastest, colors.safest],
          'line-width': 7, 'line-opacity': 0.9}});
      setReady(true);
    };
    const onClick = (event: mapboxgl.MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id;
      const route = routeRef.current.find(candidate => candidate.id === id);
      if (route) selectRef.current?.(route);
    };
    instance.on('style.load', onStyle);
    instance.on('click', 'sp-route-line', onClick);
    instance.on('click', 'sp-cell-fill', event => {
      const id = event.features?.[0]?.properties?.cellId;
      if (typeof id === 'string') setSelectedCellId(id);
    });
    instance.on('mouseenter', 'sp-route-line', () => {instance.getCanvas().style.cursor = 'pointer';});
    instance.on('mouseleave', 'sp-route-line', () => {instance.getCanvas().style.cursor = '';});
    instance.on('load', () => { clearFallback(); setFailed(false); });
    instance.on('error', event => {
      if (fallbackTriggered.current) return;
      setFailed(true);
      const status = (event.error as Error & {status?: number})?.status;
      if (status === 401 || status === 403 || status === 429) fallback();
      else if (!instance.loaded() && !fallbackTimer.current) fallbackTimer.current = setTimeout(fallback, 10000);
    });
    instance.on('idle', () => {
      if (instance.loaded()) { clearFallback(); setFailed(false); }
    });
    return () => {clearFallback(); observer.disconnect(); markers.current.forEach(marker => marker.remove()); markers.current = []; instance.remove(); map.current = null; mapboxgl.maxParallelImageRequests = previousParallelImages;};
    // Initialize only once; data and markers are updated in separate effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    (instance.getSource('sp-routes') as mapboxgl.GeoJSONSource | undefined)?.setData(data);
    if (instance.getLayer('sp-route-line')) {
      instance.setPaintProperty('sp-route-line', 'line-width', ['case', ['==', ['get', 'id'], selectedRouteId || ''], 8, 4]);
      instance.setPaintProperty('sp-route-line', 'line-opacity', ['case', ['==', ['get', 'id'], selectedRouteId || ''], 1, 0.58]);
    }
    const active = routes.find(route => route.id === selectedRouteId) || routes[0];
    if (!sampleData && active?.coordinates && active.coordinates.length > 1) {
      const bounds = active.coordinates.reduce((result, point) => result.extend(toLngLat(point)),
        new mapboxgl.LngLatBounds(toLngLat(active.coordinates[0]), toLngLat(active.coordinates[0])));
      if (driverLocation) bounds.extend(toLngLat(driverLocation));
      instance.fitBounds(bounds, {padding: {top: 115, bottom: 120, left: 60, right: 60}, maxZoom: 16,
        pitch: threeD ? 40 : 0, duration: 0, retainPadding: false});
    }
  }, [ready, data, routes, selectedRouteId, sampleData, threeD]);

  React.useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    (instance.getSource('sp-cells') as mapboxgl.GeoJSONSource | undefined)?.setData(cellData);
  }, [ready, cellData]);

  React.useEffect(() => {
    if (!ready || !map.current) return;
    map.current.setPitch(threeD ? 40 : 0);
    map.current.setConfigProperty('basemap', 'show3dObjects', threeD);
  }, [ready, threeD]);

  React.useEffect(() => {
    if (!ready || !map.current) return;
    map.current.setConfigProperty('basemap', 'lightPreset', nightMode ? 'night' : 'day');
  }, [ready, nightMode]);

  React.useEffect(() => {
    const instance = map.current;
    if (!ready || !instance || !showCells) return;
    const token = localStorage.getItem('safepath_token');
    if (!token || token === 'demo-jwt-token') {
      setCellState('Sign in to inspect published cell intelligence.');
      setCells([]);
      return;
    }
    let active = true;
    let request: AbortController | null = null;
    const refresh = async () => {
      request?.abort();
      request = new AbortController();
      const bounds = instance.getBounds();
      if (!bounds || instance.getZoom() < 15) {
        setCells([]);
        setCellState('Zoom in to inspect aggregated safety cells.');
        return;
      }
      const params = new URLSearchParams({minLat: String(bounds.getSouth()), minLng: String(bounds.getWest()),
        maxLat: String(bounds.getNorth()), maxLng: String(bounds.getEast())});
      setCellState('Loading published cell evidence…');
      try {
        const response = await fetch(`/api/v1/heatmap?${params}`, {headers: {Authorization: `Bearer ${token}`}, signal: request.signal});
        const body = await response.json();
        if (!active) return;
        if (!response.ok || body.status !== 'success' || !Array.isArray(body.data?.cells)) throw new Error(body.error?.message || 'Cell intelligence unavailable.');
        const next = (body.data.cells as PublishedCell[]).filter(cell =>
          Array.isArray(cell.bounds) && cell.bounds.length === 4 && cell.bounds.every(Number.isFinite));
        setCells(next);
        setSelectedCellId(current => next.some(cell => cell.cellId === current) ? current : null);
        setCellState(next.length ? `${next.length} published cells · ${body.data.meta?.dataStatus || 'partial evidence'}` :
          'No publishable cell evidence in this view.');
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        setCells([]);
        setCellState(error instanceof Error ? error.message : 'Cell intelligence unavailable.');
      }
    };
    const watch = () => {
      const bounds = instance.getBounds();
      if (!globalSocket.connected || !bounds || instance.getZoom() < 15) {
        if (globalSocket.connected) globalSocket.emit('intelligence:unwatch');
        return;
      }
      globalSocket.emit('intelligence:watch', {minLat: bounds.getSouth(), minLng: bounds.getWest(),
        maxLat: bounds.getNorth(), maxLng: bounds.getEast()});
    };
    const move = () => {watch(); void refresh();};
    let lastVersion = 0;
    const onConnect = () => {lastVersion = 0; watch(); void refresh();};
    const onHint = (event: {version?: unknown; contractVersion?: unknown}) => {
      if (event?.contractVersion !== '5B.2' || !Number.isSafeInteger(event.version) ||
        (event.version as number) <= lastVersion) return;
      lastVersion = event.version as number;
      void refresh();
    };
    void refresh();
    watch();
    instance.on('moveend', move);
    globalSocket.on('connect', onConnect);
    globalSocket.on('intelligence:refresh_hint', onHint);
    // Recover after missed socket events or a disconnected browser session.
    const timer = window.setInterval(refresh, 60_000);
    return () => {active = false; request?.abort(); window.clearInterval(timer); instance.off('moveend', move);
      globalSocket.off('connect', onConnect); globalSocket.off('intelligence:refresh_hint', onHint);
      if (globalSocket.connected) globalSocket.emit('intelligence:unwatch');};
  }, [ready, showCells]);

  React.useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    markers.current.forEach(marker => marker.remove());
    markers.current = [];
    const addMarker = (position: LatLng, label: string, kind: string) => {
      const element = document.createElement('div');
      element.className = `sp-mapbox-marker sp-mapbox-${kind}`;
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', label);
      element.title = label;
      markers.current.push(new mapboxgl.Marker({element}).setLngLat(toLngLat(position)).addTo(instance));
    };
    addMarker(userLocation, 'Pickup location', 'pickup');
    const active = routes.find(route => route.id === selectedRouteId) || routes[0];
    const destination = active?.coordinates?.at(-1);
    if (destination) addMarker(destination, 'Destination', 'destination');
    if (driverLocation) addMarker(driverLocation, driverSimulated ? 'Simulated driver' : 'Driver location', 'driver');
  }, [ready, routes, selectedRouteId, userLocation, driverLocation, driverSimulated]);

  const toggleStyle = () => {
    if (!satelliteEnabled) return;
    const next = !satellite;
    setReady(false);
    setFailed(false);
    map.current?.setStyle(next ? 'mapbox://styles/mapbox/standard-satellite' : 'mapbox://styles/mapbox/standard');
    if (fallbackTimer.current) clearTimeout(fallbackTimer.current);
    fallbackTimer.current = setTimeout(() => {
      if (fallbackTriggered.current) return;
      fallbackTriggered.current = true;
      setFailed(true);
      fallbackRef.current?.();
    }, 15000);
    setSatellite(next);
  };

  return <div className="sp-mapbox-shell">
    <div ref={host} className="sp-mapbox-canvas" aria-label="Interactive ride map" />
    <div className="sp-mapbox-status">
      <span>{routes.length === 0 ? 'ROUTE UNAVAILABLE' : sampleData ? 'SAMPLE ROUTES' : 'SERVER ROUTE'}</span>
      <strong>{activeRoute?.name || 'Choose a route'}</strong>
      {activeRoute && <div className="sp-mapbox-metrics" aria-label="Selected route details">
        <div><span>Distance</span><strong>{activeRoute.distance || 'Unknown'}</strong></div>
        <div><span>Travel time</span><strong>{activeRoute.duration || 'Unknown'}</strong></div>
        <div><span>Safety evidence</span><strong>{sampleData ? 'Sample' : typeof activeRoute.safetyScore === 'number' ? `${activeRoute.safetyScore}/100` : 'Unassessed'}</strong></div>
      </div>}
      <small>{routes.length === 0 ? 'Choose locations and try routing again.' : sampleData ? 'Illustrative journey; no live safety prediction.' : `${providerLabel}${activeRoute?.routingProvider?.includes('fallback') ? ' fallback' : ''} route · Safety scores reflect available evidence, not a guarantee.`}</small>
    </div>
    <div className="sp-mapbox-style-controls">
      {satelliteEnabled ? <button type="button" className="sp-mapbox-style" onClick={toggleStyle}>{satellite ? 'Navigation map' : 'Satellite view'}</button> : <span className="sp-mapbox-trial-note">Navigation map · Satellite not enabled</span>}
      <button type="button" className="sp-mapbox-style" aria-pressed={threeD} onClick={() => setThreeD(value => !value)}>{threeD ? '2D view' : '3D view'}</button>
      <button type="button" className="sp-mapbox-style" onClick={onFallback}>Use basic map</button>
      <button type="button" className="sp-mapbox-style" aria-pressed={showCells} onClick={() => {
        setShowCells(value => !value); setCells([]); setSelectedCellId(null);
      }}>{showCells ? 'Hide safety cells' : 'Safety cells'}</button>
    </div>
    {showCells && <section className="sp-mapbox-cells" aria-label="Published safety cell intelligence">
      <strong>Area evidence</strong>
      <p role="status">{cellState}</p>
      {selectedCell && <div className="sp-mapbox-cell-detail">
        <button type="button" onClick={() => setSelectedCellId(null)} aria-label="Close cell detail">×</button>
        <span>{selectedCell.dataStatus === 'SUFFICIENT' && selectedCell.safetyScore !== null ?
          `Partial evidence index ${selectedCell.safetyScore}/100` : selectedCell.dataStatus}</span>
        <small>Confidence: {selectedCell.confidence === null ? 'Unavailable' : `${Math.round(selectedCell.confidence * 100)}%`} · Evidence: {selectedCell.evidenceQuality.toLowerCase()}</small>
        <small>Updated: {new Date(selectedCell.freshness).toLocaleString()}</small>
        <small>Aggregated reports only. This is not a prediction or safety guarantee.</small>
      </div>}
      {!selectedCell && cells.length > 0 && <div className="sp-mapbox-cell-list">
        {cells.slice(0, 8).map(cell => <button type="button" key={cell.cellId} onClick={() => setSelectedCellId(cell.cellId)}>
          {cell.dataStatus === 'SUFFICIENT' && cell.safetyScore !== null ? `Partial evidence ${cell.safetyScore}/100` : cell.dataStatus}
        </button>)}
      </div>}
    </section>}
    {failed && <div className="sp-mapbox-error" role="status">Map could not fully load. <button type="button" onClick={onFallback}>Use basic map</button></div>}
  </div>;
}
