import { randomUUID } from 'node:crypto';
import { broadcastSpectatorPresence } from './realtimeService.js';

export interface SpectatorTag {
  label: string;
}

export interface SpectatorPresenceSnapshot {
  count: number;
  viewers: SpectatorTag[];
}

interface PingViewerEntry {
  name?: string;
  unit?: string;
  lastSeenAt: number;
}

interface SseViewerEntry {
  connectionId: string;
  name?: string;
  unit?: string;
}

const PING_TTL_MS = 45_000;
const MAX_VIEWERS_PER_TOURNAMENT = 1_000;
const MAX_VIEWER_TAGS = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const MAX_RATE_LIMIT_KEYS = 10_000;

export class SpectatorPresenceStore {
  private pingViewers = new Map<string, Map<string, PingViewerEntry>>();
  private sseViewers = new Map<string, Map<string, SseViewerEntry>>();
  private lastBroadcastKey = new Map<string, string>();
  private rateLimits = new Map<string, { count: number; resetAt: number }>();

  private pruneExpired(tournamentId: string, now = Date.now()): void {
    const pings = this.pingViewers.get(tournamentId);
    if (!pings) return;
    for (const [viewerId, entry] of pings.entries()) {
      if (now - entry.lastSeenAt > PING_TTL_MS) {
        pings.delete(viewerId);
      }
    }
    if (pings.size === 0) {
      this.pingViewers.delete(tournamentId);
    }
  }

  getSnapshot(tournamentId: string): SpectatorPresenceSnapshot {
    this.pruneExpired(tournamentId);

    const combined = new Map<string, { name?: string; unit?: string }>();
    const pings = this.pingViewers.get(tournamentId);
    if (pings) {
      for (const [viewerId, entry] of pings.entries()) {
        combined.set(viewerId, { name: entry.name, unit: entry.unit });
      }
    }

    const sseMap = this.sseViewers.get(tournamentId);
    if (sseMap) {
      for (const [viewerId, entry] of sseMap.entries()) {
        const existing = combined.get(viewerId);
        combined.set(viewerId, {
          name: entry.name ?? existing?.name,
          unit: entry.unit ?? existing?.unit,
        });
      }
    }

    const viewers: SpectatorTag[] = [];
    const seenLabels = new Set<string>();
    for (const entry of combined.values()) {
      const label = entry.unit || entry.name;
      if (!label || seenLabels.has(label)) continue;
      seenLabels.add(label);
      viewers.push({ label });
      if (viewers.length >= MAX_VIEWER_TAGS) break;
    }

    return {
      count: combined.size,
      viewers,
    };
  }

  private emitIfChanged(tournamentId: string): SpectatorPresenceSnapshot {
    const snapshot = this.getSnapshot(tournamentId);
    const key = JSON.stringify(snapshot);
    if (this.lastBroadcastKey.get(tournamentId) !== key) {
      this.lastBroadcastKey.set(tournamentId, key);
      broadcastSpectatorPresence(tournamentId, snapshot);
    }
    return snapshot;
  }

  recordPing(
    tournamentId: string,
    viewerId: string | undefined,
    profile: { name?: string; unit?: string }
  ): SpectatorPresenceSnapshot {
    this.pruneExpired(tournamentId);
    let pings = this.pingViewers.get(tournamentId);
    if (!pings) {
      pings = new Map();
      this.pingViewers.set(tournamentId, pings);
    }

    const id = viewerId || `anon-${randomUUID()}`;
    if (!pings.has(id) && pings.size >= MAX_VIEWERS_PER_TOURNAMENT) {
      // Drop oldest entry to cap memory usage
      const oldestKey = pings.keys().next().value;
      if (oldestKey) pings.delete(oldestKey);
    }

    pings.set(id, {
      name: profile.name,
      unit: profile.unit,
      lastSeenAt: Date.now(),
    });

    return this.emitIfChanged(tournamentId);
  }

  registerStreamViewer(
    tournamentId: string,
    viewerId: string | undefined,
    profile: { name?: string; unit?: string }
  ): () => void {
    let sseMap = this.sseViewers.get(tournamentId);
    if (!sseMap) {
      sseMap = new Map();
      this.sseViewers.set(tournamentId, sseMap);
    }

    const key = viewerId || `sse-${randomUUID()}`;
    const connectionId = randomUUID();
    if (!sseMap.has(key) && sseMap.size >= MAX_VIEWERS_PER_TOURNAMENT) {
      const oldestKey = sseMap.keys().next().value;
      if (oldestKey) sseMap.delete(oldestKey);
    }

    sseMap.set(key, {
      connectionId,
      name: profile.name,
      unit: profile.unit,
    });
    this.emitIfChanged(tournamentId);

    let removed = false;
    return () => {
      if (removed) return;
      removed = true;
      const currentMap = this.sseViewers.get(tournamentId);
      const currentEntry = currentMap?.get(key);
      if (currentMap && currentEntry?.connectionId === connectionId) {
        currentMap.delete(key);
        if (currentMap.size === 0) {
          this.sseViewers.delete(tournamentId);
        }
      }
      this.emitIfChanged(tournamentId);
    };
  }

  allowPing(ipKey: string, now = Date.now()): boolean {
    if (this.rateLimits.size > MAX_RATE_LIMIT_KEYS) {
      for (const [key, entry] of this.rateLimits.entries()) {
        if (now >= entry.resetAt) this.rateLimits.delete(key);
      }
    }

    const existing = this.rateLimits.get(ipKey);
    if (!existing || now >= existing.resetAt) {
      this.rateLimits.set(ipKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
      return true;
    }

    if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
      return false;
    }

    existing.count += 1;
    return true;
  }

  reset(): void {
    this.pingViewers.clear();
    this.sseViewers.clear();
    this.lastBroadcastKey.clear();
    this.rateLimits.clear();
  }
}

export const spectatorPresence = new SpectatorPresenceStore();
