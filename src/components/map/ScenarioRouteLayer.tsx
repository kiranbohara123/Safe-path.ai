import React from 'react';
import { Polyline, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import type { SimulationResponse } from '../../types';

interface ScenarioRouteLayerProps {
  simulationData: SimulationResponse | null;
  isActive: boolean;
}

const createScenarioDestinationIcon = () =>
  L.divIcon({
    className: 'custom-scenario-destination',
    html: `<div style="width:20px;height:20px;border-radius:50%;background:#818CF8;border:3px solid white;box-shadow:0 0 15px #818CF8;"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

export const ScenarioRouteLayer: React.FC<ScenarioRouteLayerProps> = ({
  simulationData,
  isActive
}) => {
  if (!simulationData || !simulationData.scenario || !isActive) {
    return null;
  }

  const { scenario, roadLevelDiff } = simulationData;
  const coordinates = scenario.segments?.flatMap(seg => seg.coordinates) || [];

  if (coordinates.length === 0) return null;

  const destPoint = coordinates[coordinates.length - 1];

  return (
    <React.Fragment>
      {/* Outer Glow for Scenario */}
      <Polyline
        positions={coordinates as [number, number][]}
        pathOptions={{
          color: '#818CF8', // Indigo glow
          weight: 12,
          opacity: 0.3,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'blur-[2px]'
        }}
      />

      {/* Core Path with Dash */}
      <Polyline
        positions={coordinates as [number, number][]}
        pathOptions={{
          color: '#818CF8',
          weight: 5,
          opacity: 0.9,
          dashArray: '10, 10',
          lineCap: 'round',
          lineJoin: 'round',
          className: 'animate-[dash_20s_linear_infinite]'
        }}
      />

      {/* Destination Marker */}
      {destPoint && (
        <Marker position={destPoint as [number, number]} icon={createScenarioDestinationIcon()}>
          <Popup>
            <div className="text-xs font-semibold text-indigo-400">🔮 Scenario Destination</div>
          </Popup>
        </Marker>
      )}

      {/* Divergence/Reconnection Highlights based on roadLevelDiff if we had coordinate mapping */}
    </React.Fragment>
  );
};
