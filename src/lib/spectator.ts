export const SPECTATOR_PROFILE_STORAGE_KEY = 'tennisontable_spectator_profile';
export const SPECTATOR_VIEWER_ID_STORAGE_KEY = 'tennisontable_spectator_viewer_id';
export const SPECTATOR_FIELD_MAX_LENGTH = 32;

export interface SpectatorProfile {
  name?: string;
  unit?: string;
}

export type StreamKind = 'hls' | 'mjpeg' | 'youtube' | 'embed' | 'invalid';

export interface ParsedStreamSource {
  kind: StreamKind;
  src: string | null;
}

export function sanitizeSpectatorField(value: string): string {
  // Strip control characters and angle brackets; keep plain text only
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, SPECTATOR_FIELD_MAX_LENGTH);
}

export function loadSpectatorProfile(): SpectatorProfile {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SPECTATOR_PROFILE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const candidate = parsed as Record<string, unknown>;
    const name =
      typeof candidate.name === 'string' ? sanitizeSpectatorField(candidate.name) : '';
    const unit =
      typeof candidate.unit === 'string' ? sanitizeSpectatorField(candidate.unit) : '';
    return {
      ...(name ? { name } : {}),
      ...(unit ? { unit } : {}),
    };
  } catch {
    return {};
  }
}

export function saveSpectatorProfile(profile: SpectatorProfile): SpectatorProfile {
  const cleaned: SpectatorProfile = {};
  const name = profile.name ? sanitizeSpectatorField(profile.name) : '';
  const unit = profile.unit ? sanitizeSpectatorField(profile.unit) : '';
  if (name) cleaned.name = name;
  if (unit) cleaned.unit = unit;

  if (typeof window !== 'undefined') {
    try {
      if (!cleaned.name && !cleaned.unit) {
        window.localStorage.removeItem(SPECTATOR_PROFILE_STORAGE_KEY);
      } else {
        window.localStorage.setItem(SPECTATOR_PROFILE_STORAGE_KEY, JSON.stringify(cleaned));
      }
    } catch {
      // ignore storage quota errors
    }
  }
  return cleaned;
}

export function clearSpectatorProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SPECTATOR_PROFILE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getOrCreateSpectatorViewerId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = window.sessionStorage.getItem(SPECTATOR_VIEWER_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(SPECTATOR_VIEWER_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `v_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function formatSpectatorBadge(profile: SpectatorProfile): string | null {
  const parts: string[] = [];
  if (profile.unit) {
    parts.push(profile.unit.toLowerCase().startsWith('flat ') ? profile.unit : `Flat ${profile.unit}`);
  }
  if (profile.name) {
    parts.push(profile.name);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function isSafeHttpUrl(rawUrl: string): URL | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    if (parsed.username || parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/watch') {
      const id = url.searchParams.get('v');
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && (parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'shorts')) {
      return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
    }
  }
  return null;
}

function extractTwitchChannel(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'twitch.tv') return null;
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length === 1 && /^[a-zA-Z0-9_]{3,25}$/.test(segments[0])) {
    return segments[0];
  }
  return null;
}

export function parseStreamSource(rawUrl: string | null | undefined): ParsedStreamSource {
  if (!rawUrl || !rawUrl.trim()) {
    return { kind: 'invalid', src: null };
  }

  const parsed = isSafeHttpUrl(rawUrl);
  if (!parsed) {
    return { kind: 'invalid', src: null };
  }

  const lowerPath = parsed.pathname.toLowerCase();

  if (lowerPath.endsWith('.m3u8') || lowerPath.includes('.m3u8')) {
    return { kind: 'hls', src: parsed.toString() };
  }

  const youtubeId = extractYouTubeVideoId(parsed);
  if (youtubeId) {
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${youtubeId}?autoplay=1&mute=1&rel=0`,
    };
  }

  const twitchChannel = extractTwitchChannel(parsed);
  if (twitchChannel) {
    const parentHost =
      typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'localhost';
    return {
      kind: 'embed',
      src: `https://player.twitch.tv/?channel=${encodeURIComponent(twitchChannel)}&parent=${encodeURIComponent(parentHost)}&muted=true`,
    };
  }

  if (
    lowerPath.endsWith('.mjpeg') ||
    lowerPath.endsWith('.mjpg') ||
    /\/(stream|mjpeg|mjpg|video|cam)(\/|$)/i.test(lowerPath) ||
    parsed.port === '81'
  ) {
    return { kind: 'mjpeg', src: parsed.toString() };
  }

  return { kind: 'embed', src: parsed.toString() };
}
