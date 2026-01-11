-- Create enums for tournament types and statuses
CREATE TYPE public.tournament_type AS ENUM ('singles', 'doubles', 'teams');
CREATE TYPE public.tournament_status AS ENUM ('draft', 'active', 'completed', 'cancelled');
CREATE TYPE public.match_status AS ENUM ('scheduled', 'in_progress', 'paused', 'completed', 'cancelled');
CREATE TYPE public.skill_level AS ENUM ('beginner', 'intermediate', 'advanced', 'professional');
CREATE TYPE public.registration_status AS ENUM ('registered', 'confirmed', 'withdrawn');

-- =====================================================
-- PARTICIPANTS TABLE
-- =====================================================
CREATE TABLE public.participants (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    avatar_url TEXT,
    skill_level public.skill_level NOT NULL DEFAULT 'beginner',
    preferred_categories public.tournament_type[] DEFAULT ARRAY['singles']::public.tournament_type[],
    matches_played INTEGER NOT NULL DEFAULT 0,
    matches_won INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;

-- Participants policies
CREATE POLICY "Anyone can view participants"
ON public.participants FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can create participants"
ON public.participants FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'organizer'));

CREATE POLICY "Organizers can update participants"
ON public.participants FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'organizer'));

CREATE POLICY "Organizers can delete participants"
ON public.participants FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'organizer'));

-- =====================================================
-- TOURNAMENTS TABLE
-- =====================================================
CREATE TABLE public.tournaments (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    tournament_number TEXT NOT NULL UNIQUE,
    type public.tournament_type NOT NULL DEFAULT 'singles',
    status public.tournament_status NOT NULL DEFAULT 'draft',
    points_per_set INTEGER NOT NULL DEFAULT 11 CHECK (points_per_set IN (11, 21)),
    number_of_sets INTEGER NOT NULL DEFAULT 3 CHECK (number_of_sets IN (3, 5, 7)),
    max_participants INTEGER NOT NULL DEFAULT 16,
    current_participants INTEGER NOT NULL DEFAULT 0,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    organizer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT valid_dates CHECK (end_date >= start_date)
);

ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;

-- Tournaments policies
CREATE POLICY "Anyone can view tournaments"
ON public.tournaments FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can create tournaments"
ON public.tournaments FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'organizer') AND auth.uid() = organizer_id);

CREATE POLICY "Organizers can update their tournaments"
ON public.tournaments FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'organizer') AND auth.uid() = organizer_id);

CREATE POLICY "Organizers can delete their tournaments"
ON public.tournaments FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'organizer') AND auth.uid() = organizer_id);

-- =====================================================
-- TOURNAMENT_PARTICIPANTS TABLE (linking table)
-- =====================================================
CREATE TABLE public.tournament_participants (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    registration_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    status public.registration_status NOT NULL DEFAULT 'registered',
    seed_number INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(tournament_id, participant_id)
);

ALTER TABLE public.tournament_participants ENABLE ROW LEVEL SECURITY;

-- Tournament participants policies
CREATE POLICY "Anyone can view tournament participants"
ON public.tournament_participants FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can manage tournament participants"
ON public.tournament_participants FOR INSERT
TO authenticated
WITH CHECK (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

CREATE POLICY "Organizers can update tournament participants"
ON public.tournament_participants FOR UPDATE
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

CREATE POLICY "Organizers can delete tournament participants"
ON public.tournament_participants FOR DELETE
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

-- =====================================================
-- TEAMS TABLE
-- =====================================================
CREATE TABLE public.teams (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
    captain_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE RESTRICT,
    matches_played INTEGER NOT NULL DEFAULT 0,
    matches_won INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(tournament_id, name)
);

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

-- Teams policies
CREATE POLICY "Anyone can view teams"
ON public.teams FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can manage teams"
ON public.teams FOR INSERT
TO authenticated
WITH CHECK (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

CREATE POLICY "Organizers can update teams"
ON public.teams FOR UPDATE
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

CREATE POLICY "Organizers can delete teams"
ON public.teams FOR DELETE
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

-- =====================================================
-- TEAM_MEMBERS TABLE
-- =====================================================
CREATE TABLE public.team_members (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 1,
    is_substitute BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(team_id, participant_id),
    UNIQUE(team_id, position)
);

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- Team members policies
CREATE POLICY "Anyone can view team members"
ON public.team_members FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can manage team members"
ON public.team_members FOR ALL
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (
        SELECT 1 FROM public.teams t
        JOIN public.tournaments tr ON t.tournament_id = tr.id
        WHERE t.id = team_id AND tr.organizer_id = auth.uid()
    )
);

-- =====================================================
-- MATCHES TABLE
-- =====================================================
CREATE TABLE public.matches (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
    round TEXT NOT NULL,
    match_order INTEGER NOT NULL DEFAULT 1,
    player1_id UUID REFERENCES public.participants(id) ON DELETE SET NULL,
    player2_id UUID REFERENCES public.participants(id) ON DELETE SET NULL,
    team1_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    team2_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
    winner_id UUID,
    status public.match_status NOT NULL DEFAULT 'scheduled',
    scheduled_time TIMESTAMP WITH TIME ZONE,
    actual_start_time TIMESTAMP WITH TIME ZONE,
    end_time TIMESTAMP WITH TIME ZONE,
    court TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

-- Matches policies
CREATE POLICY "Anyone can view matches"
ON public.matches FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can create matches"
ON public.matches FOR INSERT
TO authenticated
WITH CHECK (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

CREATE POLICY "Organizers can update matches"
ON public.matches FOR UPDATE
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

CREATE POLICY "Organizers can delete matches"
ON public.matches FOR DELETE
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (SELECT 1 FROM public.tournaments WHERE id = tournament_id AND organizer_id = auth.uid())
);

-- =====================================================
-- MATCH_SETS TABLE
-- =====================================================
CREATE TABLE public.match_sets (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    set_number INTEGER NOT NULL,
    player1_score INTEGER NOT NULL DEFAULT 0,
    player2_score INTEGER NOT NULL DEFAULT 0,
    winner_id UUID,
    duration_seconds INTEGER,
    started_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(match_id, set_number)
);

ALTER TABLE public.match_sets ENABLE ROW LEVEL SECURITY;

-- Match sets policies
CREATE POLICY "Anyone can view match sets"
ON public.match_sets FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can manage match sets"
ON public.match_sets FOR ALL
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (
        SELECT 1 FROM public.matches m
        JOIN public.tournaments t ON m.tournament_id = t.id
        WHERE m.id = match_id AND t.organizer_id = auth.uid()
    )
);

-- =====================================================
-- MATCH_POINTS TABLE
-- =====================================================
CREATE TABLE public.match_points (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    set_id UUID NOT NULL REFERENCES public.match_sets(id) ON DELETE CASCADE,
    point_number INTEGER NOT NULL,
    scorer TEXT NOT NULL CHECK (scorer IN ('player1', 'player2')),
    player1_score_after INTEGER NOT NULL,
    player2_score_after INTEGER NOT NULL,
    is_deuce BOOLEAN NOT NULL DEFAULT false,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.match_points ENABLE ROW LEVEL SECURITY;

-- Match points policies
CREATE POLICY "Anyone can view match points"
ON public.match_points FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can manage match points"
ON public.match_points FOR ALL
TO authenticated
USING (
    public.has_role(auth.uid(), 'organizer') AND 
    EXISTS (
        SELECT 1 FROM public.matches m
        JOIN public.tournaments t ON m.tournament_id = t.id
        WHERE m.id = match_id AND t.organizer_id = auth.uid()
    )
);

-- =====================================================
-- ACTIVITIES TABLE (for activity feed)
-- =====================================================
CREATE TABLE public.activities (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('match_completed', 'tournament_created', 'participant_registered', 'match_started')),
    description TEXT NOT NULL,
    tournament_id UUID REFERENCES public.tournaments(id) ON DELETE CASCADE,
    match_id UUID REFERENCES public.matches(id) ON DELETE CASCADE,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view activities"
ON public.activities FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Organizers can create activities"
ON public.activities FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'organizer'));

-- =====================================================
-- TRIGGERS FOR updated_at
-- =====================================================
CREATE TRIGGER update_participants_updated_at
    BEFORE UPDATE ON public.participants
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tournaments_updated_at
    BEFORE UPDATE ON public.tournaments
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_teams_updated_at
    BEFORE UPDATE ON public.teams
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_matches_updated_at
    BEFORE UPDATE ON public.matches
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- FUNCTION: Update tournament participant count
-- =====================================================
CREATE OR REPLACE FUNCTION public.update_tournament_participant_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.tournaments 
        SET current_participants = current_participants + 1
        WHERE id = NEW.tournament_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.tournaments 
        SET current_participants = current_participants - 1
        WHERE id = OLD.tournament_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER update_participant_count_on_insert
    AFTER INSERT ON public.tournament_participants
    FOR EACH ROW
    EXECUTE FUNCTION public.update_tournament_participant_count();

CREATE TRIGGER update_participant_count_on_delete
    AFTER DELETE ON public.tournament_participants
    FOR EACH ROW
    EXECUTE FUNCTION public.update_tournament_participant_count();

-- =====================================================
-- FUNCTION: Generate tournament number
-- =====================================================
CREATE OR REPLACE FUNCTION public.generate_tournament_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    year_prefix TEXT;
    seq_num INTEGER;
BEGIN
    year_prefix := to_char(now(), 'YYYY');
    SELECT COALESCE(MAX(CAST(SUBSTRING(tournament_number FROM 6) AS INTEGER)), 0) + 1
    INTO seq_num
    FROM public.tournaments
    WHERE tournament_number LIKE year_prefix || '-%';
    
    NEW.tournament_number := year_prefix || '-' || LPAD(seq_num::TEXT, 4, '0');
    RETURN NEW;
END;
$$;

CREATE TRIGGER set_tournament_number
    BEFORE INSERT ON public.tournaments
    FOR EACH ROW
    WHEN (NEW.tournament_number IS NULL OR NEW.tournament_number = '')
    EXECUTE FUNCTION public.generate_tournament_number();

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX idx_tournaments_organizer ON public.tournaments(organizer_id);
CREATE INDEX idx_tournaments_status ON public.tournaments(status);
CREATE INDEX idx_tournaments_dates ON public.tournaments(start_date, end_date);

CREATE INDEX idx_participants_user ON public.participants(user_id);
CREATE INDEX idx_participants_skill ON public.participants(skill_level);

CREATE INDEX idx_tournament_participants_tournament ON public.tournament_participants(tournament_id);
CREATE INDEX idx_tournament_participants_participant ON public.tournament_participants(participant_id);

CREATE INDEX idx_teams_tournament ON public.teams(tournament_id);
CREATE INDEX idx_team_members_team ON public.team_members(team_id);

CREATE INDEX idx_matches_tournament ON public.matches(tournament_id);
CREATE INDEX idx_matches_status ON public.matches(status);
CREATE INDEX idx_matches_scheduled ON public.matches(scheduled_time);

CREATE INDEX idx_match_sets_match ON public.match_sets(match_id);
CREATE INDEX idx_match_points_match ON public.match_points(match_id);
CREATE INDEX idx_match_points_set ON public.match_points(set_id);

CREATE INDEX idx_activities_tournament ON public.activities(tournament_id);
CREATE INDEX idx_activities_created ON public.activities(created_at DESC);