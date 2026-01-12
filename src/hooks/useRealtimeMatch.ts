import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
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

export function useRealtimeMatch({ matchId, pointsToWin = 11, setsToWin = 3 }: UseRealtimeMatchProps) {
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

  // Calculate derived state
  const isDeuce = state.player1Score >= (pointsToWin - 1) && 
                  state.player2Score >= (pointsToWin - 1);

  // Fetch initial data
  const fetchMatchData = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }));

      // Fetch match with player info
      const { data: matchData, error: matchError } = await supabase
        .from('matches')
        .select(`
          *,
          player1:participants!matches_player1_id_fkey(id, name),
          player2:participants!matches_player2_id_fkey(id, name)
        `)
        .eq('id', matchId)
        .single();

      if (matchError) throw matchError;

      // Fetch sets
      const { data: setsData, error: setsError } = await supabase
        .from('match_sets')
        .select('*')
        .eq('match_id', matchId)
        .order('set_number', { ascending: true });

      if (setsError) throw setsError;

      // Fetch points
      const { data: pointsData, error: pointsError } = await supabase
        .from('match_points')
        .select('*')
        .eq('match_id', matchId)
        .order('timestamp', { ascending: true });

      if (pointsError) throw pointsError;

      // Calculate current scores
      const currentSet = setsData?.find(s => !s.winner_id) || null;
      const player1Sets = setsData?.filter(s => s.winner_id === 'player1').length || 0;
      const player2Sets = setsData?.filter(s => s.winner_id === 'player2').length || 0;

      if (matchData.actual_start_time) {
        matchStartTimeRef.current = new Date(matchData.actual_start_time).getTime();
      }

      setState({
        match: matchData,
        sets: setsData || [],
        points: pointsData || [],
        player1: matchData.player1 as PlayerInfo | null,
        player2: matchData.player2 as PlayerInfo | null,
        currentSet,
        player1Score: currentSet?.player1_score || 0,
        player2Score: currentSet?.player2_score || 0,
        player1Sets,
        player2Sets,
        isLoading: false,
        error: null,
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to load match';
      setState(prev => ({ ...prev, isLoading: false, error: errorMessage }));
    }
  }, [matchId]);

  // Set up real-time subscriptions
  useEffect(() => {
    fetchMatchData();

    // Subscribe to match changes
    const matchChannel = supabase
      .channel(`match-${matchId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `id=eq.${matchId}`,
        },
        (payload) => {
          console.log('Match update:', payload);
          if (payload.eventType === 'UPDATE') {
            setState(prev => ({
              ...prev,
              match: payload.new as MatchData,
            }));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_sets',
          filter: `match_id=eq.${matchId}`,
        },
        (payload) => {
          console.log('Set update:', payload);
          if (payload.eventType === 'INSERT') {
            setState(prev => {
              const newSets = [...prev.sets, payload.new as SetData];
              const currentSet = newSets.find(s => !s.winner_id) || null;
              return {
                ...prev,
                sets: newSets,
                currentSet,
                player1Score: currentSet?.player1_score || 0,
                player2Score: currentSet?.player2_score || 0,
              };
            });
          } else if (payload.eventType === 'UPDATE') {
            setState(prev => {
              const newSets = prev.sets.map(s => 
                s.id === (payload.new as SetData).id ? payload.new as SetData : s
              );
              const currentSet = newSets.find(s => !s.winner_id) || null;
              const player1Sets = newSets.filter(s => s.winner_id === 'player1').length;
              const player2Sets = newSets.filter(s => s.winner_id === 'player2').length;
              return {
                ...prev,
                sets: newSets,
                currentSet,
                player1Score: currentSet?.player1_score || 0,
                player2Score: currentSet?.player2_score || 0,
                player1Sets,
                player2Sets,
              };
            });
          } else if (payload.eventType === 'DELETE') {
            setState(prev => {
              const newSets = prev.sets.filter(s => s.id !== (payload.old as SetData).id);
              const currentSet = newSets.find(s => !s.winner_id) || null;
              return {
                ...prev,
                sets: newSets,
                currentSet,
                player1Score: currentSet?.player1_score || 0,
                player2Score: currentSet?.player2_score || 0,
              };
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_points',
          filter: `match_id=eq.${matchId}`,
        },
        (payload) => {
          console.log('Point update:', payload);
          if (payload.eventType === 'INSERT') {
            setState(prev => ({
              ...prev,
              points: [...prev.points, payload.new as PointData],
            }));
          } else if (payload.eventType === 'DELETE') {
            setState(prev => ({
              ...prev,
              points: prev.points.filter(p => p.id !== (payload.old as PointData).id),
            }));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(matchChannel);
    };
  }, [matchId, fetchMatchData]);

  // Match control functions
  const startMatch = useCallback(async () => {
    try {
      const { error } = await supabase.rpc('start_match', { p_match_id: matchId });
      if (error) throw error;
      matchStartTimeRef.current = Date.now();
      toast({ title: 'Match Started', description: 'The match has begun!' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to start match';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  }, [matchId, toast]);

  const pauseMatch = useCallback(async () => {
    try {
      const { error } = await supabase.rpc('toggle_match_pause', { p_match_id: matchId });
      if (error) throw error;
      toast({ title: 'Match Paused' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to pause match';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  }, [matchId, toast]);

  const resumeMatch = useCallback(async () => {
    try {
      const { error } = await supabase.rpc('toggle_match_pause', { p_match_id: matchId });
      if (error) throw error;
      toast({ title: 'Match Resumed' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to resume match';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  }, [matchId, toast]);

  const addPoint = useCallback(async (player: 'player1' | 'player2') => {
    try {
      const { data, error } = await supabase.rpc('record_point', {
        p_match_id: matchId,
        p_scorer: player,
        p_points_to_win: pointsToWin,
        p_sets_to_win: setsToWin,
      });
      
      if (error) throw error;

      const result = data?.[0];
      if (result?.set_completed) {
        const winnerName = player === 'player1' ? state.player1?.name : state.player2?.name;
        toast({
          title: 'Set Complete!',
          description: `${winnerName || 'Player'} wins the set!`,
        });
      }
      if (result?.match_completed) {
        const winnerName = player === 'player1' ? state.player1?.name : state.player2?.name;
        toast({
          title: '🏆 Match Complete!',
          description: `${winnerName || 'Player'} wins the match!`,
        });
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to record point';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  }, [matchId, pointsToWin, setsToWin, state.player1, state.player2, toast]);

  const undoLastPoint = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('undo_last_point', { p_match_id: matchId });
      if (error) throw error;
      
      const result = data?.[0];
      if (result?.success) {
        toast({ title: 'Point Undone' });
      } else {
        toast({ title: 'Nothing to undo', variant: 'destructive' });
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to undo point';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  }, [matchId, toast]);

  const endMatch = useCallback(async () => {
    try {
      const { error } = await supabase
        .from('matches')
        .update({ 
          status: 'completed', 
          end_time: new Date().toISOString(),
          winner_id: state.player1Sets > state.player2Sets ? 'player1' : 'player2'
        })
        .eq('id', matchId);
      
      if (error) throw error;
      toast({ title: 'Match Ended' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to end match';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  }, [matchId, state.player1Sets, state.player2Sets, toast]);

  const getMatchDuration = useCallback(() => {
    if (!matchStartTimeRef.current) return 0;
    const endTime = state.match?.end_time 
      ? new Date(state.match.end_time).getTime() 
      : Date.now();
    return Math.round((endTime - matchStartTimeRef.current) / 1000);
  }, [state.match?.end_time]);

  const getWinner = useCallback(() => {
    if (state.match?.status !== 'completed') return null;
    if (state.player1Sets >= setsToWin) return state.player1;
    if (state.player2Sets >= setsToWin) return state.player2;
    return state.player1Sets > state.player2Sets ? state.player1 : state.player2;
  }, [state.match?.status, state.player1, state.player2, state.player1Sets, state.player2Sets, setsToWin]);

  // Convert to LiveMatchState format for compatibility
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
    pointsToWin,
    setsToWin,
    setHistory: state.sets
      .filter(s => s.winner_id)
      .map(s => ({
        setNumber: s.set_number,
        player1Score: s.player1_score,
        player2Score: s.player2_score,
        winnerId: s.winner_id as 'player1' | 'player2',
        duration: s.duration_seconds || 0,
        pointEvents: state.points
          .filter(p => p.set_id === s.id)
          .map(p => ({
            id: p.id,
            timestamp: new Date(p.timestamp).getTime(),
            scorer: p.scorer as 'player1' | 'player2',
            player1Score: p.player1_score_after,
            player2Score: p.player2_score_after,
            setNumber: s.set_number,
            isDeuce: p.is_deuce,
          })),
      })),
    pointHistory: state.points.map(p => {
      const set = state.sets.find(s => s.id === p.set_id);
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
    endTime: state.match?.end_time 
      ? new Date(state.match.end_time).getTime() 
      : undefined,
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
    refetch: fetchMatchData,
  };
}
