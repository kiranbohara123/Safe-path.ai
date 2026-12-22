import React, { useEffect } from 'react';
import { Layers3, MapPin, Navigation, ShieldAlert } from 'lucide-react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { RouteOption, SafePlace, IncidentReport, Guardian } from '../../types';
import { getRouteFacilities, FACILITY_RADIUS_METERS } from '../../data/routeFacilities';
import { useTheme } from '../../context/ThemeContext';
import { HeatmapLayer } from './HeatmapLayer';
import { CrimeHeatmapLayer } from './CrimeHeatmapLayer';
import { ScenarioRouteLayer } from './ScenarioRouteLayer';
import './premium-map.css';

// Custom Leaflet Icons using SVG Data URIs for maximum reliability and clean rendering
const createUserIcon = () =>
  L.divIcon({
    className: 'custom-user-marker bg-transparent border-none',
    html: `<div style="width:20px;height:20px;border-radius:50%;background:#10B981;border:3px solid white;box-shadow:0 0 15px #10B981;animation:pulse 2s infinite;"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

const createDestinationIcon = () =>
  L.divIcon({
    className: 'custom-destination-marker',
    html: `<div style="width:20px;height:20px;border-radius:50%;background:#06b6d4;border:3px solid white;box-shadow:0 0 15px #06b6d4;"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

const createPoliceIcon = () =>
  L.divIcon({
    className: 'custom-police-marker',
    html: `<div style="background:#2563EB;color:white;width:24px;height:24px;border-radius:50%;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 4px rgba(0,0,0,0.4);border:2px solid white;">👮</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

const createHospitalIcon = () =>
  L.divIcon({
    className: 'custom-hospital-marker',
    html: `<div style="background:#10B981;color:white;width:24px;height:24px;border-radius:50%;font-size:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 4px rgba(0,0,0,0.4);border:2px solid white;">🏥</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

const createIncidentIcon = (severity: string) =>
  L.divIcon({
    className: 'custom-incident-marker',
    html: `<div style="background:${severity === 'critical' ? '#EF4444' : '#F59E0B'};color:white;width:20px;height:20px;border-radius:50%;font-size:10px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 4px rgba(0,0,0,0.4);border:2px solid white;">⚠️</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

const createGuardianIcon = (avatarUrl: string, isOnline: boolean) =>
  L.divIcon({
    className: 'custom-guardian-marker bg-transparent border-none',
    html: `
      <div style="
        width: 36px; 
        height: 36px; 
        border-radius: 50%; 
        border: 3px solid ${isOnline ? '#10B981' : '#64748B'};
        box-shadow: 0 0 15px ${isOnline ? 'rgba(16, 185, 129, 0.6)' : 'transparent'};
        background-color: #1E293B;
        background-image: url('${avatarUrl}');
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
      ">
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18]
  });

const createCarIcon = () =>
  L.divIcon({
    className: 'custom-car-marker bg-transparent border-none',
    html: `<div style="width:36px;height:36px;border-radius:50%;background:#8B5CF6;border:3px solid white;box-shadow:0 0 15px #8B5CF6;display:flex;align-items:center;justify-content:center;font-size:20px;"><svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M6 4h12l3 7v9h-3v-2H6v2H3v-9zm1 2-2 5h14l-2-5zm-2 7v2h4v-2zm10 0v2h4v-2z" fill-rule="evenodd"/></svg></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18]
  });

interface LeafletMapProps {
  showRouteLegend?: boolean;
  sampleData?: boolean;
  driverSimulated?: boolean;
  routes?: RouteOption[];
  selectedRouteId?: string;
  onSelectRoute?: (route: RouteOption) => void;
  safePlaces?: SafePlace[];
  incidents?: IncidentReport[];
  guardians?: Guardian[];
  driverLocation?: [number, number]; // New prop for Uber Pivot
  approachPath?: [number, number][];
  showLightingHeatmap?: boolean;
  showCrimeHeatmap?: boolean;
  userLocation?: [number, number];
  zoom?: number;
  selectedHour?: number;
  activeFilter?: 'all' | 'crime' | 'lighting' | 'cctv';
  hoveredRouteId?: string | null;
  simulationData?: any; // To avoid circular imports or complex types, any is fine or SimulationResponse
  isScenarioActive?: boolean;
}

// Controller component to re-center map smoothly when selection changes
const MapController: React.FC<{ center: [number, number]; zoom: number; routes?: RouteOption[]; selectedRouteId?: string; fit:number; car?:[number,number] }> = ({ center, zoom, routes, selectedRouteId, fit, car }) => {
  const map = useMap();
  useEffect(() => {
    if (routes && routes.length > 0 && selectedRouteId) {
      const activeRoute = routes.find(r => r.id === selectedRouteId);
      if (activeRoute && activeRoute.coordinates && activeRoute.coordinates.length > 0) {
        const bounds = L.latLngBounds(activeRoute.coordinates as [number, number][]);
        if (car) bounds.extend(car);
        map.fitBounds(bounds, {paddingTopLeft:[32,map.getSize().y>520?185:72],paddingBottomRight:[32,map.getSize().y>520?140:60],maxZoom:17, animate:false});
        return;
      }
    }
    map.flyTo(center, zoom, { duration: 1.2 });
  }, [center, zoom, map, routes, selectedRouteId,fit]);
  useEffect(()=>{if(car && !map.getBounds().pad(-0.12).contains(car))map.panInside(car,{padding:[56,56]})},[car,map]);
  return null;
};

export const LeafletMap: React.FC<LeafletMapProps> = ({
  routes = [],
  showRouteLegend = false,
  sampleData = false,
  driverSimulated = false,
  selectedRouteId,
  onSelectRoute,
  safePlaces = [],
  incidents = [],
  guardians = [],
  showLightingHeatmap = false,
  showCrimeHeatmap = false,
  userLocation = [40.7128, -74.0060],
  zoom = 14,
  selectedHour = 12,
  activeFilter = undefined,
  hoveredRouteId: externalHoveredRouteId,
  driverLocation,
  approachPath = [],
  simulationData,
  isScenarioActive = false
}) => {
  const { theme } = useTheme();
  const [dark,setDark]=React.useState(theme==='dark');
  const [fit,setFit]=React.useState(0);
  const [places,setPlaces]=React.useState(true);
  const [internalHoveredRouteId, setInternalHoveredRouteId] = React.useState<string | null>(null);

  const [tilesUnavailable, setTilesUnavailable] = React.useState(false);
  const [tileLoaded, setTileLoaded] = React.useState(false);
  const [riskVisible, setRiskVisible] = React.useState(true);
  const activeRoute = routes.find(r => r.id === selectedRouteId) ?? routes[0];
  const listedFacilities = React.useMemo(() => showRouteLegend && !sampleData ? getRouteFacilities(activeRoute?.coordinates) : [], [showRouteLegend, sampleData, activeRoute?.coordinates]);
  const activeHoverId = externalHoveredRouteId !== undefined ? externalHoveredRouteId : internalHoveredRouteId;

  // The prototype uses standard OSM raster tiles for ordinary interactive
  // viewing only. Production deployments can configure a contracted provider.
  const tileUrl = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const tileAttribution = import.meta.env.VITE_MAP_TILE_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';

  const defaultCenter = userLocation;
  useEffect(() => { setTileLoaded(false); setTilesUnavailable(false); }, [tileUrl]);

  return (
    <div className={`safepath-premium-map ${dark ? "map-dark" : "map-light"} w-full h-full relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800`}>
      <MapContainer
        center={defaultCenter}
        zoom={zoom}
        scrollWheelZoom={true}
        style={{ width: '100%', height: '100%' }}
      >
        <MapController fit={fit} car={driverLocation} center={defaultCenter} zoom={zoom} routes={routes} selectedRouteId={selectedRouteId} />

        <TileLayer
          attribution={tileAttribution}
          url={tileUrl}
          eventHandlers={{ tileload: () => { setTileLoaded(true); setTilesUnavailable(false); }, tileerror: () => { if (!tileLoaded) setTilesUnavailable(true); } }}
        />

        {/* User Location Marker */}
        <Marker position={userLocation} icon={createUserIcon()}>
          <Popup>
            <div className="text-xs font-semibold">📍 Route origin / pickup</div>
          </Popup>
        </Marker>

        {/* Driver Location Marker */}
        {driverLocation && (
          <Marker position={driverLocation} icon={createCarIcon()}>
            <Popup>
              <div className="text-xs font-semibold"><svg width="22" height="22" viewBox="0 0 24 24" fill="white"><path d="M6 4h12l3 7v9h-3v-2H6v2H3v-9zm1 2-2 5h14l-2-5zm-2 7v2h4v-2zm10 0v2h4v-2z" fill-rule="evenodd"/></svg> {driverSimulated ? "Simulated driver location" : "Driver-reported location"}</div>
            </Popup>
          </Marker>
        )}

        {/* Driver Approach Path */}
        {approachPath && approachPath.length > 0 && (
          <Polyline
            positions={approachPath}
            pathOptions={{
              color: '#0ea5e9', // Cyan color
              weight: 4,
              dashArray: '10, 10',
              opacity: 0.8,
              lineCap: 'round',
              lineJoin: 'round',
              className: 'animate-[dash_10s_linear_infinite]'
            }}
          />
        )}

        {/* Route Polylines */}
        {routes.map((route) => {
          const isSelected = route.id === selectedRouteId;
          const isHovered = route.id === activeHoverId;

          let color = '#34d399'; // Safest (Emerald)
          if (route.type === 'balanced') color = '#60a5fa'; // Blue for balanced
          if (route.type === 'fastest') color = '#fbbf24'; // Amber for fastest

          const isActive = isSelected || isHovered;

          // Destination coordinates (last point)
          const destPoint = route.coordinates && route.coordinates.length > 0 ? route.coordinates[route.coordinates.length - 1] : undefined;

          return (
            <React.Fragment key={route.id}>
              {/* Outer Glow (only for active route) */}
              {isActive && route.coordinates && route.coordinates.length > 0 && (
                <Polyline
                  positions={route.coordinates as [number, number][]}
                  pathOptions={{
                    color: color,
                    weight: 19,
                    opacity: 0.22,
                    lineCap: 'round',
                    lineJoin: 'round',
                    className: 'safepath-route-glow'
                  }}
                />
              )}

              {/* Core Path */}
              {route.coordinates && route.coordinates.length > 0 && (
                <Polyline
                  positions={route.coordinates as [number, number][]}
                pathOptions={{
                  color: color,
                  weight: isActive ? 7 : 4,
                  opacity: isActive ? 1 : 0.56,
                  dashArray: isActive ? undefined : '6, 8',
                  lineCap: 'round',
                  lineJoin: 'round'
                }}
                eventHandlers={{
                  click: () => onSelectRoute && onSelectRoute(route),
                  mouseover: () => setInternalHoveredRouteId(route.id),
                  mouseout: () => setInternalHoveredRouteId(null),
                }}
              />
              )}

              {/* Destination Marker (only for active route) */}
              {isActive && destPoint && (
                <Marker position={destPoint as [number, number]} icon={createDestinationIcon()}>
                  <Popup>
                    <div className="text-xs font-semibold">🏁 Destination</div>
                  </Popup>
                </Marker>
              )}
            </React.Fragment>
          );
        })}

        {/* Scenario Route Overrides */}
        {isScenarioActive && simulationData && (
          <ScenarioRouteLayer 
            simulationData={simulationData} 
            isActive={isScenarioActive} 
          />
        )}

        {/* Safe Places Markers */}
        {places && safePlaces.map((place) => {
          const icon = place.type === 'police' ? createPoliceIcon() : createHospitalIcon();
          return (
            <Marker key={place.id} position={place.coordinates} icon={icon}>
              <Popup>
                <div className="p-1 space-y-1 text-slate-50">
                  <h4 className="font-bold text-xs text-white">{place.name}</h4>
                  <p className="text-[11px] text-slate-300">{place.address}</p>
                  <div className="text-[10px] font-semibold text-emerald-400">
                    🟢 {place.isOpen24Hours ? 'Open 24/7' : 'Open'} • {place.phone}
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Real public facility listings near the selected confirmed route. */}
        {places && listedFacilities.map(place => (
          <Marker key={place.id} position={place.coordinates}
            icon={place.kind === 'police' ? createPoliceIcon() : createHospitalIcon()}
            title={place.name} alt={`Listed ${place.kind}: ${place.name}`}>
            <Popup>
              <div className="p-1 space-y-1 text-slate-50">
                <h4 className="font-bold text-xs text-white">{place.name}</h4>
                <p className="text-[11px] text-slate-300">{place.kind === 'police' ? 'Police facility' : 'Hospital'} · {place.distanceMeters} m straight-line from route</p>
                <p className="text-[11px] text-slate-300">Public listing; opening hours and availability not verified.</p>
                <a href={place.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-sky-300">{place.source}</a>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Illustrative risk areas are intentionally restricted to sample mode. */}
        {sampleData && riskVisible && incidents.map(inc => (
          <Circle key={'sample-risk-' + inc.id} center={inc.coordinates} radius={inc.severity === 'critical' ? 180 : 105}
            pathOptions={{ color: '#fb7185', fillColor: '#f43f5e', fillOpacity: 0.14, opacity: 0.55, weight: 1.5, dashArray: '4 5' }} interactive={false} />
        ))}
        {/* Incident Markers */}
        {riskVisible && incidents.map((inc) => (
          <Marker key={inc.id} position={inc.coordinates} icon={createIncidentIcon(inc.severity)}>
            <Popup>
              <div className="p-1 space-y-1">
                <h4 className="font-bold text-xs text-red-600">{inc.title}</h4>
                <p className="text-[11px] text-slate-600">{inc.description}</p>
                <div className="text-[10px] text-slate-400">Reported {inc.timestamp} • {inc.upvotesCount} upvotes</div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Guardian Markers & Distance Tethers */}
        {guardians.map((guardian) => {
          if (!guardian.coordinates) return null;

          return (
            <React.Fragment key={guardian.id}>
              {/* Distance Tether to User (only if online/tracking) */}
              {guardian.isOnline && (
                <Polyline
                  positions={[userLocation, guardian.coordinates]}
                  pathOptions={{
                    color: '#10B981',
                    weight: 2,
                    opacity: 0.4,
                    dashArray: '5, 10',
                    className: 'animate-[dash_20s_linear_infinite]'
                  }}
                />
              )}

              <Marker position={guardian.coordinates} icon={createGuardianIcon(guardian.avatar, guardian.isOnline)}>
                <Popup>
                  <div className="p-1 space-y-1 text-slate-50">
                    <h4 className="font-bold text-xs flex items-center gap-2 text-white">
                      {guardian.name}
                      <span className={`w-2 h-2 rounded-full ${guardian.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                    </h4>
                    <p className="text-[11px] text-slate-300">{guardian.relationship}</p>
                    <div className="text-[10px] font-semibold text-emerald-400">
                      {guardian.isOnline ? `Tracking Active • Battery ${guardian.batteryLevel}%` : `Last seen ${guardian.lastActive}`}
                    </div>
                  </div>
                </Popup>
              </Marker>
            </React.Fragment>
          );
        })}

        {/* Dynamic Heatmap Overlays */}

        {/* Predictive Danger Heatmaps (Crime Risk - from backend) */}
        {(showCrimeHeatmap || activeFilter === 'all' || activeFilter === 'crime') && (
          <CrimeHeatmapLayer />
        )}

        {/* Low Lighting (Only relevant/visible at night, shows on 'all' or 'lighting') */}
        {sampleData && (showLightingHeatmap || activeFilter === 'all' || activeFilter === 'lighting') && (
          <Circle
            center={[
              40.7180 + (userLocation[0] - 40.7128),
              -74.0010 + (userLocation[1] - -74.0060)
            ]}
            radius={350}
            pathOptions={{
              fillColor: '#10b981',
              fillOpacity: selectedHour >= 18 || selectedHour <= 6 ? 0.35 : 0.05,
              color: '#10b981',
              weight: selectedHour >= 18 || selectedHour <= 6 ? 1 : 0
            }}
          />
        )}

        {/* CCTV Blindspots (Static hazard, shows on 'all' or 'cctv') */}
        {sampleData && (activeFilter === 'all' || activeFilter === 'cctv') && !showCrimeHeatmap && !showLightingHeatmap && ( // Only show if not forced by simple map toggles
          <Circle
            center={[
              40.7100 + (userLocation[0] - 40.7128),
              -74.0090 + (userLocation[1] - -74.0060)
            ]}
            radius={150}
            pathOptions={{
              fillColor: '#6366f1',
              fillOpacity: 0.3,
              color: '#6366f1',
              weight: 1
            }}
          />
        )}
      </MapContainer>
      {showRouteLegend && (
        <>
          <div className="safepath-map-status">
            <div className="safepath-map-eyebrow"><Layers3 size={15} /> JOURNEY INTELLIGENCE <span className="safepath-map-tag">{sampleData ? 'SAMPLE DATA' : 'SERVER ROUTE'}</span></div>
            <div className="safepath-map-title">{activeRoute?.name || 'Choose a route'}</div>
            {activeRoute && <div className="safepath-map-metrics">
              <div><span>Journey distance</span><strong>{activeRoute.distance || 'Unknown'}</strong></div>
              <div><span>Travel time</span><strong>{activeRoute.duration || 'Unknown'}</strong></div>
              <div><span>{sampleData ? 'Sample score' : activeRoute.dataStatus==='LIMITED_DATA' ? 'Partial evidence score' : 'Safety signal'}</span><strong>{typeof activeRoute.safetyScore === 'number' ? activeRoute.safetyScore + '/100' : 'Unavailable'}</strong></div>
            </div>}
            <p className="safepath-map-footnote">{sampleData ? 'Illustrative routes and incident locations; not a live safety prediction.' : 'Scores reflect available evidence, not a calibrated risk prediction or guarantee of safety.'}</p>
            {tilesUnavailable && !tileLoaded && <p className="safepath-map-footnote map-warning"><ShieldAlert size={13}/> Base map unavailable. Route geometry is still shown.</p>}
          </div>
          <div className="safepath-map-legend">
            <div className="sp-presets"><button onClick={()=>setFit(f=>f+1)}>Fit route</button><button onClick={()=>setDark(!dark)}>{dark?'Day map':'Night map'}</button><button aria-pressed={places} onClick={()=>setPlaces(!places)}>{sampleData ? 'Sample places' : 'Facilities'}</button></div>
            <div className="safepath-map-legend-title"><Navigation size={16}/> ROUTE LEGEND</div>
            <div className="safepath-map-legend-row"><i style={{background:'#34d399'}}/>Safety-aware <i style={{background:'#60a5fa'}}/>Balanced <i style={{background:'#fbbf24'}}/>Fastest</div>
            <div className="safepath-map-legend-row"><MapPin size={14} color="#34d399"/>Pickup <MapPin size={14} color="#60a5fa"/>Destination {driverLocation && <><i style={{background:'#a78bfa'}}/>{driverSimulated ? 'Simulated driver' : 'Driver location'}</>}</div>
            {!sampleData && <div className="safepath-facility-note" aria-live="polite">{listedFacilities.length ? <>
              {places ? 'Showing' : 'Hidden:'} {listedFacilities.filter(p => p.kind === 'police').length} police and {listedFacilities.filter(p => p.kind === 'hospital').length} hospital listings within {FACILITY_RADIUS_METERS} m straight-line. Availability unknown.
              {' Sources: '}{[...new Map(listedFacilities.map(p => [p.sourceUrl, p.source])).entries()].map(([url, source]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{source.includes('OpenStreetMap') ? 'OpenStreetMap contributors' : 'NYC DCP'} </a>)}
            </> : 'No nearby public facility listings in available data. Coverage unknown.'}</div>}
            {sampleData && <button type="button" aria-pressed={riskVisible} onClick={() => setRiskVisible(v => !v)} className="safepath-map-risk-toggle"><ShieldAlert size={14}/>{riskVisible ? 'Hide sample risk areas' : 'Show sample risk areas'}</button>}
          </div>
        </>
      )}
    </div>
  );
};
