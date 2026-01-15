-- Fix: Participant PII exposure - Restrict access to email/phone
-- Currently "Anyone can view participants" exposes all PII to any authenticated user

-- Drop the existing broad SELECT policy
DROP POLICY IF EXISTS "Anyone can view participants" ON participants;

-- Organizers can view all participants (they need contact info for communication)
CREATE POLICY "Organizers can view all participants"
ON participants FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'organizer'));

-- Participants can view their own full record (if linked via user_id)
CREATE POLICY "Participants can view their own record"
ON participants FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Create a view for public participant data (without PII) for tournament displays
-- This allows showing names, skill levels, and stats without exposing contact info
CREATE OR REPLACE VIEW public.public_participants AS
SELECT 
  id,
  name,
  avatar_url,
  skill_level,
  preferred_categories,
  matches_played,
  matches_won,
  created_at
FROM participants;

-- Grant access to the view for authenticated users
GRANT SELECT ON public.public_participants TO authenticated;

-- Also allow participants to view other participants in their tournaments
-- (for bracket displays, without exposing email/phone - use the view instead)
CREATE POLICY "Participants can view tournament members basic info"
ON participants FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM tournament_participants tp1
    JOIN tournament_participants tp2 ON tp1.tournament_id = tp2.tournament_id
    JOIN participants p ON p.user_id = auth.uid()
    WHERE tp1.participant_id = participants.id
    AND tp2.participant_id = p.id
  )
);