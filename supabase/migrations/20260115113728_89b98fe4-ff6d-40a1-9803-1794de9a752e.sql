-- Fix: Add security_invoker to the view to prevent SECURITY DEFINER issues
-- This ensures the view uses the permissions of the querying user, not the view creator

DROP VIEW IF EXISTS public.public_participants;

CREATE VIEW public.public_participants
WITH (security_invoker = on) AS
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