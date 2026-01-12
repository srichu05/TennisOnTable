import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Tables } from '@/integrations/supabase/types';

type Tournament = Tables<'tournaments'>;
type Match = Tables<'matches'>;
type MatchSet = Tables<'match_sets'>;

interface TournamentWithMatches extends Tournament {
  matches: (Match & {
    player1?: { id: string; name: string } | null;
    player2?: { id: string; name: string } | null;
    sets: MatchSet[];
  })[];
}

interface UseRealtimeTournamentProps {
  tournamentId: string;
}

export function useRealtimeTournament({ tournamentId }: UseRealtimeTournamentProps) {
  const [tournament, setTournament] = useState<TournamentWithMatches | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTournament = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch tournament
      const { data: tournamentData, error: tournamentError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('id', tournamentId)
        .single();

      if (tournamentError) throw tournamentError;

      // Fetch matches with players and sets
      const { data: matchesData, error: matchesError } = await supabase
        .from('matches')
        .select(`
          *,
          player1:participants!matches_player1_id_fkey(id, name),
          player2:participants!matches_player2_id_fkey(id, name)
        `)
        .eq('tournament_id', tournamentId)
        .order('match_order', { ascending: true });

      if (matchesError) throw matchesError;

      // Fetch all sets for matches
      const matchIds = matchesData?.map(m => m.id) || [];
      const { data: setsData, error: setsError } = await supabase
        .from('match_sets')
        .select('*')
        .in('match_id', matchIds)
        .order('set_number', { ascending: true });

      if (setsError) throw setsError;

      // Combine data
      const matchesWithSets = matchesData?.map(match => ({
        ...match,
        sets: setsData?.filter(s => s.match_id === match.id) || [],
      })) || [];

      setTournament({
        ...tournamentData,
        matches: matchesWithSets,
      });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load tournament';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    fetchTournament();

    // Subscribe to tournament changes
    const channel = supabase
      .channel(`tournament-${tournamentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tournaments',
          filter: `id=eq.${tournamentId}`,
        },
        () => {
          console.log('Tournament update');
          fetchTournament();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          filter: `tournament_id=eq.${tournamentId}`,
        },
        () => {
          console.log('Match update in tournament');
          fetchTournament();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_sets',
        },
        (payload) => {
          // Check if this set belongs to a match in our tournament
          const matchId = (payload.new as MatchSet)?.match_id || (payload.old as MatchSet)?.match_id;
          if (tournament?.matches.some(m => m.id === matchId)) {
            console.log('Set update in tournament');
            fetchTournament();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId, fetchTournament, tournament?.matches]);

  // Computed values
  const liveMatches = tournament?.matches.filter(m => m.status === 'in_progress') || [];
  const completedMatches = tournament?.matches.filter(m => m.status === 'completed') || [];
  const upcomingMatches = tournament?.matches.filter(m => m.status === 'scheduled') || [];

  // Calculate standings
  const calculateStandings = () => {
    if (!tournament) return [];

    const playerStats: Record<string, {
      id: string;
      name: string;
      matchesPlayed: number;
      matchesWon: number;
      setsWon: number;
      setsLost: number;
      pointsWon: number;
      pointsLost: number;
    }> = {};

    tournament.matches.forEach(match => {
      if (match.status !== 'completed') return;

      const player1 = match.player1;
      const player2 = match.player2;

      if (!player1 || !player2) return;

      // Initialize if needed
      if (!playerStats[player1.id]) {
        playerStats[player1.id] = {
          id: player1.id,
          name: player1.name,
          matchesPlayed: 0,
          matchesWon: 0,
          setsWon: 0,
          setsLost: 0,
          pointsWon: 0,
          pointsLost: 0,
        };
      }
      if (!playerStats[player2.id]) {
        playerStats[player2.id] = {
          id: player2.id,
          name: player2.name,
          matchesPlayed: 0,
          matchesWon: 0,
          setsWon: 0,
          setsLost: 0,
          pointsWon: 0,
          pointsLost: 0,
        };
      }

      // Update matches played
      playerStats[player1.id].matchesPlayed++;
      playerStats[player2.id].matchesPlayed++;

      // Update match winner
      if (match.winner_id === 'player1') {
        playerStats[player1.id].matchesWon++;
      } else if (match.winner_id === 'player2') {
        playerStats[player2.id].matchesWon++;
      }

      // Update sets and points
      match.sets.forEach(set => {
        playerStats[player1.id].setsWon += set.winner_id === 'player1' ? 1 : 0;
        playerStats[player1.id].setsLost += set.winner_id === 'player2' ? 1 : 0;
        playerStats[player2.id].setsWon += set.winner_id === 'player2' ? 1 : 0;
        playerStats[player2.id].setsLost += set.winner_id === 'player1' ? 1 : 0;
        
        playerStats[player1.id].pointsWon += set.player1_score;
        playerStats[player1.id].pointsLost += set.player2_score;
        playerStats[player2.id].pointsWon += set.player2_score;
        playerStats[player2.id].pointsLost += set.player1_score;
      });
    });

    return Object.values(playerStats).sort((a, b) => {
      // Sort by matches won, then set difference, then point difference
      if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
      const aSetDiff = a.setsWon - a.setsLost;
      const bSetDiff = b.setsWon - b.setsLost;
      if (bSetDiff !== aSetDiff) return bSetDiff - aSetDiff;
      const aPointDiff = a.pointsWon - a.pointsLost;
      const bPointDiff = b.pointsWon - b.pointsLost;
      return bPointDiff - aPointDiff;
    });
  };

  return {
    tournament,
    isLoading,
    error,
    liveMatches,
    completedMatches,
    upcomingMatches,
    standings: calculateStandings(),
    refetch: fetchTournament,
  };
}
