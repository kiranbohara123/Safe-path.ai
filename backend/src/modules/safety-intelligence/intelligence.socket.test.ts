import { setupIntelligenceSockets } from './intelligence.socket';

describe('authenticated intelligence refresh hints', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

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

  it('sends monotonic versioned hints without any evidence or position', () => {
    const {socket, socketHandlers} = connect('viewer-1');
    const ack = jest.fn();
    socketHandlers.get('intelligence:watch')?.({minLat: 40.71, minLng: -74.01, maxLat: 40.72, maxLng: -74}, ack);
    expect(ack).toHaveBeenCalledWith({ok: true});
    jest.advanceTimersByTime(60_000);
    expect(socket.emit).toHaveBeenCalledTimes(2);
    const first = socket.emit.mock.calls[0][1];
    const second = socket.emit.mock.calls[1][1];
    expect(socket.emit.mock.calls[0][0]).toBe('intelligence:refresh_hint');
    expect(second.version).toBeGreaterThan(first.version);
    expect(Object.keys(first).sort()).toEqual(['contractVersion', 'generatedAt', 'type', 'version']);
    socketHandlers.get('intelligence:unwatch')?.();
    jest.advanceTimersByTime(60_000);
    expect(socket.emit).toHaveBeenCalledTimes(2);
    socketHandlers.get('disconnect')?.();
  });
});
