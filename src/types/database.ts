// Database types matching NeonDB PostgreSQL / Prisma schema
export type TournamentType = 'singles' | 'doubles' | 'teams';
export type TournamentStatus = 'draft' | 'active' | 'completed' | 'cancelled';
export type MatchStatus = 'scheduled' | 'in_progress' | 'paused' | 'completed' | 'cancelled';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'professional';
export type RegistrationStatus = 'registered' | 'confirmed' | 'withdrawn';
export type AppRole = 'organizer' | 'participant';

// Database row types
export interface DbParticipant {
  id: string;
  user_id: string | null;
  name: string;
  aliases?: string[];
  email: string;
  phone: string | null;
  avatar_url: string | null;
  flat?: string | null;
  age?: number | null;
  ageCategories?: string[];
  skillTier?: string | null;
  eloRating?: number;
  peakElo?: number;
  skill_level: SkillLevel;
  preferred_categories: TournamentType[];
  matches_played: number;
  matches_won: number;
  tournamentsPlayed?: Array<{
    tournamentId: string;
    tournamentNumber: number | null;
    shortName: string;
  }>;
  created_at: string;
  updated_at: string;
}

export interface DbTournament {
  id: string;
  name: string;
  tournament_number: string;
  tournamentNumber?: number | null;
  slug?: string | null;
  shortName?: string | null;
  type: TournamentType;
  status: TournamentStatus;
  points_per_set: number;
  number_of_sets: number;
  max_participants: number;
  current_participants: number;
  start_date: string;
  end_date: string;
  organizer_id: string;
  stream_url?: string | null;
  stream_title?: string | null;
  is_public_spectator_enabled?: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbTournamentParticipant {
  id: string;
  tournament_id: string;
  participant_id: string;
  registration_date: string;
  status: RegistrationStatus;
  seed_number: number | null;
  created_at: string;
}

export interface DbTeam {
  id: string;
  name: string;
  tournament_id: string;
  captain_id: string;
  matches_played: number;
  matches_won: number;
  created_at: string;
  updated_at: string;
}

export interface DbTeamMember {
  id: string;
  team_id: string;
  participant_id: string;
  position: number;
  is_substitute: boolean;
  created_at: string;
}

export interface DbMatch {
  id: string;
  tournament_id: string;
  round: string;
  match_order: number;
  isWalkover?: boolean;
  player1_id: string | null;
  player2_id: string | null;
  team1_id: string | null;
  team2_id: string | null;
  winner_id: string | null;
  status: MatchStatus;
  scheduled_time: string | null;
  actual_start_time: string | null;
  end_time: string | null;
  court: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMatchSet {
  id: string;
  match_id: string;
  set_number: number;
  player1_score: number;
  player2_score: number;
  winner_id: string | null;
  duration_seconds: number | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

export interface DbMatchPoint {
  id: string;
  match_id: string;
  set_id: string;
  point_number: number;
  scorer: 'player1' | 'player2';
  player1_score_after: number;
  player2_score_after: number;
  is_deuce: boolean;
  timestamp: string;
  created_at: string;
}

export interface DbActivity {
  id: string;
  type: 'match_completed' | 'tournament_created' | 'participant_registered' | 'match_started';
  description: string;
  tournament_id: string | null;
  match_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface DbProfile {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbUserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

// Insert types (for creating new records)
export type ParticipantInsert = Omit<DbParticipant, 'id' | 'created_at' | 'updated_at' | 'matches_played' | 'matches_won'>;
export type TournamentInsert = Omit<DbTournament, 'id' | 'tournament_number' | 'created_at' | 'updated_at' | 'current_participants'>;
export type TournamentParticipantInsert = Omit<DbTournamentParticipant, 'id' | 'created_at' | 'registration_date'>;
export type TeamInsert = Omit<DbTeam, 'id' | 'created_at' | 'updated_at' | 'matches_played' | 'matches_won'>;
export type TeamMemberInsert = Omit<DbTeamMember, 'id' | 'created_at'>;
export type MatchInsert = Omit<DbMatch, 'id' | 'created_at' | 'updated_at'>;
export type MatchSetInsert = Omit<DbMatchSet, 'id' | 'created_at'>;
export type MatchPointInsert = Omit<DbMatchPoint, 'id' | 'created_at'>;
export type ActivityInsert = Omit<DbActivity, 'id' | 'created_at'>;

// Update types (for updating existing records)
export type ParticipantUpdate = Partial<ParticipantInsert>;
export type TournamentUpdate = Partial<Omit<TournamentInsert, 'organizer_id'>>;
export type TeamUpdate = Partial<Omit<TeamInsert, 'tournament_id'>>;
export type MatchUpdate = Partial<Omit<MatchInsert, 'tournament_id'>>;
export type MatchSetUpdate = Partial<Omit<MatchSetInsert, 'match_id'>>;

// Extended types with relations
export interface TournamentWithParticipants extends DbTournament {
  participants: DbParticipant[];
}

export interface TeamWithMembers extends DbTeam {
  captain: DbParticipant;
  members: (DbTeamMember & { participant: DbParticipant })[];
}

export interface MatchWithPlayers extends DbMatch {
  tournament: DbTournament;
  player1: DbParticipant | null;
  player2: DbParticipant | null;
  team1: DbTeam | null;
  team2: DbTeam | null;
  sets: DbMatchSet[];
}

export interface MatchWithDetails extends MatchWithPlayers {
  points: DbMatchPoint[];
}
