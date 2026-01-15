/**
 * CSV Export Utilities for TennisOnTable
 * Provides functions to generate and download CSV files for various data types
 */

import { DbTournament, DbParticipant, DbMatch, DbMatchSet } from '@/types/database';
import { format } from 'date-fns';

// Generic CSV generation function
export function generateCSV<T extends Record<string, unknown>>(
  data: T[],
  columns: { key: keyof T | string; label: string; formatter?: (value: unknown, row: T) => string }[]
): string {
  if (data.length === 0) return '';

  // Generate header row
  const header = columns.map(col => `"${col.label}"`).join(',');

  // Generate data rows
  const rows = data.map(row => {
    return columns.map(col => {
      const value = getNestedValue(row, col.key as string);
      const formatted = col.formatter ? col.formatter(value, row) : String(value ?? '');
      // Escape quotes and wrap in quotes
      return `"${formatted.replace(/"/g, '""')}"`;
    }).join(',');
  });

  return [header, ...rows].join('\n');
}

// Helper to get nested object values
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce((current, key) => {
    return current && typeof current === 'object' ? (current as Record<string, unknown>)[key] : undefined;
  }, obj as unknown);
}

// Download CSV file
export function downloadCSV(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${format(new Date(), 'yyyy-MM-dd')}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Tournament Export Configuration
export const tournamentExportColumns = [
  { key: 'name', label: 'Tournament Name' },
  { key: 'tournament_number', label: 'Tournament Number' },
  { key: 'type', label: 'Type', formatter: (v: unknown) => String(v).charAt(0).toUpperCase() + String(v).slice(1) },
  { key: 'status', label: 'Status', formatter: (v: unknown) => String(v).charAt(0).toUpperCase() + String(v).slice(1) },
  { key: 'points_per_set', label: 'Points Per Set' },
  { key: 'number_of_sets', label: 'Number of Sets' },
  { key: 'current_participants', label: 'Current Participants' },
  { key: 'max_participants', label: 'Max Participants' },
  { key: 'start_date', label: 'Start Date', formatter: (v: unknown) => v ? format(new Date(String(v)), 'yyyy-MM-dd') : '' },
  { key: 'end_date', label: 'End Date', formatter: (v: unknown) => v ? format(new Date(String(v)), 'yyyy-MM-dd') : '' },
  { key: 'created_at', label: 'Created At', formatter: (v: unknown) => v ? format(new Date(String(v)), 'yyyy-MM-dd HH:mm') : '' },
];

// Participant Export Configuration
export const participantExportColumns = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'skill_level', label: 'Skill Level', formatter: (v: unknown) => String(v).charAt(0).toUpperCase() + String(v).slice(1) },
  { key: 'matches_played', label: 'Matches Played' },
  { key: 'matches_won', label: 'Matches Won' },
  { 
    key: 'win_rate', 
    label: 'Win Rate', 
    formatter: (_: unknown, row: Record<string, unknown>) => {
      const played = Number(row.matches_played) || 0;
      const won = Number(row.matches_won) || 0;
      return played > 0 ? `${((won / played) * 100).toFixed(1)}%` : '0%';
    }
  },
  { 
    key: 'preferred_categories', 
    label: 'Preferred Categories', 
    formatter: (v: unknown) => Array.isArray(v) ? v.join(', ') : ''
  },
  { key: 'created_at', label: 'Registered At', formatter: (v: unknown) => v ? format(new Date(String(v)), 'yyyy-MM-dd') : '' },
];

// Match Export Configuration
export interface MatchExportData extends DbMatch {
  player1?: { name: string } | null;
  player2?: { name: string } | null;
  tournament?: { name: string } | null;
  sets?: DbMatchSet[];
}

export const matchExportColumns = [
  { key: 'tournament.name', label: 'Tournament' },
  { key: 'round', label: 'Round' },
  { key: 'match_order', label: 'Match Order' },
  { key: 'player1.name', label: 'Player 1' },
  { key: 'player2.name', label: 'Player 2' },
  { key: 'status', label: 'Status', formatter: (v: unknown) => String(v).replace('_', ' ').charAt(0).toUpperCase() + String(v).replace('_', ' ').slice(1) },
  { 
    key: 'score', 
    label: 'Final Score',
    formatter: (_: unknown, row: Record<string, unknown>) => {
      const sets = row.sets as DbMatchSet[] | undefined;
      if (!sets || sets.length === 0) return '-';
      const p1Sets = sets.filter(s => s.winner_id === 'player1').length;
      const p2Sets = sets.filter(s => s.winner_id === 'player2').length;
      return `${p1Sets} - ${p2Sets}`;
    }
  },
  { 
    key: 'winner', 
    label: 'Winner',
    formatter: (v: unknown, row: Record<string, unknown>) => {
      const winnerId = row.winner_id;
      if (winnerId === 'player1') return (row.player1 as { name?: string } | null)?.name ?? '';
      if (winnerId === 'player2') return (row.player2 as { name?: string } | null)?.name ?? '';
      return '';
    }
  },
  { key: 'scheduled_time', label: 'Scheduled Time', formatter: (v: unknown) => v ? format(new Date(String(v)), 'yyyy-MM-dd HH:mm') : '' },
  { key: 'actual_start_time', label: 'Actual Start', formatter: (v: unknown) => v ? format(new Date(String(v)), 'yyyy-MM-dd HH:mm') : '' },
  { key: 'end_time', label: 'End Time', formatter: (v: unknown) => v ? format(new Date(String(v)), 'yyyy-MM-dd HH:mm') : '' },
  { key: 'court', label: 'Court' },
];

// Export functions for each data type
export function exportTournaments(tournaments: DbTournament[]): void {
  const csv = generateCSV(tournaments as unknown as Record<string, unknown>[], tournamentExportColumns);
  downloadCSV(csv, 'tournaments');
}

export function exportParticipants(participants: DbParticipant[]): void {
  const csv = generateCSV(participants as unknown as Record<string, unknown>[], participantExportColumns);
  downloadCSV(csv, 'participants');
}

export function exportMatches(matches: MatchExportData[]): void {
  const csv = generateCSV(matches as unknown as Record<string, unknown>[], matchExportColumns);
  downloadCSV(csv, 'matches');
}

// Tournament Results Export
export interface TournamentResultData {
  position: number;
  playerName: string;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  setsWon: number;
  setsLost: number;
  pointsWon: number;
  pointsLost: number;
}

export const tournamentResultColumns = [
  { key: 'position', label: 'Position' },
  { key: 'playerName', label: 'Player Name' },
  { key: 'matchesPlayed', label: 'Matches Played' },
  { key: 'matchesWon', label: 'Matches Won' },
  { key: 'matchesLost', label: 'Matches Lost' },
  { key: 'setsWon', label: 'Sets Won' },
  { key: 'setsLost', label: 'Sets Lost' },
  { key: 'pointsWon', label: 'Points Won' },
  { key: 'pointsLost', label: 'Points Lost' },
  { 
    key: 'winRate', 
    label: 'Win Rate',
    formatter: (_: unknown, row: Record<string, unknown>) => {
      const played = Number(row.matchesPlayed) || 0;
      const won = Number(row.matchesWon) || 0;
      return played > 0 ? `${((won / played) * 100).toFixed(1)}%` : '0%';
    }
  },
];

export function exportTournamentResults(results: TournamentResultData[], tournamentName: string): void {
  const csv = generateCSV(results as unknown as Record<string, unknown>[], tournamentResultColumns);
  downloadCSV(csv, `tournament_results_${tournamentName.replace(/\s+/g, '_')}`);
}

// Player Statistics Export
export interface PlayerStatsData {
  playerName: string;
  tournamentsParticipated: number;
  totalMatchesPlayed: number;
  totalMatchesWon: number;
  winRate: string;
  averagePointsPerMatch: number;
  bestRound: string;
}

export const playerStatsColumns = [
  { key: 'playerName', label: 'Player Name' },
  { key: 'tournamentsParticipated', label: 'Tournaments' },
  { key: 'totalMatchesPlayed', label: 'Total Matches' },
  { key: 'totalMatchesWon', label: 'Matches Won' },
  { key: 'winRate', label: 'Win Rate' },
  { key: 'averagePointsPerMatch', label: 'Avg Points/Match' },
  { key: 'bestRound', label: 'Best Round Achieved' },
];

export function exportPlayerStats(stats: PlayerStatsData[]): void {
  const csv = generateCSV(stats as unknown as Record<string, unknown>[], playerStatsColumns);
  downloadCSV(csv, 'player_statistics');
}
