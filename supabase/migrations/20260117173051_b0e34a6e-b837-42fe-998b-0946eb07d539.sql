-- Fix: Restrict organizers to only view participants in their own tournaments
-- This prevents organizers from harvesting contact info of participants they have no relationship with

-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Organizers can view all participants" ON public.participants;

-- Create a new policy that only allows organizers to view participants in their tournaments
CREATE POLICY "Organizers can view participants in their tournaments"
ON public.participants
FOR SELECT
USING (
  has_role(auth.uid(), 'organizer'::app_role) 
  AND (
    EXISTS (
      SELECT 1 FROM tournament_participants tp
      JOIN tournaments t ON tp.tournament_id = t.id
      WHERE tp.participant_id = participants.id
      AND t.organizer_id = auth.uid()
    )
  )
);