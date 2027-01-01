import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  PublicSpectatorSnapshot,
  PublicTournamentDetailsResponse,
  buildPublicStreamUrl,
  fetchPublicTournament,
  fetchPublicTournaments,
  pingSpectatorPresence,
} from '@/lib/publicApi';
import {
  SpectatorProfile,
  getOrCreateSpectatorViewerId,
} from '@/lib/spectator';

export type PublicConnectionStatus = 'connecting' | 'live' | 'reconnecting';

export function usePublicTournaments() {
  return useQuery({
    queryKey: ['public-tournaments'],
    queryFn: fetchPublicTournaments,
    refetchInterval: 15_000,
    staleTime: 5_000,
  });
}

export function usePublicTournamentStream(
  tournamentId: string | undefined,
  profile: SpectatorProfile
) {
  const [data, setData] = useState<PublicTournamentDetailsResponse | null>(null);
  const [spectators, setSpectators] = useState<PublicSpectatorSnapshot>({
    count: 0,
    viewers: [],
  });
  const [connectionStatus, setConnectionStatus] = useState<PublicConnectionStatus>('connecting');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const viewerIdRef = useRef<string>('');
  const profileRef = useRef<SpectatorProfile>(profile);
  const didMountPingRef = useRef(false);
  profileRef.current = profile;

  const fetchLatest = useCallback(
    async (showSpinner = false) => {
      if (!tournamentId) return;
      try {
        if (showSpinner) setIsLoading(true);
        const latest = await fetchPublicTournament(tournamentId);
        setData(latest);
        setSpectators(latest.spectators);
        setError(null);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to load tournament details';
        setError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [tournamentId]
  );

  const sendPresencePing = useCallback(async () => {
    if (!tournamentId) return;
    if (!viewerIdRef.current) {
      viewerIdRef.current = getOrCreateSpectatorViewerId();
    }
    try {
      const snapshot = await pingSpectatorPresence(tournamentId, {
        viewerId: viewerIdRef.current,
        ...(profileRef.current.name ? { name: profileRef.current.name } : {}),
        ...(profileRef.current.unit ? { unit: profileRef.current.unit } : {}),
      });
      setSpectators(snapshot);
    } catch {
      // Presence ping is best-effort and must not disrupt watching
    }
  }, [tournamentId]);

  useEffect(() => {
    if (!tournamentId) return;
    viewerIdRef.current = getOrCreateSpectatorViewerId();
    void fetchLatest(true);
    void sendPresencePing();

    const pingInterval = setInterval(() => {
      void sendPresencePing();
    }, 20_000);

    return () => {
      clearInterval(pingInterval);
    };
  }, [tournamentId, fetchLatest, sendPresencePing]);

  // Re-ping immediately when the resident updates their optional unit/name
  useEffect(() => {
    if (!didMountPingRef.current) {
      didMountPingRef.current = true;
      return;
    }
    if (!tournamentId || !viewerIdRef.current) return;
    void sendPresencePing();
  }, [tournamentId, profile.name, profile.unit, sendPresencePing]);

  // SSE subscription with exponential-backoff reconnect
  useEffect(() => {
    if (!tournamentId) return;
    let isCancelled = false;
    let currentSource: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = 1_000;

    const connect = () => {
      if (isCancelled) return;
      if (!viewerIdRef.current) {
        viewerIdRef.current = getOrCreateSpectatorViewerId();
      }

      setConnectionStatus((prev) => (prev === 'live' ? 'reconnecting' : 'connecting'));

      const streamUrl = buildPublicStreamUrl(tournamentId, {
        viewerId: viewerIdRef.current,
        name: profileRef.current.name,
        unit: profileRef.current.unit,
      });

      const es = new EventSource(streamUrl);
      currentSource = es;

      es.addEventListener('connected', () => {
        if (isCancelled) return;
        retryDelay = 1_000;
        setConnectionStatus('live');
      });

      es.onopen = () => {
        if (isCancelled) return;
        retryDelay = 1_000;
        setConnectionStatus('live');
      };

      es.addEventListener('update', () => {
        if (isCancelled) return;
        void fetchLatest(false);
      });

      es.addEventListener('spectators', (event: MessageEvent<string>) => {
        if (isCancelled) return;
        try {
          const parsed = JSON.parse(event.data) as PublicSpectatorSnapshot;
          if (typeof parsed.count === 'number' && Array.isArray(parsed.viewers)) {
            setSpectators({ count: parsed.count, viewers: parsed.viewers });
          }
        } catch {
          // ignore malformed presence packet
        }
      });

      es.onerror = () => {
        if (isCancelled) return;
        es.close();
        if (currentSource === es) currentSource = null;
        setConnectionStatus('reconnecting');
        retryTimer = setTimeout(() => {
          connect();
        }, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30_000);
      };
    };

    connect();

    // Gentle fallback poll in case proxy strips SSE frames
    const safetyPoll = setInterval(() => {
      void fetchLatest(false);
    }, 15_000);

    return () => {
      isCancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      clearInterval(safetyPoll);
      currentSource?.close();
    };
  }, [tournamentId, fetchLatest]);

  return {
    data,
    tournament: data?.tournament ?? null,
    matches: data?.matches ?? [],
    liveMatches: data?.live_matches ?? [],
    upcomingMatches: data?.upcoming_matches ?? [],
    completedMatches: data?.completed_matches ?? [],
    standings: data?.standings ?? [],
    spectators,
    connectionStatus,
    isLoading,
    error,
    refetch: () => fetchLatest(false),
  };
}
