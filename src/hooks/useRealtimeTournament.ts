import { useEffect, useState, useCallback } from 'react';
import { apiFetch, AuthenticatedEventSource, openAuthenticatedEventSource } from '@/lib/apiClient';
import { DbMatch, DbMatchSet, DbTournament } from '@/types/database';

interface TournamentWithMatches extends DbTournament {
  matches: (DbMatch & {
    player1?: { id: string; name: string } | null;
    player2?: { id: string; name: string } | null;
    sets: DbMatchSet[];
  })[];
}

interface UseRealtimeTournamentProps {
  tournamentId: string;
}

export function useRealtimeTournament({ tournamentId }: UseRealtimeTournamentProps) {
  const [tournament, setTournament] = useState<TournamentWithMatches | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTournament = useCallback(
    async (showSpinner = false) => {
      if (!tournamentId) return;
      try {
        if (showSpinner) setIsLoading(true);
        setError(null);

        const data = await apiFetch<TournamentWithMatches>(
          `/api/tournaments/${tournamentId}/details`
        );
        setTournament(data);
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load tournament';
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    },
    [tournamentId]
  );

  useEffect(() => {
    if (!tournamentId) return;
    fetchTournament(true);

    let eventSource: AuthenticatedEventSource | null = null;
    let isCancelled = false;

    openAuthenticatedEventSource(`/api/events/tournaments/${tournamentId}`).then((es) => {
      if (!es || isCancelled) {
        es?.close();
        return;
      }
      eventSource = es;
      es.addEventListener('update', () => {
        fetchTournament(false);
      });
    });

    const pollInterval = setInterval(() => {
      fetchTournament(false);
    }, 10_000);

    return () => {
      isCancelled = true;
      eventSource?.close();
      clearInterval(pollInterval);
    };
  }, [tournamentId, fetchTournament]);

  const liveMatches = tournament?.matches.filter((m) => m.status === 'in_progress') || [];
  const completedMatches = tournament?.matches.filter((m) => m.status === 'completed') || [];
  const upcomingMatches = tournament?.matches.filter((m) => m.status === 'scheduled') || [];

  const calculateStandings = () => {
    if (!tournament) return [];

    const playerStats: Record<
      string,
      {
        id: string;
        name: string;
        matchesPlayed: number;
        matchesWon: number;
        setsWon: number;
        setsLost: number;
        pointsWon: number;
        pointsLost: number;
      }
    > = {};

    tournament.matches.forEach((match) => {
      if (match.status !== 'completed') return;

      const player1 = match.player1;
      const player2 = match.player2;
      if (!player1 || !player2) return;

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

      playerStats[player1.id].matchesPlayed++;
      playerStats[player2.id].matchesPlayed++;

      if (match.winner_id === 'player1') {
        playerStats[player1.id].matchesWon++;
      } else if (match.winner_id === 'player2') {
        playerStats[player2.id].matchesWon++;
      }

      match.sets.forEach((set) => {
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
      if (b.matchesWon !== a.matchesWon) return b.matchesWon - a.matchesWon;
      const aSetDiff = a.setsWon - a.setsLost;
      const bSetDiff = b.setsWon - b.setsLost;
      if (bSetDiff !== aSetDiff) return bSetDiff - aSetDiff;
      return b.pointsWon - b.pointsLost - (a.pointsWon - a.pointsLost);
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
    refetch: () => fetchTournament(false),
  };
}
