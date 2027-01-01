import './env.js';

export const MASTER_ORGANIZER_EMAIL = (
  process.env.MASTER_ORGANIZER_EMAIL || 'rsricharanrao@gmail.com'
)
  .trim()
  .toLowerCase();

export function isMasterOrganizerEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === MASTER_ORGANIZER_EMAIL;
}
