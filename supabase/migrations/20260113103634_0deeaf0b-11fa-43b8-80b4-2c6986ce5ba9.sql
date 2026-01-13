-- Add server-side validation for tournament data
CREATE OR REPLACE FUNCTION public.validate_tournament_data()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Validate tournament name length
  IF length(trim(COALESCE(NEW.name, ''))) < 3 THEN
    RAISE EXCEPTION 'Tournament name must be at least 3 characters';
  END IF;
  
  IF length(NEW.name) > 100 THEN
    RAISE EXCEPTION 'Tournament name must be less than 100 characters';
  END IF;
  
  -- Validate max_participants is within reasonable limits
  IF NEW.max_participants < 2 THEN
    RAISE EXCEPTION 'Tournament must allow at least 2 participants';
  END IF;
  
  IF NEW.max_participants > 256 THEN
    RAISE EXCEPTION 'Tournament cannot have more than 256 participants';
  END IF;
  
  -- Validate start_date is not in the past (only for new tournaments)
  IF TG_OP = 'INSERT' AND NEW.start_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Tournament start date cannot be in the past';
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for tournament validation
DROP TRIGGER IF EXISTS validate_tournament_trigger ON public.tournaments;
CREATE TRIGGER validate_tournament_trigger
  BEFORE INSERT OR UPDATE ON public.tournaments
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_tournament_data();

-- Add server-side validation for participant data
CREATE OR REPLACE FUNCTION public.validate_participant_data()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Validate participant name length
  IF length(trim(COALESCE(NEW.name, ''))) < 2 THEN
    RAISE EXCEPTION 'Participant name must be at least 2 characters';
  END IF;
  
  IF length(NEW.name) > 100 THEN
    RAISE EXCEPTION 'Participant name must be less than 100 characters';
  END IF;
  
  -- Validate email format using a simple regex pattern
  IF NEW.email !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
    RAISE EXCEPTION 'Invalid email format';
  END IF;
  
  -- Validate email length
  IF length(NEW.email) > 255 THEN
    RAISE EXCEPTION 'Email must be less than 255 characters';
  END IF;
  
  -- Validate phone format if provided (optional field)
  IF NEW.phone IS NOT NULL AND length(NEW.phone) > 0 THEN
    -- Allow common phone formats: digits, spaces, dashes, parentheses, plus sign
    IF NEW.phone !~ '^[0-9\s\-\(\)\+]+$' THEN
      RAISE EXCEPTION 'Phone number contains invalid characters';
    END IF;
    
    IF length(NEW.phone) > 20 THEN
      RAISE EXCEPTION 'Phone number must be less than 20 characters';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for participant validation
DROP TRIGGER IF EXISTS validate_participant_trigger ON public.participants;
CREATE TRIGGER validate_participant_trigger
  BEFORE INSERT OR UPDATE ON public.participants
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_participant_data();