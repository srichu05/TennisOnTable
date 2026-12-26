import type { DbMatch, DbTournament } from '@/types/database';

export type TournamentStageId =
  | 'setup'
  | 'registration'
  | 'teams'
  | 'fixtures'
  | 'matches'
  | 'results';

export interface TournamentStage {
  id: TournamentStageId;
  title: string;
  description: string;
  complete: boolean;
}

interface TournamentJourneyInput {
  tournament: Pick<
    DbTournament,
    | 'id'
    | 'name'
    | 'status'
    | 'type'
    | 'current_participants'
    | 'max_participants'
    | 'start_date'
    | 'end_date'
  >;
  participants: number;
  teams: number;
  matches: Pick<DbMatch, 'id' | 'status'>[];
}

export function getTournamentStages({
  tournament,
  participants,
  teams,
  matches,
}: TournamentJourneyInput): TournamentStage[] {
  const allMatchesResolved =
    matches.length > 0 &&
    matches.every((match) => ['completed', 'cancelled'].includes(match.status));

  return [
    {
      id: 'setup',
      title: 'Tournament setup',
      description: 'Name, dates, format and match rules are set.',
      complete: Boolean(
        tournament.name &&
          tournament.start_date &&
          tournament.end_date &&
          tournament.points_per_set &&
          tournament.number_of_sets &&
          tournament.max_participants
      ),
    },
    {
      id: 'registration',
      title: 'Registration',
      description: `${tournament.current_participants} of ${tournament.max_participants} places filled.`,
      complete:
        tournament.status === 'completed' ||
        participants >= Math.min(2, tournament.max_participants),
    },
    {
      id: 'teams',
      title: 'Participants and teams',
      description:
        tournament.type === 'teams'
          ? 'Create teams and verify their members.'
          : 'Participant list is ready; team setup is not needed for this format.',
      complete: tournament.status === 'completed' || tournament.type !== 'teams' || teams > 0,
    },
    {
      id: 'fixtures',
      title: 'Fixtures and schedule',
      description: 'Generate fixtures, then assign match times and courts.',
      complete: tournament.status === 'completed' || matches.length > 0,
    },
    {
      id: 'matches',
      title: 'Live match management',
      description: 'Score each match and record its result.',
      complete: tournament.status === 'completed' || allMatchesResolved,
    },
    {
      id: 'results',
      title: 'Results and archive',
      description: 'Review final standings and keep the completed tournament archived.',
      complete: tournament.status === 'completed',
    },
  ];
}

export function getNextTournamentAction(
  tournamentId: string,
  stages: TournamentStage[],
  matches: Pick<DbMatch, 'id' | 'status'>[]
): { title: string; href: string; description: string } {
  const stage = stages.find((item) => !item.complete);
  if (!stage) {
    return {
      title: 'Tournament complete',
      href: `/tournaments/${tournamentId}`,
      description: 'Final results are available in the tournament workspace.',
    };
  }

  switch (stage.id) {
    case 'setup':
      return {
        title: 'Review tournament setup',
        href: `/tournaments/${tournamentId}#setup`,
        description: stage.description,
      };
    case 'registration':
      return {
        title: 'Manage registrations',
        href: `/tournaments/${tournamentId}#participants`,
        description: stage.description,
      };
    case 'teams':
      return {
        title: 'Organize teams',
        href: `/tournaments/${tournamentId}#teams`,
        description: stage.description,
      };
    case 'fixtures':
      return {
        title: 'Build the schedule',
        href: `/tournaments/${tournamentId}/fixtures`,
        description: stage.description,
      };
    case 'matches': {
      const nextMatch = matches.find((match) =>
        ['scheduled', 'in_progress', 'paused'].includes(match.status)
      );
      return {
        title: nextMatch ? 'Open the next match' : 'Review match progress',
        href: nextMatch ? `/matches/${nextMatch.id}` : `/tournaments/${tournamentId}#matches`,
        description: stage.description,
      };
    }
    case 'results':
      return {
        title: 'Publish final results',
        href: `/tournaments/${tournamentId}#results`,
        description: stage.description,
      };
  }
}
