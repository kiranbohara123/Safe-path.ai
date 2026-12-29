import React from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { RouteOption } from '../../types';

type LatLng = [number, number];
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
};

const toLngLat = ([lat, lng]: LatLng): [number, number] => [lng, lat];
const colors = {safest: '#42dfaa', balanced: '#67aaff', fastest: '#ffcd67'};

export function MapboxRideMap({routes, selectedRouteId, onSelectRoute, userLocation, driverLocation, driverSimulated, sampleData, onFallback, token, satelliteEnabled = false}: Props) {
  const host = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<mapboxgl.Map | null>(null);
  const markers = React.useRef<mapboxgl.Marker[]>([]);
  const [ready, setReady] = React.useState(false);
  const [satellite, setSatellite] = React.useState(satelliteEnabled);
  const [failed, setFailed] = React.useState(false);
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
      center: toLngLat(userLocation), zoom: 13, pitch: satelliteEnabled ? 35 : 0, bearing: 0,
      config: {basemap: {show3dObjects: satelliteEnabled}},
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
      instance.fitBounds(bounds, {padding: {top: 115, bottom: 120, left: 60, right: 60}, maxZoom: 16, duration: 0});
    }
  }, [ready, data, routes, selectedRouteId, sampleData]);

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
      <button type="button" className="sp-mapbox-style" onClick={onFallback}>Use basic map</button>
    </div>
    {failed && <div className="sp-mapbox-error" role="status">Map could not fully load. <button type="button" onClick={onFallback}>Use basic map</button></div>}
  </div>;
}
