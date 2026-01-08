// Tournament Types
export type TournamentType = 'singles' | 'doubles' | 'teams';
export type TournamentStatus = 'draft' | 'active' | 'completed' | 'cancelled';
export type MatchStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export interface Tournament {
  id: string;
  name: string;
  tournamentNumber: string;
  type: TournamentType;
  status: TournamentStatus;
  pointsPerSet: 11 | 21;
  numberOfSets: 3 | 5 | 7;
  maxParticipants: number;
  currentParticipants: number;
  startDate: string;
  endDate: string;
  createdAt: string;
  organizerId: string;
}

export interface Participant {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  skillLevel: SkillLevel;
  preferredCategories: TournamentType[];
  matchesPlayed: number;
  matchesWon: number;
  registrationDate: string;
}

export interface Team {
  id: string;
  name: string;
  tournamentId: string;
  captainId: string;
  members: TeamMember[];
  matchesPlayed: number;
  matchesWon: number;
  createdAt: string;
}

export interface TeamMember {
  participantId: string;
  participant: Participant;
  position: number;
  isSubstitute: boolean;
}

export interface Match {
  id: string;
  tournamentId: string;
  tournamentName: string;
  player1: Participant | Team;
  player2: Participant | Team;
  player1Score: number[];
  player2Score: number[];
  status: MatchStatus;
  round: string;
  scheduledTime: string;
  winnerId?: string;
}

export interface TournamentParticipant {
  tournamentId: string;
  participantId: string;
  participant: Participant;
  registrationDate: string;
  status: 'registered' | 'confirmed' | 'withdrawn';
}

export interface Activity {
  id: string;
  type: 'match_completed' | 'tournament_created' | 'participant_registered' | 'match_started';
  description: string;
  timestamp: string;
  tournamentId?: string;
  matchId?: string;
}

export interface DashboardStats {
  activeTournaments: number;
  ongoingMatches: number;
  totalParticipants: number;
  completedMatches: number;
}
