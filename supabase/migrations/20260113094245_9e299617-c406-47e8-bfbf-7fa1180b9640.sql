-- Fix SECURITY DEFINER functions to add proper authorization checks
-- Only tournament organizers should be able to manipulate match scoring

-- Helper function to verify match organizer authorization
CREATE OR REPLACE FUNCTION public.verify_match_organizer(p_match_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM matches m
    JOIN tournaments t ON m.tournament_id = t.id
    WHERE m.id = p_match_id 
    AND t.organizer_id = auth.uid()
  );
END;
$$;

-- Update start_match function with authorization check
CREATE OR REPLACE FUNCTION public.start_match(p_match_id uuid)
 RETURNS matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_match matches;
  v_set_id UUID;
BEGIN
  -- Verify caller is the tournament organizer
  IF NOT verify_match_organizer(p_match_id) THEN
    RAISE EXCEPTION 'Unauthorized: Only tournament organizer can start matches';
  END IF;

  -- Update match status and start time
  UPDATE matches 
  SET 
    status = 'in_progress',
    actual_start_time = NOW(),
    updated_at = NOW()
  WHERE id = p_match_id AND status = 'scheduled'
  RETURNING * INTO v_match;
  
  IF v_match IS NULL THEN
    RAISE EXCEPTION 'Match not found or already started';
  END IF;
  
  -- Create first set
  INSERT INTO match_sets (match_id, set_number, started_at)
  VALUES (p_match_id, 1, NOW())
  RETURNING id INTO v_set_id;
  
  -- Log activity
  INSERT INTO activities (type, description, match_id, tournament_id)
  VALUES ('match_started', 'Match started', p_match_id, v_match.tournament_id);
  
  RETURN v_match;
END;
$function$;

-- Update record_point function with authorization check
CREATE OR REPLACE FUNCTION public.record_point(p_match_id uuid, p_scorer text, p_points_to_win integer DEFAULT 11, p_sets_to_win integer DEFAULT 3)
 RETURNS TABLE(match_status match_status, set_completed boolean, match_completed boolean, current_set_id uuid, new_set_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_current_set match_sets;
  v_new_p1_score INT;
  v_new_p2_score INT;
  v_set_winner TEXT;
  v_p1_sets INT;
  v_p2_sets INT;
  v_match_winner TEXT;
  v_new_set_id UUID;
  v_point_number INT;
  v_is_deuce BOOLEAN;
BEGIN
  -- Verify caller is the tournament organizer
  IF NOT verify_match_organizer(p_match_id) THEN
    RAISE EXCEPTION 'Unauthorized: Only tournament organizer can record points';
  END IF;

  -- Get current set
  SELECT * INTO v_current_set
  FROM match_sets
  WHERE match_id = p_match_id AND winner_id IS NULL
  ORDER BY set_number DESC
  LIMIT 1;
  
  IF v_current_set IS NULL THEN
    RAISE EXCEPTION 'No active set found for this match';
  END IF;
  
  -- Calculate new scores
  v_new_p1_score := v_current_set.player1_score + CASE WHEN p_scorer = 'player1' THEN 1 ELSE 0 END;
  v_new_p2_score := v_current_set.player2_score + CASE WHEN p_scorer = 'player2' THEN 1 ELSE 0 END;
  
  -- Check for deuce
  v_is_deuce := v_new_p1_score >= (p_points_to_win - 1) AND v_new_p2_score >= (p_points_to_win - 1);
  
  -- Get point number
  SELECT COALESCE(MAX(point_number), 0) + 1 INTO v_point_number
  FROM match_points WHERE set_id = v_current_set.id;
  
  -- Record the point
  INSERT INTO match_points (
    match_id, set_id, point_number, scorer,
    player1_score_after, player2_score_after, is_deuce
  ) VALUES (
    p_match_id, v_current_set.id, v_point_number, p_scorer,
    v_new_p1_score, v_new_p2_score, v_is_deuce
  );
  
  -- Update set scores
  UPDATE match_sets
  SET player1_score = v_new_p1_score, player2_score = v_new_p2_score
  WHERE id = v_current_set.id;
  
  -- Initialize return values
  set_completed := FALSE;
  match_completed := FALSE;
  current_set_id := v_current_set.id;
  new_set_id := NULL;
  
  -- Check for set winner (must win by 2 in deuce)
  IF v_new_p1_score >= p_points_to_win AND v_new_p1_score - v_new_p2_score >= 2 THEN
    v_set_winner := 'player1';
  ELSIF v_new_p2_score >= p_points_to_win AND v_new_p2_score - v_new_p1_score >= 2 THEN
    v_set_winner := 'player2';
  END IF;
  
  IF v_set_winner IS NOT NULL THEN
    set_completed := TRUE;
    
    -- Complete the set
    UPDATE match_sets
    SET 
      winner_id = v_set_winner,
      ended_at = NOW(),
      duration_seconds = EXTRACT(EPOCH FROM (NOW() - started_at))::INT
    WHERE id = v_current_set.id;
    
    -- Count sets won
    SELECT 
      COUNT(*) FILTER (WHERE winner_id = 'player1'),
      COUNT(*) FILTER (WHERE winner_id = 'player2')
    INTO v_p1_sets, v_p2_sets
    FROM match_sets
    WHERE match_id = p_match_id AND winner_id IS NOT NULL;
    
    -- Check for match winner
    IF v_p1_sets >= p_sets_to_win THEN
      v_match_winner := 'player1';
    ELSIF v_p2_sets >= p_sets_to_win THEN
      v_match_winner := 'player2';
    END IF;
    
    IF v_match_winner IS NOT NULL THEN
      match_completed := TRUE;
      
      -- Complete the match
      UPDATE matches
      SET 
        status = 'completed',
        end_time = NOW(),
        winner_id = v_match_winner,
        updated_at = NOW()
      WHERE id = p_match_id;
      
      match_status := 'completed';
    ELSE
      -- Create next set
      INSERT INTO match_sets (match_id, set_number, started_at)
      VALUES (p_match_id, v_current_set.set_number + 1, NOW())
      RETURNING id INTO v_new_set_id;
      
      new_set_id := v_new_set_id;
      match_status := 'in_progress';
    END IF;
  ELSE
    match_status := 'in_progress';
  END IF;
  
  RETURN NEXT;
END;
$function$;

-- Update toggle_match_pause function with authorization check
CREATE OR REPLACE FUNCTION public.toggle_match_pause(p_match_id uuid)
 RETURNS matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_match matches;
BEGIN
  -- Verify caller is the tournament organizer
  IF NOT verify_match_organizer(p_match_id) THEN
    RAISE EXCEPTION 'Unauthorized: Only tournament organizer can pause/resume matches';
  END IF;

  SELECT * INTO v_match FROM matches WHERE id = p_match_id;
  
  IF v_match IS NULL THEN
    RAISE EXCEPTION 'Match not found';
  END IF;
  
  IF v_match.status = 'in_progress' THEN
    UPDATE matches SET status = 'paused', updated_at = NOW()
    WHERE id = p_match_id
    RETURNING * INTO v_match;
  ELSIF v_match.status = 'paused' THEN
    UPDATE matches SET status = 'in_progress', updated_at = NOW()
    WHERE id = p_match_id
    RETURNING * INTO v_match;
  ELSE
    RAISE EXCEPTION 'Match cannot be paused/resumed in current status: %', v_match.status;
  END IF;
  
  RETURN v_match;
END;
$function$;

-- Update undo_last_point function with authorization check
CREATE OR REPLACE FUNCTION public.undo_last_point(p_match_id uuid)
 RETURNS TABLE(success boolean, restored_set_id uuid, previous_set_restored boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_last_point match_points;
  v_current_set match_sets;
  v_previous_set match_sets;
BEGIN
  -- Verify caller is the tournament organizer
  IF NOT verify_match_organizer(p_match_id) THEN
    RAISE EXCEPTION 'Unauthorized: Only tournament organizer can undo points';
  END IF;

  success := FALSE;
  previous_set_restored := FALSE;
  
  -- Get the current active set
  SELECT * INTO v_current_set
  FROM match_sets
  WHERE match_id = p_match_id AND winner_id IS NULL
  ORDER BY set_number DESC
  LIMIT 1;
  
  -- Get the last point
  SELECT * INTO v_last_point
  FROM match_points
  WHERE match_id = p_match_id
  ORDER BY timestamp DESC
  LIMIT 1;
  
  IF v_last_point IS NULL THEN
    RETURN NEXT;
    RETURN;
  END IF;
  
  -- If current set has 0-0 score, we need to restore previous set
  IF v_current_set IS NOT NULL AND v_current_set.player1_score = 0 AND v_current_set.player2_score = 0 THEN
    -- Get the previous completed set
    SELECT * INTO v_previous_set
    FROM match_sets
    WHERE match_id = p_match_id AND winner_id IS NOT NULL
    ORDER BY set_number DESC
    LIMIT 1;
    
    IF v_previous_set IS NOT NULL THEN
      -- Delete the empty current set
      DELETE FROM match_sets WHERE id = v_current_set.id;
      
      -- Restore the previous set to active
      UPDATE match_sets
      SET winner_id = NULL, ended_at = NULL, duration_seconds = NULL
      WHERE id = v_previous_set.id;
      
      -- Restore the score to before the last point
      UPDATE match_sets
      SET 
        player1_score = v_last_point.player1_score_after - CASE WHEN v_last_point.scorer = 'player1' THEN 1 ELSE 0 END,
        player2_score = v_last_point.player2_score_after - CASE WHEN v_last_point.scorer = 'player2' THEN 1 ELSE 0 END
      WHERE id = v_previous_set.id;
      
      -- If match was completed, revert status
      UPDATE matches
      SET status = 'in_progress', winner_id = NULL, end_time = NULL, updated_at = NOW()
      WHERE id = p_match_id AND status = 'completed';
      
      restored_set_id := v_previous_set.id;
      previous_set_restored := TRUE;
    END IF;
  ELSE
    -- Normal undo within current set
    UPDATE match_sets
    SET 
      player1_score = v_last_point.player1_score_after - CASE WHEN v_last_point.scorer = 'player1' THEN 1 ELSE 0 END,
      player2_score = v_last_point.player2_score_after - CASE WHEN v_last_point.scorer = 'player2' THEN 1 ELSE 0 END
    WHERE id = v_last_point.set_id;
    
    restored_set_id := v_last_point.set_id;
  END IF;
  
  -- Delete the last point
  DELETE FROM match_points WHERE id = v_last_point.id;
  
  success := TRUE;
  RETURN NEXT;
END;
$function$;

-- Grant execute on the helper function
GRANT EXECUTE ON FUNCTION verify_match_organizer TO authenticated;