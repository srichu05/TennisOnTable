/**
 * Error Sanitizer Utility
 * 
 * Transforms raw database/API errors into user-friendly messages
 * to prevent information leakage about internal database structure.
 */

interface ErrorMapping {
  pattern: RegExp;
  message: string;
}

const ERROR_MAPPINGS: ErrorMapping[] = [
  // Duplicate key / unique constraint violations
  { pattern: /duplicate.*email/i, message: 'This email is already registered' },
  { pattern: /duplicate.*key.*participants_email/i, message: 'This email is already registered' },
  { pattern: /duplicate.*key.*tournament_number/i, message: 'A tournament with this number already exists' },
  { pattern: /duplicate.*key/i, message: 'This record already exists' },
  { pattern: /unique.*constraint/i, message: 'This record already exists' },
  
  // Foreign key violations
  { pattern: /foreign key.*tournament/i, message: 'The selected tournament is not available' },
  { pattern: /foreign key.*participant/i, message: 'The selected participant is not available' },
  { pattern: /foreign key.*match/i, message: 'The selected match is not available' },
  { pattern: /foreign key/i, message: 'A referenced record is not available' },
  
  // Authorization errors
  { pattern: /unauthorized/i, message: 'You do not have permission to perform this action' },
  { pattern: /not authenticated/i, message: 'Please sign in to continue' },
  { pattern: /permission denied/i, message: 'You do not have permission to perform this action' },
  { pattern: /only.*organizer/i, message: 'You do not have permission to perform this action' },
  
  // Not found errors
  { pattern: /not found/i, message: 'The requested resource was not found' },
  { pattern: /no rows/i, message: 'The requested resource was not found' },
  
  // Validation errors (from database triggers)
  { pattern: /tournament name must be at least/i, message: 'Tournament name must be at least 3 characters' },
  { pattern: /tournament name must be less than/i, message: 'Tournament name must be less than 100 characters' },
  { pattern: /participant name must be at least/i, message: 'Name must be at least 2 characters' },
  { pattern: /participant name must be less than/i, message: 'Name must be less than 100 characters' },
  { pattern: /invalid email format/i, message: 'Please enter a valid email address' },
  { pattern: /email must be less than/i, message: 'Email must be less than 255 characters' },
  { pattern: /phone.*invalid/i, message: 'Please enter a valid phone number' },
  { pattern: /phone.*less than/i, message: 'Phone number is too long' },
  { pattern: /at least 2 participants/i, message: 'Tournament must allow at least 2 participants' },
  { pattern: /more than 256 participants/i, message: 'Tournament cannot have more than 256 participants' },
  { pattern: /start date.*past/i, message: 'Tournament start date cannot be in the past' },
  
  // Check constraint violations
  { pattern: /check.*constraint/i, message: 'Invalid data provided. Please check your inputs.' },
  
  // Match-related errors
  { pattern: /match.*already started/i, message: 'This match has already been started' },
  { pattern: /no active set/i, message: 'Unable to record point - no active set found' },
  { pattern: /match.*completed/i, message: 'This match has already been completed' },
  { pattern: /match.*not.*in_progress/i, message: 'This match is not currently in progress' },
  
  // Network/connection errors
  { pattern: /network/i, message: 'Network error. Please check your connection and try again.' },
  { pattern: /timeout/i, message: 'Request timed out. Please try again.' },
  { pattern: /fetch.*failed/i, message: 'Unable to connect. Please check your connection.' },
];

/**
 * Sanitizes error messages to prevent information leakage.
 * Returns a user-friendly message instead of raw database errors.
 * 
 * @param error - The error object or unknown value
 * @returns A safe, user-friendly error message
 */
export function sanitizeError(error: unknown): string {
  // Handle non-Error types
  if (error === null || error === undefined) {
    return 'An unexpected error occurred';
  }
  
  // Extract message from Error object or convert to string
  let message: string;
  if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === 'string') {
    message = error;
  } else if (typeof error === 'object' && 'message' in error) {
    message = String((error as { message: unknown }).message);
  } else {
    return 'An unexpected error occurred';
  }
  
  // Check against known error patterns
  for (const mapping of ERROR_MAPPINGS) {
    if (mapping.pattern.test(message)) {
      return mapping.message;
    }
  }
  
  // Default safe message for unrecognized errors
  return 'An error occurred. Please try again or contact support.';
}

/**
 * Logs the full error details in development mode only.
 * Use this alongside sanitizeError for debugging.
 * 
 * @param error - The error object
 * @param context - Optional context about where the error occurred
 */
export function logErrorForDev(error: unknown, context?: string): void {
  if (import.meta.env.DEV) {
    console.error(`[DEV ERROR${context ? ` - ${context}` : ''}]:`, error);
  }
}

/**
 * Combined utility that sanitizes the error and optionally logs for dev.
 * 
 * @param error - The error object
 * @param context - Optional context for dev logging
 * @returns A safe, user-friendly error message
 */
export function handleError(error: unknown, context?: string): string {
  logErrorForDev(error, context);
  return sanitizeError(error);
}
