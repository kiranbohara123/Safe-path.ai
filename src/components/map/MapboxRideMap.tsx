import React from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { RouteOption, SafePlace, IncidentReport } from '../../types';
import { globalSocket } from '../../context/SafetyContext';
import { getRouteFacilities } from '../../data/routeFacilities';

type LatLng = [number, number];
type PublishedCell = {
  cellId: string;
  bounds: [number, number, number, number];
  safetyScore: number | null;
  confidence: number | null;
  dataStatus: string;
  freshness: string;
  evidenceQuality: string;
  classification: string | null;
};
type VerifiedPlace = {id: string; name: string; type: string; address: string; coordinates: LatLng};
type FacilityItem = {id: string; name: string; kind: 'verified' | 'police' | 'hospital' | 'sample';
  coordinates: LatLng; detail: string; sourceUrl?: string};
type Props = {
  routes: RouteOption[];
  selectedRouteId?: string;
  onSelectRoute?: (route: RouteOption) => void;
  userLocation: LatLng;
  pickupName?: string;
  destinationName?: string;
  driverLocation?: LatLng;
  driverSimulated?: boolean;
  sampleData?: boolean;
  onFallback?: () => void;
  token: string;
  satelliteEnabled?: boolean;
  nightMode?: boolean;
  samplePlaces?: SafePlace[];
  sampleIncidents?: IncidentReport[];
  showRiskZones?: boolean;
  areaEvidenceRequested?: boolean;
};

const toLngLat = ([lat, lng]: LatLng): [number, number] => [lng, lat];
const colors = {safest: '#42dfaa', balanced: '#67aaff', fastest: '#ffcd67'};
const validPoint = (point: unknown): point is LatLng => Array.isArray(point) && point.length === 2 &&
  point.every(Number.isFinite) && Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180;
const sampleZone = (center: LatLng, radiusMeters: number): [number, number][] => {
  const latRadius = radiusMeters / 111_000;
  const lngRadius = latRadius / Math.max(0.1, Math.cos(center[0] * Math.PI / 180));
  return Array.from({length: 33}, (_, index) => {
    const angle = index * Math.PI * 2 / 32;
    return [center[1] + Math.cos(angle) * lngRadius, center[0] + Math.sin(angle) * latRadius];
  });
};

export function MapboxRideMap({routes, selectedRouteId, onSelectRoute, userLocation, pickupName, destinationName, driverLocation, driverSimulated, sampleData, onFallback, token, satelliteEnabled = false, nightMode = false, samplePlaces = [], sampleIncidents = [], showRiskZones = false, areaEvidenceRequested = false}: Props) {
  const host = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<mapboxgl.Map | null>(null);
  const markers = React.useRef<mapboxgl.Marker[]>([]);
  const facilityMarkers = React.useRef<mapboxgl.Marker[]>([]);
  const [ready, setReady] = React.useState(false);
  const [satellite, setSatellite] = React.useState(satelliteEnabled);
  const [threeD, setThreeD] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  const [showCells, setShowCells] = React.useState(false);
  const [cells, setCells] = React.useState<PublishedCell[]>([]);
  const [cellState, setCellState] = React.useState('Turn on cell intelligence to inspect published evidence.');
  const [selectedCellId, setSelectedCellId] = React.useState<string | null>(null);
  const [verifiedPlaces, setVerifiedPlaces] = React.useState<VerifiedPlace[]>([]);
  const [facilityState, setFacilityState] = React.useState('Checking nearby facilities…');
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
      return {type: 'Feature' as const, properties: {cellId: cell.cellId, classification: cell.classification || 'UNASSESSED'}, geometry: {
        type: 'Polygon' as const, coordinates: [[
          [minLng, minLat], [maxLng, minLat], [maxLng, maxLat], [minLng, maxLat], [minLng, minLat],
        ]],
      }};
    }),
  }), [cells]);
  const sampleRiskData = React.useMemo(() => ({type: 'FeatureCollection' as const,
    features: sampleData && showRiskZones ? sampleIncidents.filter(incident => incident.status === 'active' && validPoint(incident.coordinates)).map(incident => ({
      type: 'Feature' as const, properties: {kind: 'illustrative'}, geometry: {type: 'Polygon' as const,
        coordinates: [sampleZone(incident.coordinates, incident.severity === 'critical' ? 180 : 105)]},
    })) : [],
  }), [sampleData, showRiskZones, sampleIncidents]);
  const selectedCell = cells.find(cell => cell.cellId === selectedCellId);
  const activeRoute = routes.find(route => route.id === selectedRouteId) || routes[0];
  const listedFacilities = React.useMemo(() => sampleData ? [] : getRouteFacilities(activeRoute?.coordinates), [sampleData, activeRoute?.coordinates]);
  const facilityItems = React.useMemo<FacilityItem[]>(() => [
    ...verifiedPlaces.map(place => ({id: `verified-${place.id}`, name: place.name, kind: 'verified' as const,
      coordinates: place.coordinates, detail: `Verified directory listing · ${place.type}. Availability and emergency response are not confirmed. ${place.address}`})),
    ...listedFacilities.map(place => ({id: `public-${place.id}`, name: place.name, kind: place.kind,
      coordinates: place.coordinates, detail: `Public ${place.kind} listing · ${place.distanceMeters} m straight-line from the route. Hours and emergency response are unverified.`,
      sourceUrl: place.sourceUrl})),
    ...(sampleData ? samplePlaces.map(place => ({id: `sample-${place.id}`, name: place.name, kind: 'sample' as const,
      coordinates: place.coordinates, detail: 'Illustrative sample place. This is not a verified facility or emergency contact.'})) : []),
  ], [verifiedPlaces, listedFacilities, sampleData, samplePlaces]);
  const providerLabel = activeRoute?.routingProvider?.startsWith('graphhopper') ? 'GraphHopper' :
    activeRoute?.routingProvider?.startsWith('osrm') ? 'OSRM' : 'Server';

  React.useEffect(() => {
    const accountToken = localStorage.getItem('safepath_token');
    setShowCells(!sampleData && areaEvidenceRequested && !!accountToken && accountToken !== 'demo-jwt-token');
  }, [sampleData, areaEvidenceRequested]);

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
      if (!instance.getSource('sp-sample-risk')) instance.addSource('sp-sample-risk', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      if (!instance.getLayer('sp-sample-risk-fill')) instance.addLayer({id: 'sp-sample-risk-fill', type: 'fill', source: 'sp-sample-risk',
        paint: {'fill-color': '#fb7185', 'fill-opacity': 0.20}});
      if (!instance.getLayer('sp-sample-risk-line')) instance.addLayer({id: 'sp-sample-risk-line', type: 'line', source: 'sp-sample-risk',
        paint: {'line-color': '#fb7185', 'line-width': 2, 'line-dasharray': [2, 2]}});
      if (!instance.getSource('sp-cells')) instance.addSource('sp-cells', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      if (!instance.getLayer('sp-cell-fill')) instance.addLayer({id: 'sp-cell-fill', type: 'fill', source: 'sp-cells',
        paint: {'fill-color': ['match', ['get', 'classification'], 'ELEVATED_RISK', '#fb7185', 'MODERATE_RISK', '#fbbf24', 'LOW_RISK', '#42dfaa', '#94a3b8'], 'fill-opacity': 0.20}});
      if (!instance.getLayer('sp-cell-outline')) instance.addLayer({id: 'sp-cell-outline', type: 'line', source: 'sp-cells',
        paint: {'line-color': ['match', ['get', 'classification'], 'ELEVATED_RISK', '#be123c', 'MODERATE_RISK', '#b45309', 'LOW_RISK', '#0d705e', '#64748b'], 'line-width': 1.5, 'line-opacity': 0.85}});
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
    return () => {clearFallback(); observer.disconnect(); markers.current.forEach(marker => marker.remove()); markers.current = [];
      facilityMarkers.current.forEach(marker => marker.remove()); facilityMarkers.current = [];
      instance.remove(); map.current = null; mapboxgl.maxParallelImageRequests = previousParallelImages;};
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
    const instance = map.current;
    if (!ready || !instance) return;
    (instance.getSource('sp-sample-risk') as mapboxgl.GeoJSONSource | undefined)?.setData(sampleRiskData);
  }, [ready, sampleRiskData]);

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
    let active = true;
    let request: AbortController | null = null;
    const refresh = async () => {
      request?.abort();
      request = new AbortController();
      const center = instance.getCenter();
      const params = new URLSearchParams({lat: String(center.lat), lng: String(center.lng), distance: '3000'});
      try {
        const response = await fetch(`/api/v1/safe-places/nearby?${params}`, {signal: request.signal});
        if (!response.ok) throw new Error('Verified directory unavailable.');
        const body = await response.json();
        if (!Array.isArray(body.data?.places)) throw new Error('Verified directory unavailable.');
        if (!active) return;
        const next: VerifiedPlace[] = body.data.places.filter((place: any) => place.isVerified === true &&
          typeof place.name === 'string' && Array.isArray(place.location?.coordinates) &&
          validPoint([place.location.coordinates[1], place.location.coordinates[0]])).slice(0, 24).map((place: any) => ({
            id: String(place._id), name: place.name, type: String(place.type || 'facility'),
            address: String(place.address || ''), coordinates: [place.location.coordinates[1], place.location.coordinates[0]],
          }));
        setVerifiedPlaces(next);
        setFacilityState(next.length ? `${next.length} verified directory places nearby` : 'No verified directory places nearby.');
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        setVerifiedPlaces([]);
        setFacilityState('Verified directory unavailable.');
      }
    };
    void refresh();
    instance.on('moveend', refresh);
    return () => {active = false; request?.abort(); instance.off('moveend', refresh);};
  }, [ready]);

  React.useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    const render = () => {
      facilityMarkers.current.forEach(marker => marker.remove());
      facilityMarkers.current = [];
      const groups: {items: FacilityItem[]; x: number; y: number}[] = [];
      const bounds = instance.getBounds();
      const latitudePad = (bounds.getNorth() - bounds.getSouth()) * 0.1;
      const longitudePad = (bounds.getEast() - bounds.getWest()) * 0.1;
      for (const item of facilityItems.filter(place => validPoint(place.coordinates) &&
        place.coordinates[0] >= bounds.getSouth() - latitudePad && place.coordinates[0] <= bounds.getNorth() + latitudePad &&
        place.coordinates[1] >= bounds.getWest() - longitudePad && place.coordinates[1] <= bounds.getEast() + longitudePad)) {
        const pixel = instance.project(toLngLat(item.coordinates));
        const group = groups.find(candidate => Math.hypot(candidate.x - pixel.x, candidate.y - pixel.y) < 52);
        if (group) {
          group.x = (group.x * group.items.length + pixel.x) / (group.items.length + 1);
          group.y = (group.y * group.items.length + pixel.y) / (group.items.length + 1);
          group.items.push(item);
        } else groups.push({items: [item], x: pixel.x, y: pixel.y});
      }
      for (const group of groups) {
        const items = group.items;
        const center: LatLng = [items.reduce((sum, item) => sum + item.coordinates[0], 0) / items.length,
          items.reduce((sum, item) => sum + item.coordinates[1], 0) / items.length];
        const element = document.createElement('button');
        element.type = 'button';
        element.className = items.length > 1 ? 'sp-mapbox-facility sp-mapbox-facility-cluster' :
          `sp-mapbox-facility sp-mapbox-facility-${items[0].kind}`;
        element.textContent = items.length > 1 ? String(items.length) :
          items[0].kind === 'hospital' ? 'H' : items[0].kind === 'police' ? 'P' : items[0].kind === 'verified' ? '✓' : '◇';
        element.setAttribute('aria-label', items.length > 1 ? `${items.length} nearby facilities. Select to inspect the group.` :
          `${items[0].name}. ${items[0].detail}`);
        element.title = items.length > 1 ? `${items.length} nearby places · select for names` : `${items[0].name} · ${items[0].detail}`;
        const content = document.createElement('div');
        content.className = 'sp-mapbox-facility-popup';
        const heading = document.createElement('strong');
        heading.textContent = items.length > 1 ? `${items.length} nearby places` : items[0].name;
        content.append(heading);
        if (items.length > 1) {
          const list = document.createElement('ul');
          for (const item of items) {
            const row = document.createElement('li');
            row.textContent = `${item.kind === 'verified' ? 'Verified directory' : item.kind === 'sample' ? 'Sample' : item.kind} · ${item.name}`;
            list.append(row);
          }
          content.append(list);
          const zoom = document.createElement('button');
          zoom.type = 'button'; zoom.textContent = 'Zoom in to separate places';
          zoom.addEventListener('click', () => instance.easeTo({center: toLngLat(center), zoom: Math.min(18, instance.getZoom() + 2), duration: 500}));
          content.append(zoom);
        } else {
          const note = document.createElement('p'); note.textContent = items[0].detail; content.append(note);
          if (items[0].sourceUrl) {
            const link = document.createElement('a'); link.href = items[0].sourceUrl;
            link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'View public source or licence'; content.append(link);
          }
        }
        facilityMarkers.current.push(new mapboxgl.Marker({element}).setLngLat(toLngLat(center))
          .setPopup(new mapboxgl.Popup({offset: 20}).setDOMContent(content)).addTo(instance));
      }
    };
    render();
    instance.on('moveend', render);
    instance.on('resize', render);
    return () => {instance.off('moveend', render); instance.off('resize', render);
      facilityMarkers.current.forEach(marker => marker.remove()); facilityMarkers.current = [];};
  }, [ready, facilityItems]);

  React.useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    markers.current.forEach(marker => marker.remove());
    markers.current = [];
    const addMarker = (position: LatLng, label: string, kind: string, placeName?: string) => {
      const element = document.createElement(kind === 'driver' ? 'div' : 'button');
      if (element instanceof HTMLButtonElement) element.type = 'button';
      element.className = `sp-mapbox-marker sp-mapbox-${kind}`;
      element.setAttribute('aria-label', label);
      element.title = label;
      element.textContent = kind === 'pickup' ? 'A · PICKUP' : kind === 'destination' ? 'B · DROP' : 'DRIVER';
      const marker = new mapboxgl.Marker({element, anchor: kind === 'driver' ? 'center' : 'bottom',
        offset: kind === 'driver' ? [0, 0] : [0, -7]}).setLngLat(toLngLat(position));
      if (kind !== 'driver') {
        const popup = document.createElement('div');
        popup.className = 'sp-mapbox-endpoint-popup';
        const heading = document.createElement('strong');
        heading.textContent = kind === 'pickup' ? 'Pickup · A' : 'Destination · B';
        const detail = document.createElement('p');
        detail.textContent = placeName?.trim() || (sampleData ? 'Illustrative sample point' : 'Selected route endpoint');
        popup.append(heading, detail);
        marker.setPopup(new mapboxgl.Popup({offset: 22}).setDOMContent(popup));
      }
      markers.current.push(marker.addTo(instance));
    };
    const active = routes.find(route => route.id === selectedRouteId) || routes[0];
    const pickup = active?.coordinates?.[0];
    const destination = active?.coordinates?.at(-1);
    if (validPoint(pickup)) addMarker(pickup, `Pickup: ${pickupName?.trim() || 'route start'}`, 'pickup', pickupName);
    if (validPoint(destination)) addMarker(destination, `Destination: ${destinationName?.trim() || 'route end'}`, 'destination', destinationName);
    if (driverLocation) addMarker(driverLocation, driverSimulated ? 'Simulated driver' : 'Driver location', 'driver');
  }, [ready, routes, selectedRouteId, pickupName, destinationName, sampleData, driverLocation, driverSimulated]);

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
      <small className="sp-mapbox-facility-status" role="status">{verifiedPlaces.length} verified directory places · {listedFacilities.length} public route facilities{sampleData ? ` · ${samplePlaces.length} illustrative place records` : ''}. {facilityState}</small>
      {sampleData && showRiskZones && <small className="sp-mapbox-sample-note">Rose areas are illustrative sample zones, not measured risk.</small>}
    </div>
    {!sampleData && facilityItems.length > 0 && <div className="sp-mapbox-facility-legend" aria-label="Facility marker legend">
      <span><b className="sp-mapbox-key-police">P</b>Police</span>
      <span><b className="sp-mapbox-key-hospital">H</b>Hospital</span>
      {verifiedPlaces.length > 0 && <span><b className="sp-mapbox-key-verified">✓</b>Verified directory</span>}
      <small>Tap for details · number = nearby group</small>
    </div>}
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
