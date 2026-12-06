import { Response } from 'express';

type ChannelKey = string;

class RealtimeBroadcaster {
  private channels = new Map<ChannelKey, Set<Response>>();

  subscribe(channel: ChannelKey, res: Response): () => void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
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
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25_000);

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
  const data = {
    matchId,
    tournamentId,
    reason,
    payload: payload ?? null,
    timestamp: Date.now(),
  };

  realtimeBroadcaster.publish(`match:${matchId}`, 'update', data);
  if (tournamentId) {
    realtimeBroadcaster.publish(`tournament:${tournamentId}`, 'update', data);
  }
  broadcastDashboardUpdate(reason, { matchId, tournamentId });
}

export function broadcastTournamentUpdate(
  tournamentId: string,
  reason: string,
  payload?: unknown
): void {
  const data = {
    tournamentId,
    reason,
    payload: payload ?? null,
    timestamp: Date.now(),
  };
  realtimeBroadcaster.publish(`tournament:${tournamentId}`, 'update', data);
  broadcastDashboardUpdate(reason, { tournamentId });
}
