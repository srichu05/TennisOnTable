import { z } from 'zod';

export const uuidSchema = z.string().uuid('Invalid ID format');

export const syncAuthSchema = z.object({
  full_name: z.string().max(120).optional(),
  email: z.string().email().max(255).optional(),
  avatar_url: z.string().url().optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
}).strict();

export const updateProfileSchema = z.object({
  full_name: z.string().min(1, 'Name is required').max(120).optional(),
  email: z.string().email('Please enter a valid email address').max(255).optional(),
  phone: z
    .string()
    .max(20, 'Phone number must be less than 20 characters')
    .regex(/^[0-9\s\-()+]*$/, 'Phone number contains invalid characters')
    .optional()
    .nullable()
    .or(z.literal('')),
  avatar_url: z.string().url().optional().nullable(),
});

export const updateSettingsSchema = z.object({
  profile: updateProfileSchema.optional(),
  skill_level: z.enum(['beginner', 'intermediate', 'advanced', 'professional']).optional(),
  notifications: z
    .object({
      matchReminders: z.boolean(),
      scoreUpdates: z.boolean(),
      tournamentUpdates: z.boolean(),
      emailNotifications: z.boolean(),
      pushNotifications: z.boolean(),
    })
    .optional(),
  tournament_defaults: z
    .object({
      pointsPerSet: z.enum(['11', '21']),
      setsPerMatch: z.enum(['3', '5', '7']),
      defaultTournamentType: z.enum(['singles', 'doubles', 'teams']),
    })
    .optional(),
  appearance: z
    .object({
      theme: z.enum(['light', 'dark', 'system']),
      accentColor: z.string(),
      compactMode: z.boolean(),
    })
    .optional(),
  shortcuts: z
    .object({
      enableKeyboardShortcuts: z.boolean(),
      soundEffects: z.boolean(),
      vibration: z.boolean(),
    })
    .optional(),
});

export const createTournamentSchema = z
  .object({
    idempotency_key: z.string().uuid(),
    name: z
      .string()
      .trim()
      .min(3, 'Tournament name must be at least 3 characters')
      .max(100, 'Tournament name must be less than 100 characters'),
    type: z.enum(['singles', 'doubles', 'teams']),
    status: z.enum(['draft', 'active', 'completed', 'cancelled']).optional(),
    points_per_set: z.union([z.literal(11), z.literal(21)]),
    number_of_sets: z.union([z.literal(3), z.literal(5), z.literal(7)]),
    max_participants: z
      .number()
      .int()
      .min(2, 'Tournament must allow at least 2 participants')
      .max(256, 'Tournament cannot have more than 256 participants'),
    start_date: z.string().min(1, 'Start date is required'),
    end_date: z.string().min(1, 'End date is required'),
  })
  .refine(
    (data) => {
      const start = new Date(data.start_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return !Number.isNaN(start.getTime()) && start >= today;
    },
    { message: 'Tournament start date cannot be in the past', path: ['start_date'] }
  )
  .refine(
    (data) => {
      const start = new Date(data.start_date);
      const end = new Date(data.end_date);
      return !Number.isNaN(end.getTime()) && end >= start;
    },
    { message: 'End date must be on or after start date', path: ['end_date'] }
  );

export const streamUrlSchema = z
  .string()
  .trim()
  .max(2048, 'Stream URL must be less than 2048 characters')
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return (
          ['http:', 'https:'].includes(parsed.protocol) &&
          !parsed.username &&
          !parsed.password
        );
      } catch {
        return false;
      }
    },
    { message: 'Stream URL must be a valid http:// or https:// URL without embedded credentials' }
  )
  .transform((value) => (value === '' ? null : value));

export function sanitizeSpectatorText(value: unknown, maxLength = 32): string | undefined {
  if (typeof value !== 'string') return undefined;
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, maxLength);
}

const spectatorPlainTextSchema = z
  .string()
  // eslint-disable-next-line no-control-regex
  .transform((value) => value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim())
  .pipe(z.string().max(32, 'Must be 32 characters or less'))
  .transform((value) => (value === '' ? undefined : value));

export const spectatorPingSchema = z.object({
  viewerId: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid viewer ID')
    .optional(),
  name: spectatorPlainTextSchema.optional(),
  unit: spectatorPlainTextSchema.optional(),
});

export const updateTournamentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Tournament name must be at least 3 characters')
    .max(100, 'Tournament name must be less than 100 characters')
    .optional(),
  type: z.enum(['singles', 'doubles', 'teams']).optional(),
  status: z.enum(['draft', 'active', 'completed', 'cancelled']).optional(),
  points_per_set: z.union([z.literal(11), z.literal(21)]).optional(),
  number_of_sets: z.union([z.literal(3), z.literal(5), z.literal(7)]).optional(),
  max_participants: z.number().int().min(2).max(256).optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  stream_url: streamUrlSchema.nullable().optional(),
  stream_title: z
    .string()
    .trim()
    .max(120, 'Stream title must be less than 120 characters')
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional(),
  is_public_spectator_enabled: z.boolean().optional(),
});

export const createParticipantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Participant name must be at least 2 characters')
    .max(100, 'Participant name must be less than 100 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email format')
    .max(255, 'Email must be less than 255 characters'),
  phone: z
    .string()
    .max(20, 'Phone number must be less than 20 characters')
    .regex(/^[0-9\s\-()+]*$/, 'Phone number contains invalid characters')
    .optional()
    .nullable()
    .or(z.literal('')),
  avatar_url: z.string().url().optional().nullable(),
  skill_level: z.enum(['beginner', 'intermediate', 'advanced', 'professional']),
  preferred_categories: z
    .array(z.enum(['singles', 'doubles', 'teams']))
    .min(1, 'At least one preferred category is required'),
  user_id: z.string().optional().nullable(),
});

export const updateParticipantSchema = createParticipantSchema.partial();

export const registerParticipantSchema = z.object({
  participant_id: z.string().uuid('Invalid participant ID'),
  seed_number: z.number().int().min(1).optional().nullable(),
});

export const selfRegisterParticipantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Participant name must be at least 2 characters')
    .max(100, 'Participant name must be less than 100 characters'),
});

export const updateRegistrationStatusSchema = z.object({
  status: z.enum(['registered', 'confirmed', 'withdrawn']),
});

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, 'Team name must be at least 2 characters').max(100),
  tournament_id: z.string().uuid('Invalid tournament ID'),
  captain_id: z.string().uuid('Invalid captain ID'),
});

export const updateTeamSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  captain_id: z.string().uuid().optional(),
});

export const addTeamMemberSchema = z.object({
  participant_id: z.string().uuid('Invalid participant ID'),
  position: z.number().int().min(1).max(20),
  is_substitute: z.boolean().default(false),
});

export const updateTeamMemberSchema = z.object({
  position: z.number().int().min(1).max(20).optional(),
  is_substitute: z.boolean().optional(),
});

export const createMatchSchema = z.object({
  tournament_id: z.string().uuid('Invalid tournament ID'),
  round: z.string().trim().min(1, 'Round is required').max(100),
  match_order: z.number().int().min(1).default(1),
  status: z.enum(['scheduled', 'in_progress', 'paused', 'completed', 'cancelled']).default('scheduled'),
  scheduled_time: z.string().datetime().optional().nullable(),
  court: z.string().max(100).optional().nullable(),
  player1_id: z.string().uuid().optional().nullable(),
  player2_id: z.string().uuid().optional().nullable(),
  team1_id: z.string().uuid().optional().nullable(),
  team2_id: z.string().uuid().optional().nullable(),
});

export const updateMatchSchema = z.object({
  round: z.string().trim().min(1).max(100).optional(),
  match_order: z.number().int().min(1).optional(),
  status: z.enum(['scheduled', 'in_progress', 'paused', 'completed', 'cancelled']).optional(),
  scheduled_time: z.string().optional().nullable(),
  actual_start_time: z.string().optional().nullable(),
  end_time: z.string().optional().nullable(),
  court: z.string().max(100).optional().nullable(),
  winner_id: z.string().optional().nullable(),
  player1_id: z.string().uuid().optional().nullable(),
  player2_id: z.string().uuid().optional().nullable(),
  team1_id: z.string().uuid().optional().nullable(),
  team2_id: z.string().uuid().optional().nullable(),
});

export const recordPointSchema = z.object({
  scorer: z.enum(['player1', 'player2']),
  idempotency_key: z.string().uuid(),
  pointsToWin: z.number().int().min(1).max(50).optional(),
  setsToWin: z.number().int().min(1).max(10).optional(),
});

export const undoPointSchema = z.object({
  idempotency_key: z.string().uuid(),
});

export const organizerRequestSchema = z.object({
  note: z
    .string()
    // eslint-disable-next-line no-control-regex
    .transform((value) => value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim())
    .pipe(z.string().max(200, 'Note must be 200 characters or less'))
    .transform((value) => (value === '' ? undefined : value))
    .optional(),
});

export const preapproveOrganizerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address')
    .max(255, 'Email must be less than 255 characters'),
  displayName: z
    .string()
    // eslint-disable-next-line no-control-regex
    .transform((value) => value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim())
    .pipe(z.string().max(120, 'Name must be 120 characters or less'))
    .transform((value) => (value === '' ? undefined : value))
    .optional(),
});
