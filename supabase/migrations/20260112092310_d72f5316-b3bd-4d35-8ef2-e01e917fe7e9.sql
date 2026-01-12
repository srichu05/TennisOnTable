-- Enable real-time for match-related tables
ALTER PUBLICATION supabase_realtime ADD TABLE matches;
ALTER PUBLICATION supabase_realtime ADD TABLE match_sets;
ALTER PUBLICATION supabase_realtime ADD TABLE match_points;

-- Use REPLICA IDENTITY FULL for complete row data in real-time updates
ALTER TABLE matches REPLICA IDENTITY FULL;
ALTER TABLE match_sets REPLICA IDENTITY FULL;
ALTER TABLE match_points REPLICA IDENTITY FULL;

-- Add indexes for real-time query performance
CREATE INDEX IF NOT EXISTS idx_matches_status_tournament ON matches(status, tournament_id);
CREATE INDEX IF NOT EXISTS idx_match_sets_match_set ON match_sets(match_id, set_number);
CREATE INDEX IF NOT EXISTS idx_match_points_match_set ON match_points(match_id, set_id);

-- Create a function to start a match
CREATE OR REPLACE FUNCTION start_match(p_match_id UUID)
RETURNS matches AS $$
DECLARE
  v_match matches;
  v_set_id UUID;
BEGIN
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create a function to record a point with automatic set/match completion
CREATE OR REPLACE FUNCTION record_point(
  p_match_id UUID,
  p_scorer TEXT, -- 'player1' or 'player2'
  p_points_to_win INT DEFAULT 11,
  p_sets_to_win INT DEFAULT 3
)
RETURNS TABLE (
  match_status match_status,
  set_completed BOOLEAN,
  match_completed BOOLEAN,
  current_set_id UUID,
  new_set_id UUID
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create a function to undo the last point
CREATE OR REPLACE FUNCTION undo_last_point(p_match_id UUID)
RETURNS TABLE (
  success BOOLEAN,
  restored_set_id UUID,
  previous_set_restored BOOLEAN
) AS $$
DECLARE
  v_last_point match_points;
  v_current_set match_sets;
  v_previous_set match_sets;
BEGIN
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create function to pause/resume match
CREATE OR REPLACE FUNCTION toggle_match_pause(p_match_id UUID)
RETURNS matches AS $$
DECLARE
  v_match matches;
BEGIN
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION start_match TO authenticated;
GRANT EXECUTE ON FUNCTION record_point TO authenticated;
GRANT EXECUTE ON FUNCTION undo_last_point TO authenticated;
GRANT EXECUTE ON FUNCTION toggle_match_pause TO authenticated;