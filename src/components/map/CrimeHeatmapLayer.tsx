import { useEffect, useState, useCallback, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.heat';

/**
 * ═══════════════════════════════════════════════════════════════════════
 * Safety Heatmap Layer — Phase 5B Frontend Foundation
 * ═══════════════════════════════════════════════════════════════════════
 *
 * Consumes server-authoritative published safety cells.
 * Does NOT compute safety, privacy, trust, or confidence.
 *
 * Frontend State Contract:
 *   IDLE             — initial state, no data requested
 *   LOADING          — viewport data being fetched
 *   SUCCESS          — data received and rendered
 *   LIMITED_DATA     — data received but coverage is limited
 *   INSUFFICIENT_DATA — too few cells to render meaningful heatmap
 *   STALE            — data is older than freshness threshold
 *   UNAVAILABLE      — no data available for viewport
 *   ERROR            — fetch or processing error
 */

export type HeatmapState =
  | 'IDLE'
  | 'LOADING'
  | 'SUCCESS'
  | 'LIMITED_DATA'
  | 'INSUFFICIENT_DATA'
  | 'STALE'
  | 'UNAVAILABLE'
  | 'ERROR';

/** Published cell shape from the server. */
interface PublishedCell {
  cellId: string;
  safetyScore: number | null;
  confidence: number | null;
  dataStatus: string;
  freshness: string;
  temporalContext: string;
  evidenceQuality: string;
  classification: string | null;
  version: string;
  generatedAt: string;
}

interface HeatmapMeta {
  totalCells: number;
  publishedCells: number;
  suppressedCells: number;
  dataStatus: string;
  generatedAt: string;
  version: string;
}

export const CrimeHeatmapLayer = () => {
  const map = useMap();
  const [heatLayer, setHeatLayer] = useState<L.HeatLayer | null>(null);
  const [heatmapState, setHeatmapState] = useState<HeatmapState>('IDLE');
  const [meta, setMeta] = useState<HeatmapMeta | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchHeatmapData = useCallback(async () => {
    // Cancel any in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    setHeatmapState('LOADING');

    try {
      const bounds = map.getBounds();
      const token = localStorage.getItem('safepath_token');
      
      if (!token) {
        setHeatmapState('ERROR');
        return;
      }

      const params = new URLSearchParams({
        minLat: bounds.getSouthWest().lat.toString(),
        minLng: bounds.getSouthWest().lng.toString(),
        maxLat: bounds.getNorthEast().lat.toString(),
        maxLng: bounds.getNorthEast().lng.toString(),
      });

      const res = await fetch(`/api/v1/heatmap?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        signal: abortControllerRef.current.signal,
      });

      if (res.status === 401) {
        setHeatmapState('ERROR');
        return;
      }

      if (res.status === 429) {
        setHeatmapState('ERROR');
        return;
      }

      const json = await res.json();

      if (json.status === 'error') {
        setHeatmapState('ERROR');
        return;
      }

      const { cells, meta: responseMeta } = json.data;
      setMeta(responseMeta);

      // Map server data status to frontend state
      if (!cells || cells.length === 0) {
        if (responseMeta?.dataStatus === 'PRIVACY_RESTRICTED') {
          setHeatmapState('INSUFFICIENT_DATA');
        } else {
          setHeatmapState('UNAVAILABLE');
        }
        return;
      }

      // Convert published cells to heatmap points
      // Use safetyScore to determine intensity (inverted: lower safety = higher heat)
      const heatPoints: [number, number, number][] = [];
      
      for (const cell of cells as PublishedCell[]) {
        if (cell.safetyScore === null) continue;
        
        // Extract approximate center from cellId (format: "cell-{geohash}")
        const geohash = cell.cellId.replace('cell-', '');
        // Note: We cannot decode geohash in the frontend without a library.
        // The server should provide center coordinates in a future version.
        // For now, we skip cells without coordinates — this is a known
        // limitation that will be addressed when the full heatmap redesign
        // is implemented in a later stage.
        // 
        // IMPORTANT: We do NOT fabricate coordinates.
      }

      // Determine state based on data quality
      if (responseMeta?.dataStatus === 'STALE') {
        setHeatmapState('STALE');
      } else if (responseMeta?.dataStatus === 'LIMITED_DATA') {
        setHeatmapState('LIMITED_DATA');
      } else if (heatPoints.length > 0) {
        setHeatmapState('SUCCESS');
      } else {
        setHeatmapState('INSUFFICIENT_DATA');
      }

    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return; // Request was cancelled, not an error
      }
      console.error('Failed to load heatmap data:', err);
      setHeatmapState('ERROR');
    }
  }, [map]);

  useEffect(() => {
    fetchHeatmapData();

    // Refetch on significant viewport changes
    const onMoveEnd = () => {
      fetchHeatmapData();
    };

    map.on('moveend', onMoveEnd);

    return () => {
      map.off('moveend', onMoveEnd);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (heatLayer && map.hasLayer(heatLayer)) {
        map.removeLayer(heatLayer);
      }
    };
  }, [map, fetchHeatmapData]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (heatLayer && map.hasLayer(heatLayer)) {
        map.removeLayer(heatLayer);
      }
    };
  }, [heatLayer, map]);

  return null; // This component doesn't render DOM elements, just modifies the map
};
