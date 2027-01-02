import { Response } from 'express';

type ChannelKey = string;

class RealtimeBroadcaster {
  private channels = new Map<ChannelKey, Set<Response>>();

  subscribe(channel: ChannelKey, res: Response): () => void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let subscribers = this.channels.get(channel);
    if (!subscribers) {
      subscribers = new Set<Response>();
      this.channels.set(channel, subscribers);
    }
    subscribers.add(res);

    // Initial connected event
    res.write(`event: connected\ndata: ${JSON.stringify({ channel, timestamp: Date.now() })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25_000);
    keepAlive.unref?.();

    return () => {
      clearInterval(keepAlive);
      const current = this.channels.get(channel);
      if (current) {
        current.delete(res);
        if (current.size === 0) {
          this.channels.delete(channel);
        }
      }
    };
  }

  publish(channel: ChannelKey, event: string, payload: unknown): void {
    const subscribers = this.channels.get(channel);
    if (!subscribers || subscribers.size === 0) return;

    const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of subscribers) {
      try {
        res.write(data);
      } catch {
        subscribers.delete(res);
      }
    }
  }
}

export const realtimeBroadcaster = new RealtimeBroadcaster();

export function broadcastDashboardUpdate(reason: string, payload?: unknown): void {
  realtimeBroadcaster.publish('dashboard', 'update', {
    reason,
    payload: payload ?? null,
    timestamp: Date.now(),
  });
}

export function broadcastMatchUpdate(
  matchId: string,
  tournamentId: string | undefined,
  reason: string,
  payload?: unknown
): void {
  const timestamp = Date.now();
  const data = {
    matchId,
    tournamentId,
    reason,
    payload: payload ?? null,
    timestamp,
  };

  realtimeBroadcaster.publish(`match:${matchId}`, 'update', data);
  if (tournamentId) {
    realtimeBroadcaster.publish(`tournament:${tournamentId}`, 'update', data);
  }
  broadcastDashboardUpdate(reason, { matchId, tournamentId });

  // Strictly sanitized notification-only event for unauthenticated spectator streams
  const publicEvent = {
    matchId,
    tournamentId: tournamentId ?? null,
    reason,
    timestamp,
  };
  realtimeBroadcaster.publish(`public:match:${matchId}`, 'update', publicEvent);
  if (tournamentId) {
    realtimeBroadcaster.publish(`public:tournament:${tournamentId}`, 'update', publicEvent);
  }
}

export function broadcastTournamentUpdate(
  tournamentId: string,
  reason: string,
  payload?: unknown
): void {
  const timestamp = Date.now();
  const data = {
    tournamentId,
    reason,
    payload: payload ?? null,
    timestamp,
  };
  realtimeBroadcaster.publish(`tournament:${tournamentId}`, 'update', data);
  broadcastDashboardUpdate(reason, { tournamentId });

  // Strictly sanitized notification-only event for unauthenticated spectator streams
  realtimeBroadcaster.publish(`public:tournament:${tournamentId}`, 'update', {
    tournamentId,
    reason,
    timestamp,
  });
}

export function broadcastSpectatorPresence(
  tournamentId: string,
  snapshot: { count: number; viewers: Array<{ label: string }> }
): void {
  realtimeBroadcaster.publish(`public:tournament:${tournamentId}`, 'spectators', {
    ...snapshot,
    timestamp: Date.now(),
  });
}
