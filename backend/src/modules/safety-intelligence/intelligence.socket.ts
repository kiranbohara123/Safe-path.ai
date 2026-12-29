import { Server, Socket } from 'socket.io';
import { IntelligenceEventType, RefreshHintEvent } from './contracts/realtime-event.contract';
import { PUBLICATION_CONTRACT_VERSION } from './contracts/published-cell.contract';
import { SafetyIntelligenceService } from './intelligence.service';

type Viewport = {minLat: number; minLng: number; maxLat: number; maxLng: number};
type Ack = (result: {ok: boolean; error?: string}) => void;

const validViewport = (value: unknown): value is Viewport => {
  if (!value || typeof value !== 'object') return false;
  const box = value as Viewport;
  return [box.minLat, box.minLng, box.maxLat, box.maxLng].every(Number.isFinite) &&
    box.minLat >= -90 && box.maxLat <= 90 && box.minLng >= -180 && box.maxLng <= 180 &&
    box.minLat < box.maxLat && box.minLng < box.maxLng &&
    box.maxLat - box.minLat <= 0.5 && box.maxLng - box.minLng <= 0.5;
};

/** Fixed cadence hides report timing; only changes to published viewport cells cause a hint. */
export const setupIntelligenceSockets = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    if (!socket.data?.user?.id) return;
    let timer: NodeJS.Timeout | null = null;
    let version = 0;
    let watchGeneration = 0;
    let previousSnapshot: string | null = null;
    let checking = false;
    const stop = () => {watchGeneration++; if (timer) clearInterval(timer); timer = null; previousSnapshot = null;};
    socket.on('intelligence:watch', (viewport: unknown, ack?: Ack) => {
      if (!validViewport(viewport)) {ack?.({ok: false, error: 'Invalid bounded viewport.'}); return;}
      stop();
      const generation = watchGeneration;
      const check = async () => {
        if (checking) return;
        checking = true;
        try {
          const result = await SafetyIntelligenceService.getPublishedIntelligence(
            viewport.minLat, viewport.minLng, viewport.maxLat, viewport.maxLng,
          );
          if (generation !== watchGeneration || result.status !== 'success') return;
          // Exclude generatedAt and suppressed-cell counts: neither represents a
          // publishable change, and a hint must not reveal raw-report activity.
          const snapshot = JSON.stringify([...result.data.cells].sort((a, b) => a.cellId.localeCompare(b.cellId)));
          if (previousSnapshot !== null && previousSnapshot !== snapshot) {
            const event: RefreshHintEvent = {type: IntelligenceEventType.REFRESH_HINT,
              version: ++version, generatedAt: new Date().toISOString(), contractVersion: PUBLICATION_CONTRACT_VERSION};
            socket.emit(IntelligenceEventType.REFRESH_HINT, event);
          }
          previousSnapshot = snapshot;
        } catch {
          // The client's recovery poll still runs; retry this viewport next tick.
        } finally {checking = false;}
      };
      void check();
      timer = setInterval(() => {void check();}, 30_000);
      timer.unref?.();
      ack?.({ok: true});
    });
    socket.on('intelligence:unwatch', stop);
    socket.on('disconnect', stop);
  });
};
