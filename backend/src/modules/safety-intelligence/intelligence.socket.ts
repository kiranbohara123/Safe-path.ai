import { Server, Socket } from 'socket.io';
import { IntelligenceEventType, RefreshHintEvent } from './contracts/realtime-event.contract';
import { PUBLICATION_CONTRACT_VERSION } from './contracts/published-cell.contract';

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

/** Fixed cadence hides report timing; the event carries no cell IDs or evidence. */
export const setupIntelligenceSockets = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    if (!socket.data?.user?.id) return;
    let timer: NodeJS.Timeout | null = null;
    let version = 0;
    const stop = () => {if (timer) clearInterval(timer); timer = null;};
    socket.on('intelligence:watch', (viewport: unknown, ack?: Ack) => {
      if (!validViewport(viewport)) {ack?.({ok: false, error: 'Invalid bounded viewport.'}); return;}
      stop();
      timer = setInterval(() => {
        const event: RefreshHintEvent = {type: IntelligenceEventType.REFRESH_HINT,
          version: ++version, generatedAt: new Date().toISOString(), contractVersion: PUBLICATION_CONTRACT_VERSION};
        socket.emit(IntelligenceEventType.REFRESH_HINT, event);
      }, 30_000);
      timer.unref?.();
      ack?.({ok: true});
    });
    socket.on('intelligence:unwatch', stop);
    socket.on('disconnect', stop);
  });
};
