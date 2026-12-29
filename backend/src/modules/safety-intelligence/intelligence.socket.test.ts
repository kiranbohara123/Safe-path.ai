import { setupIntelligenceSockets } from './intelligence.socket';
import { SafetyIntelligenceService } from './intelligence.service';

describe('authenticated intelligence refresh hints', () => {
  const visible = new Map<number, unknown[]>();
  beforeEach(() => {
    jest.useFakeTimers();
    visible.clear();
    jest.spyOn(SafetyIntelligenceService, 'getPublishedIntelligence').mockImplementation(async (_minLat, minLng) => ({
      status: 'success', data: {cells: visible.get(minLng) || []},
    } as any));
  });
  afterEach(() => {jest.restoreAllMocks(); jest.useRealTimers();});

  const connect = (userId?: string) => {
    const socketHandlers = new Map<string, (...args: any[]) => void>();
    let onConnection: ((socket: any) => void) | undefined;
    const io = {on: jest.fn((event: string, handler: (socket: any) => void) => {
      if (event === 'connection') onConnection = handler;
    })};
    const socket = {data: userId ? {user: {id: userId}} : {},
      on: jest.fn((event: string, handler: (...args: any[]) => void) => socketHandlers.set(event, handler)),
      emit: jest.fn()};
    setupIntelligenceSockets(io as any);
    onConnection?.(socket);
    return {socket, socketHandlers};
  };

  it('requires an authenticated socket and a bounded viewport', () => {
    const anonymous = connect();
    expect(anonymous.socketHandlers.size).toBe(0);
    const {socket, socketHandlers} = connect('viewer-1');
    const ack = jest.fn();
    socketHandlers.get('intelligence:watch')?.({minLat: 0, minLng: 0, maxLat: 5, maxLng: 5}, ack);
    expect(ack).toHaveBeenCalledWith({ok: false, error: 'Invalid bounded viewport.'});
    jest.advanceTimersByTime(60_000);
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it('sends monotonic hints only when published cells change', async () => {
    const {socket, socketHandlers} = connect('viewer-1');
    const ack = jest.fn();
    socketHandlers.get('intelligence:watch')?.({minLat: 40.71, minLng: -74.01, maxLat: 40.72, maxLng: -74}, ack);
    expect(ack).toHaveBeenCalledWith({ok: true});
    await jest.advanceTimersByTimeAsync(30_000);
    expect(socket.emit).not.toHaveBeenCalled();
    visible.set(-74.01, [{cellId: 'cell-a', safetyScore: 70}]);
    await jest.advanceTimersByTimeAsync(30_000);
    visible.set(-74.01, [{cellId: 'cell-a', safetyScore: 71}]);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(socket.emit).toHaveBeenCalledTimes(2);
    const first = socket.emit.mock.calls[0][1];
    const second = socket.emit.mock.calls[1][1];
    expect(socket.emit.mock.calls[0][0]).toBe('intelligence:refresh_hint');
    expect(second.version).toBeGreaterThan(first.version);
    expect(Object.keys(first).sort()).toEqual(['contractVersion', 'generatedAt', 'type', 'version']);
    socketHandlers.get('intelligence:unwatch')?.();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(socket.emit).toHaveBeenCalledTimes(2);
    socketHandlers.get('disconnect')?.();
  });

  it('does not notify a different viewport when only another area changes', async () => {
    const first = connect('viewer-1');
    const second = connect('viewer-2');
    first.socketHandlers.get('intelligence:watch')?.({minLat: 40.71, minLng: -74.01, maxLat: 40.72, maxLng: -74});
    second.socketHandlers.get('intelligence:watch')?.({minLat: 40.71, minLng: -73.99, maxLat: 40.72, maxLng: -73.98});
    await jest.advanceTimersByTimeAsync(30_000);
    visible.set(-74.01, [{cellId: 'cell-a', safetyScore: 70}]);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(first.socket.emit).toHaveBeenCalledTimes(1);
    expect(second.socket.emit).not.toHaveBeenCalled();
    first.socketHandlers.get('disconnect')?.();
    second.socketHandlers.get('disconnect')?.();
  });
});
