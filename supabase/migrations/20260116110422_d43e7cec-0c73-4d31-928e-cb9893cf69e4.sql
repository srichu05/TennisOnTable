-- Security Fix: Remove policy that exposes PII to tournament members
-- The public_participants view should be used instead for non-PII access

DROP POLICY IF EXISTS "Participants can view tournament members basic info" ON public.participants;

-- Add a comment to clarify the intended access pattern
COMMENT ON VIEW public.public_participants IS 'Public view of participants that excludes PII (email, phone). Use this view for displaying participant info to other tournament members.';