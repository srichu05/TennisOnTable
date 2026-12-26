import { useEffect, useState, useCallback, useRef } from 'react';
import { apiFetch, AuthenticatedEventSource, openAuthenticatedEventSource } from '@/lib/apiClient';
import { useToast } from '@/hooks/use-toast';
import { handleError } from '@/lib/errorSanitizer';
import { MatchStatus } from '@/types';

interface MatchData {
  id: string;
  status: MatchStatus;
  tournament_id: string;
  player1_id: string | null;
  player2_id: string | null;
  team1_id: string | null;
  team2_id: string | null;
  actual_start_time: string | null;
  end_time: string | null;
  winner_id: string | null;
  tournament?: {
    id: string;
    name: string;
    points_per_set: number;
    number_of_sets: number;
  };
}

interface SetData {
  id: string;
  match_id: string;
  set_number: number;
  player1_score: number;
  player2_score: number;
  winner_id: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
}

interface PointData {
  id: string;
  match_id: string;
  set_id: string;
  point_number: number;
  scorer: string;
  player1_score_after: number;
  player2_score_after: number;
  is_deuce: boolean;
  timestamp: string;
}

interface PlayerInfo {
  id: string;
  name: string;
}

interface MatchDetailApiResponse extends MatchData {
  player1: PlayerInfo | null;
  player2: PlayerInfo | null;
  team1: { id: string; name: string } | null;
  team2: { id: string; name: string } | null;
  sets: SetData[];
  points: PointData[];
}

interface RealtimeMatchState {
  match: MatchData | null;
  sets: SetData[];
  points: PointData[];
  player1: PlayerInfo | null;
  player2: PlayerInfo | null;
  currentSet: SetData | null;
  player1Score: number;
  player2Score: number;
  player1Sets: number;
  player2Sets: number;
  isLoading: boolean;
  error: string | null;
}

interface UseRealtimeMatchProps {
  matchId: string;
  pointsToWin?: number;
  setsToWin?: number;
}

export function useRealtimeMatch({
  matchId,
  pointsToWin = 11,
  setsToWin = 3,
}: UseRealtimeMatchProps) {
  const { toast } = useToast();
  const [state, setState] = useState<RealtimeMatchState>({
    match: null,
    sets: [],
    points: [],
    player1: null,
    player2: null,
    currentSet: null,
    player1Score: 0,
    player2Score: 0,
    player1Sets: 0,
    player2Sets: 0,
    isLoading: true,
    error: null,
  });

  const matchStartTimeRef = useRef<number | null>(null);

  const effectivePointsToWin = state.match?.tournament?.points_per_set ?? pointsToWin;
  const effectiveSetsToWin = state.match?.tournament?.number_of_sets
    ? Math.ceil(state.match.tournament.number_of_sets / 2)
    : setsToWin;

  const isDeuce =
    state.player1Score >= effectivePointsToWin - 1 &&
    state.player2Score >= effectivePointsToWin - 1;

  const fetchMatchData = useCallback(
    async (showSpinner = false) => {
      if (!matchId) return;
      try {
        if (showSpinner) {
          setState((prev) => ({ ...prev, isLoading: true, error: null }));
        }

        const matchData = await apiFetch<MatchDetailApiResponse>(`/api/matches/${matchId}`);

        const setsData = matchData.sets || [];
        const pointsData = matchData.points || [];
        const currentSet = setsData.find((s) => !s.winner_id) || null;
        const player1Sets = setsData.filter((s) => s.winner_id === 'player1').length;
        const player2Sets = setsData.filter((s) => s.winner_id === 'player2').length;

        if (matchData.actual_start_time) {
          matchStartTimeRef.current = new Date(matchData.actual_start_time).getTime();
        }

        const p1 = matchData.player1 || (matchData.team1 ? { id: matchData.team1.id, name: matchData.team1.name } : null);
        const p2 = matchData.player2 || (matchData.team2 ? { id: matchData.team2.id, name: matchData.team2.name } : null);

        setState({
          match: matchData,
          sets: setsData,
          points: pointsData,
          player1: p1,
          player2: p2,
          currentSet,
          player1Score: currentSet?.player1_score || 0,
          player2Score: currentSet?.player2_score || 0,
          player1Sets,
          player2Sets,
          isLoading: false,
          error: null,
        });
      } catch (error: unknown) {
        const safeMessage = handleError(error, 'fetchMatchData');
        setState((prev) => ({ ...prev, isLoading: false, error: safeMessage }));
      }
    },
    [matchId]
  );

  useEffect(() => {
    if (!matchId) return;
    fetchMatchData(true);

    let eventSource: AuthenticatedEventSource | null = null;
    let isCancelled = false;

    openAuthenticatedEventSource(`/api/events/matches/${matchId}`).then((es) => {
      if (!es || isCancelled) {
        es?.close();
        return;
      }
      eventSource = es;
      es.addEventListener('update', () => {
        fetchMatchData(false);
      });
    });

    const pollInterval = setInterval(() => {
      fetchMatchData(false);
    }, 4000);

    return () => {
      isCancelled = true;
      eventSource?.close();
      clearInterval(pollInterval);
    };
  }, [matchId, fetchMatchData]);

  const startMatch = useCallback(async () => {
    try {
      await apiFetch(`/api/matches/${matchId}/start`, { method: 'POST' });
      matchStartTimeRef.current = Date.now();
      await fetchMatchData(false);
      toast({ title: 'Match Started', description: 'The match has begun!' });
    } catch (error: unknown) {
      const safeMessage = handleError(error, 'startMatch');
      toast({ title: 'Error', description: safeMessage, variant: 'destructive' });
    }
  }, [matchId, fetchMatchData, toast]);

  const pauseMatch = useCallback(async () => {
    try {
      await apiFetch(`/api/matches/${matchId}/pause`, { method: 'POST' });
      await fetchMatchData(false);
      toast({ title: 'Match Paused' });
    } catch (error: unknown) {
      const safeMessage = handleError(error, 'pauseMatch');
      toast({ title: 'Error', description: safeMessage, variant: 'destructive' });
    }
  }, [matchId, fetchMatchData, toast]);

  const resumeMatch = useCallback(async () => {
    try {
      await apiFetch(`/api/matches/${matchId}/pause`, { method: 'POST' });
      await fetchMatchData(false);
      toast({ title: 'Match Resumed' });
    } catch (error: unknown) {
      const safeMessage = handleError(error, 'resumeMatch');
      toast({ title: 'Error', description: safeMessage, variant: 'destructive' });
    }
  }, [matchId, fetchMatchData, toast]);

  const addPoint = useCallback(
    async (player: 'player1' | 'player2') => {
      try {
        const result = await apiFetch<{
          match_status: MatchStatus;
          set_completed: boolean;
          match_completed: boolean;
        }>(`/api/matches/${matchId}/points`, {
          method: 'POST',
          body: {
            scorer: player,
            idempotency_key: crypto.randomUUID(),
            pointsToWin: effectivePointsToWin,
            setsToWin: effectiveSetsToWin,
          },
        });

        await fetchMatchData(false);

        if (result.set_completed) {
          const winnerName = player === 'player1' ? state.player1?.name : state.player2?.name;
          toast({
            title: 'Set Complete!',
            description: `${winnerName || 'Player'} wins the set!`,
          });
        }
        if (result.match_completed) {
          const winnerName = player === 'player1' ? state.player1?.name : state.player2?.name;
          toast({
            title: '🏆 Match Complete!',
            description: `${winnerName || 'Player'} wins the match!`,
          });
        }
      } catch (error: unknown) {
        const safeMessage = handleError(error, 'addPoint');
        toast({ title: 'Error', description: safeMessage, variant: 'destructive' });
      }
    },
    [
      matchId,
      effectivePointsToWin,
      effectiveSetsToWin,
      state.player1,
      state.player2,
      fetchMatchData,
      toast,
    ]
  );

  const undoLastPoint = useCallback(async () => {
    try {
      const result = await apiFetch<{ success: boolean }>(`/api/matches/${matchId}/undo`, {
        method: 'POST',
        body: { idempotency_key: crypto.randomUUID() },
      });
      await fetchMatchData(false);
      if (result.success) {
        toast({ title: 'Point Undone' });
      } else {
        toast({ title: 'Nothing to undo', variant: 'destructive' });
      }
    } catch (error: unknown) {
      const safeMessage = handleError(error, 'undoLastPoint');
      toast({ title: 'Error', description: safeMessage, variant: 'destructive' });
    }
  }, [matchId, fetchMatchData, toast]);

  const endMatch = useCallback(async () => {
    try {
      await apiFetch(`/api/matches/${matchId}/end`, {
        method: 'POST',
        body: {
          winner_id: state.player1Sets >= state.player2Sets ? 'player1' : 'player2',
        },
      });
      await fetchMatchData(false);
      toast({ title: 'Match Ended' });
    } catch (error: unknown) {
      const safeMessage = handleError(error, 'endMatch');
      toast({ title: 'Error', description: safeMessage, variant: 'destructive' });
    }
  }, [matchId, state.player1Sets, state.player2Sets, fetchMatchData, toast]);

  const getMatchDuration = useCallback(() => {
    if (!matchStartTimeRef.current) return 0;
    const endTime = state.match?.end_time
      ? new Date(state.match.end_time).getTime()
      : Date.now();
    return Math.round((endTime - matchStartTimeRef.current) / 1000);
  }, [state.match?.end_time]);

  const getWinner = useCallback(() => {
    if (state.match?.status !== 'completed') return null;
    if (state.player1Sets >= effectiveSetsToWin) return state.player1;
    if (state.player2Sets >= effectiveSetsToWin) return state.player2;
    return state.player1Sets > state.player2Sets ? state.player1 : state.player2;
  }, [
    state.match?.status,
    state.player1,
    state.player2,
    state.player1Sets,
    state.player2Sets,
    effectiveSetsToWin,
  ]);

  const matchState = {
    id: matchId,
    status: (state.match?.status || 'scheduled') as MatchStatus,
    player1: {
      id: state.player1?.id || 'p1',
      name: state.player1?.name || 'Player 1',
      score: state.player1Score,
      sets: state.player1Sets,
    },
    player2: {
      id: state.player2?.id || 'p2',
      name: state.player2?.name || 'Player 2',
      score: state.player2Score,
      sets: state.player2Sets,
    },
    currentSet: state.currentSet?.set_number || 1,
    pointsToWin: effectivePointsToWin as 11 | 21,
    setsToWin: effectiveSetsToWin,
    setHistory: state.sets
      .filter((s) => s.winner_id)
      .map((s) => ({
        setNumber: s.set_number,
        player1Score: s.player1_score,
        player2Score: s.player2_score,
        winnerId: s.winner_id as 'player1' | 'player2',
        duration: s.duration_seconds || 0,
        pointEvents: state.points
          .filter((p) => p.set_id === s.id)
          .map((p) => ({
            id: p.id,
            timestamp: new Date(p.timestamp).getTime(),
            scorer: p.scorer as 'player1' | 'player2',
            player1Score: p.player1_score_after,
            player2Score: p.player2_score_after,
            setNumber: s.set_number,
            isDeuce: p.is_deuce,
          })),
      })),
    pointHistory: state.points.map((p) => {
      const set = state.sets.find((s) => s.id === p.set_id);
      return {
        id: p.id,
        timestamp: new Date(p.timestamp).getTime(),
        scorer: p.scorer as 'player1' | 'player2',
        player1Score: p.player1_score_after,
        player2Score: p.player2_score_after,
        setNumber: set?.set_number || 1,
        isDeuce: p.is_deuce,
      };
    }),
    startTime: state.match?.actual_start_time
      ? new Date(state.match.actual_start_time).getTime()
      : undefined,
    endTime: state.match?.end_time ? new Date(state.match.end_time).getTime() : undefined,
  };

  return {
    matchState,
    isDeuce,
    isLoading: state.isLoading,
    error: state.error,
    startMatch,
    pauseMatch,
    resumeMatch,
    addPoint,
    undoLastPoint,
    endMatch,
    getMatchDuration,
    getWinner,
    refetch: () => fetchMatchData(false),
  };
}
