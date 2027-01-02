import { useQuery } from '@tanstack/react-query';
import { apiFetch, getApiBaseUrl } from '@/lib/apiClient';

export type TitlePlacement =
  | 'CHAMPION'
  | 'RUNNER_UP'
  | 'SECOND_RUNNER_UP'
  | 'SEMI_FINALIST';

export interface PlayerTitle {
  tournamentId?: string;
  tournamentNumber?: number;
  tournamentShortName?: string;
  tournamentName: string;
  event: string;
  placement: TitlePlacement;
  partnerName?: string;
}

export interface TournamentPlayedSummary {
  tournamentId: string;
  tournamentNumber: number | null;
  slug: string | null;
  name: string;
  shortName: string;
  startDate: string;
  events: string[];
}

export interface TournamentPerformanceSummary {
  tournamentId: string;
  tournamentNumber: number | null;
  shortName: string;
  played: number;
  wins: number;
  losses: number;
  walkoverWins: number;
  walkoverLosses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  eloStart: number | null;
  eloEnd: number | null;
  eloNetDelta: number;
  titles: PlayerTitle[];
}

export interface StageSplitBucket {
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  setWinRate: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
}

export interface HeadToHeadRow {
  opponentId: string;
  opponentName: string;
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  pointDiff: number;
  lastPlayed: string;
}

export interface PartnerSynergyRow {
  partnerId: string;
  partnerName: string;
  events: string[];
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  setsWon: number;
  setsLost: number;
  pointDiff: number;
}

export interface PlayerAnalyticsResponse {
  profile: {
    id: string;
    name: string;
    flat: string | null;
    ageCategories: string[];
    skillTier: string | null;
    eloRating: number;
    peakElo: number;
    rallyBestShots: number | null;
    titles: PlayerTitle[];
    isCurrentUser: boolean;
    email?: string | null;
  };
  tournamentsPlayed: TournamentPlayedSummary[];
  tournamentSummaries: TournamentPerformanceSummary[];
  availableEvents: string[];
  availableTournaments: Array<{
    id: string;
    name: string;
    shortName: string;
    tournamentNumber: number | null;
  }>;
  overview: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    walkoverWins: number;
    walkoverLosses: number;
    winRate: number;
    setsWon: number;
    setsLost: number;
    setWinRate: number;
    pointsFor: number;
    pointsAgainst: number;
    pointDiff: number;
    pointWinRate: number;
    avgPointMarginPerSet: number;
    currentStreak: { type: 'W' | 'L'; count: number };
    longestWinStreak: number;
    recentForm: Array<{
      matchId: string;
      result: 'W' | 'L';
      opponentLabel: string;
      event: string;
      scoreline: string;
      tournamentNumber: number | null;
      isWalkover: boolean;
    }>;
  };
  eloProgression: Array<{
    matchIndex: number;
    matchId: string;
    date: string;
    tournamentId: string;
    tournamentNumber: number | null;
    tournamentShortName: string;
    event: string;
    stage: string;
    opponentLabel: string;
    result: 'W' | 'L';
    ratingBefore: number;
    ratingAfter: number;
    delta: number;
  }>;
  categoryBreakdown: Array<{
    event: string;
    format: string;
    played: number;
    wins: number;
    losses: number;
    winRate: number;
    setsWon: number;
    setsLost: number;
    pointsFor: number;
    pointsAgainst: number;
    pointDiff: number;
  }>;
  stageSplit: {
    group: StageSplitBucket;
    knockout: StageSplitBucket;
  };
  clutchMetrics: {
    deuceSetsPlayed: number;
    deuceSetsWon: number;
    deuceWinRate: number;
    decidingSetsPlayed: number;
    decidingSetsWon: number;
    decidingSetWinRate: number;
    comebackWins: number;
    trailedAfterSet1Count: number;
    comebackRate: number;
    straightSetWins: number;
    closeMatchesRecord: { wins: number; losses: number; record: string };
  };
  headToHead: {
    opponents: HeadToHeadRow[];
    toughestOpponent: HeadToHeadRow | null;
    bestMatchup: HeadToHeadRow | null;
  };
  partnerSynergy: PartnerSynergyRow[];
  matchHistory: Array<{
    matchId: string;
    date: string;
    tournamentId: string;
    tournamentNumber: number | null;
    tournamentShortName: string;
    tournamentName: string;
    event: string;
    format: string;
    stage: string;
    stageGroup: 'group' | 'knockout';
    partnerName?: string;
    partnerId?: string;
    opponentNames: string[];
    opponentIds: string[];
    result: 'W' | 'L';
    setsWon: number;
    setsLost: number;
    sets: [number, number][];
    isWalkover: boolean;
    eloDelta: number | null;
  }>;
}

export interface AnalyticsFilters {
  tournamentId?: string;
  event?: string;
}

function buildFilterQuery(filters: AnalyticsFilters): string {
  const params = new URLSearchParams();
  if (filters.tournamentId && filters.tournamentId !== 'all') {
    params.set('tournamentId', filters.tournamentId);
  }
  if (filters.event && filters.event !== 'all') {
    params.set('event', filters.event);
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

export function useParticipantAnalytics(
  id: string | undefined,
  filters: AnalyticsFilters = {}
) {
  const query = buildFilterQuery(filters);
  return useQuery({
    queryKey: ['participants', id, 'analytics', filters.tournamentId ?? 'all', filters.event ?? 'all'],
    queryFn: () => {
      if (!id) throw new Error('Participant ID is required');
      return apiFetch<PlayerAnalyticsResponse>(`/api/participants/${id}/analytics${query}`);
    },
    enabled: Boolean(id),
  });
}

export function useMyAnalytics(filters: AnalyticsFilters = {}) {
  const query = buildFilterQuery(filters);
  return useQuery({
    queryKey: ['participants', 'me', 'analytics', filters.tournamentId ?? 'all', filters.event ?? 'all'],
    queryFn: () => apiFetch<PlayerAnalyticsResponse>(`/api/participants/me/analytics${query}`),
    retry: false,
  });
}

export function usePublicPlayerAnalytics(
  id: string | undefined,
  filters: AnalyticsFilters = {}
) {
  const query = buildFilterQuery(filters);
  return useQuery({
    queryKey: ['public-player-analytics', id, filters.tournamentId ?? 'all', filters.event ?? 'all'],
    queryFn: async () => {
      if (!id) throw new Error('Player ID is required');
      const response = await fetch(
        `${getApiBaseUrl()}/api/public/players/${encodeURIComponent(id)}/analytics${query}`
      );
      if (!response.ok) {
        let message = `Request failed with status ${response.status}`;
        try {
          const body = await response.json();
          if (body && typeof body.error === 'string') message = body.error;
        } catch {
          // ignore
        }
        throw new Error(message);
      }
      return response.json() as Promise<PlayerAnalyticsResponse>;
    },
    enabled: Boolean(id),
  });
}
