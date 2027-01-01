import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SPECTATOR_PROFILE_STORAGE_KEY,
  clearSpectatorProfile,
  formatSpectatorBadge,
  loadSpectatorProfile,
  parseStreamSource,
  sanitizeSpectatorField,
  saveSpectatorProfile,
} from './spectator';
import { buildPublicStreamUrl } from './publicApi';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  vi.stubGlobal('window', {
    localStorage: storage,
    location: { hostname: 'localhost' },
  });
  return store;
}

describe('spectator utilities', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects HLS, YouTube, MJPEG, and generic embed stream URLs safely', () => {
    expect(parseStreamSource('https://stream.example.com/room/index.m3u8')).toEqual({
      kind: 'hls',
      src: 'https://stream.example.com/room/index.m3u8',
    });

    expect(parseStreamSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      kind: 'youtube',
      src: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&rel=0',
    });

    expect(parseStreamSource('https://youtu.be/dQw4w9WgXcQ')).toEqual({
      kind: 'youtube',
      src: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&rel=0',
    });

    expect(parseStreamSource('http://192.168.1.10:81/stream')).toEqual({
      kind: 'mjpeg',
      src: 'http://192.168.1.10:81/stream',
    });

    expect(parseStreamSource('https://cam.example.com/live.mjpg')).toEqual({
      kind: 'mjpeg',
      src: 'https://cam.example.com/live.mjpg',
    });

    expect(parseStreamSource('https://player.example.com/room')).toEqual({
      kind: 'embed',
      src: 'https://player.example.com/room',
    });
  });

  it('rejects unsafe stream URL schemes and embedded credentials', () => {
    expect(parseStreamSource('javascript:alert(1)').kind).toBe('invalid');
    expect(parseStreamSource('data:text/html,<script>alert(1)</script>').kind).toBe('invalid');
    expect(parseStreamSource('https://user:pass@example.com/live.m3u8').kind).toBe('invalid');
    expect(parseStreamSource('').kind).toBe('invalid');
    expect(parseStreamSource(null).kind).toBe('invalid');
  });

  it('sanitizes and formats optional spectator identity fields', () => {
    expect(sanitizeSpectatorField('  <b>B-402</b>\u0007 ')).toBe('bB-402/b');
    expect(sanitizeSpectatorField('A'.repeat(50)).length).toBe(32);

    expect(formatSpectatorBadge({ unit: 'B-402', name: 'Rahul' })).toBe('Flat B-402 · Rahul');
    expect(formatSpectatorBadge({ unit: 'Flat A-101' })).toBe('Flat A-101');
    expect(formatSpectatorBadge({ name: 'Rahul' })).toBe('Rahul');
    expect(formatSpectatorBadge({})).toBeNull();
  });

  it('persists, reloads, and clears optional spectator profile in localStorage', () => {
    const store = installMockLocalStorage();
    expect(loadSpectatorProfile()).toEqual({});

    saveSpectatorProfile({ unit: 'B-402', name: 'Rahul' });
    expect(JSON.parse(store.get(SPECTATOR_PROFILE_STORAGE_KEY) || '{}')).toEqual({
      unit: 'B-402',
      name: 'Rahul',
    });
    expect(loadSpectatorProfile()).toEqual({ unit: 'B-402', name: 'Rahul' });

    clearSpectatorProfile();
    expect(store.has(SPECTATOR_PROFILE_STORAGE_KEY)).toBe(false);
    expect(loadSpectatorProfile()).toEqual({});
  });

  it('builds unauthenticated public SSE stream URL without any auth token', () => {
    const url = new URL(
      buildPublicStreamUrl('tour-123', {
        viewerId: 'viewer_1',
        unit: 'B-402',
        name: 'Rahul',
      })
    );
    expect(url.pathname).toBe('/api/public/tournaments/tour-123/stream');
    expect(url.searchParams.get('viewerId')).toBe('viewer_1');
    expect(url.searchParams.get('unit')).toBe('B-402');
    expect(url.searchParams.get('name')).toBe('Rahul');
    expect(url.searchParams.has('token')).toBe(false);
  });
});
