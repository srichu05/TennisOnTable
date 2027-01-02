import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Medal,
  Swords,
  Trophy,
  UserRound,
} from "lucide-react";
import { MainLayout } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { useMyParticipant, useParticipantWithMatches } from "@/hooks/useParticipants";
import { useEnrollInTournament, useTournamentWithParticipants, useTournaments } from "@/hooks/useTournaments";
import { getTournamentStages } from "@/lib/tournamentJourney";
import {
  clearOrganizerRequestIntent,
  getOrganizerRequestIntent,
} from "@/hooks/useOrganizerApprovals";
import { OrganizerAccessRequestCard } from "@/components/settings/OrganizerAccessRequestCard";

export default function ParticipantDashboard() {
  const { user, isOrganizer, organizerRequestStatus } = useAuth();
  const { data: tournaments = [], isLoading: tournamentsLoading } = useTournaments();
  const { data: participant, isLoading: participantLoading } = useMyParticipant();
  const { data: participantDetails, isLoading: participantDetailsLoading } =
    useParticipantWithMatches(participant?.id);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [displayName, setDisplayName] = useState(user?.fullName ?? "");
  const [requestIntentPrompt, setRequestIntentPrompt] = useState<boolean>(() =>
    getOrganizerRequestIntent()
  );
  const enroll = useEnrollInTournament();

  const showHighlightedRequest =
    requestIntentPrompt &&
    !isOrganizer &&
    organizerRequestStatus !== "PENDING" &&
    organizerRequestStatus !== "APPROVED";

  const activeTournament = useMemo(
    () =>
      tournaments
        .filter((tournament) => tournament.status === "active")
        .sort(
          (a, b) =>
            new Date(a.start_date).getTime() - new Date(b.start_date).getTime()
        )[0],
    [tournaments]
  );
  const archivedTournament = participantDetails?.tournaments.find(
    (item) => item.status === "completed"
  );
  const selectedTournament = activeTournament ?? archivedTournament;
  const { data: tournament, isLoading: detailsLoading } =
    useTournamentWithParticipants(selectedTournament?.id);
  const registration = tournament?.participants.find(
    (item) =>
      (item.user_id === user?.id || item.id === participant?.id) &&
      item.registrationStatus !== "withdrawn"
  );
  const participantTeamIds = new Set(
    tournament?.teams
      .filter((team) =>
        team.members.some((member) => member.participant_id === participant?.id)
      )
      .map((team) => team.id) ?? []
  );
  const ownMatches =
    tournament?.matches.filter(
      (match) =>
        match.player1_id === participant?.id ||
        match.player2_id === participant?.id ||
        (match.team1_id && participantTeamIds.has(match.team1_id)) ||
        (match.team2_id && participantTeamIds.has(match.team2_id))
    ) ?? [];
  const liveMatches = ownMatches.filter((match) => match.status === "in_progress");
  const upcomingMatches = ownMatches.filter((match) =>
    ["scheduled", "paused"].includes(match.status)
  );
  const completedMatches = ownMatches.filter((match) => match.status === "completed");
  const tournamentStages = tournament
    ? getTournamentStages({
        tournament,
        participants: tournament.participants.filter((entry) => entry.registrationStatus !== "withdrawn").length,
        teams: tournament.teams.length,
        matches: tournament.matches,
      })
    : [];
  const participantStages = [
    { title: "Join tournament", complete: Boolean(registration) },
    { title: "Check registration", complete: Boolean(registration) },
    { title: "Follow your schedule", complete: ownMatches.length > 0 },
    { title: "Follow live matches", complete: liveMatches.length > 0 || completedMatches.length > 0 },
    { title: "Review your performance", complete: completedMatches.length > 0 },
  ];
  const isLoading =
    tournamentsLoading || participantLoading || participantDetailsLoading || detailsLoading;
  const myTeam = tournament?.teams.find((team) =>
    team.members.some((member) => member.participant_id === participant?.id)
  );

  const handleRegister = () => {
    if (!activeTournament || displayName.trim().length < 2) return;
    enroll.mutate({
      tournamentId: activeTournament.id,
      name: displayName.trim(),
    }, {
      onSuccess: () => setDialogOpen(false),
    });
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-5xl space-y-6">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </MainLayout>
    );
  }

  const currentUserName = user?.fullName || user?.email?.split("@")[0] || "Player";

  return (
    <MainLayout>
      <div className="mx-auto max-w-5xl space-y-7">
        <header>
          <p className="text-sm font-medium text-primary">Participant home</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Welcome, {currentUserName}
          </h1>
          <p className="mt-2 text-muted-foreground">
            Find your next step, keep track of your matches and review your results here.
          </p>
        </header>

        <OrganizerAccessRequestCard
          highlightedFromLogin={showHighlightedRequest}
          onDismissHighlight={() => {
            clearOrganizerRequestIntent();
            setRequestIntentPrompt(false);
          }}
        />

        {!selectedTournament ? (
          <Card>
            <CardContent className="flex items-start gap-4 py-8">
              <Trophy className="mt-1 h-5 w-5 shrink-0 text-primary" />
              <div>
                <h2 className="font-semibold">No active tournament is open yet</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  When the organizer opens registration, the tournament and your registration
                  action will appear here.
                </p>
                {participant && (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <span className="text-sm text-muted-foreground">
                      Lifetime record: {participant.matches_won} wins from{" "}
                      {participant.matches_played} matches
                    </span>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/participants/${participant.id}`}>View match history</Link>
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="border-b bg-muted/20">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-primary/10 p-2.5 text-primary">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle>{selectedTournament.name}</CardTitle>
                      <CardDescription className="mt-1 capitalize">
                        {selectedTournament.type} ·{" "}
                        {new Date(selectedTournament.start_date).toLocaleDateString()}
                      </CardDescription>
                    </div>
                  </div>
                  {selectedTournament.status === "completed" ? (
                    <Badge variant="secondary" className="w-fit">Archived tournament</Badge>
                  ) : registration ? (
                    <Badge variant="secondary" className="w-fit capitalize">
                      {registration.registrationStatus}
                    </Badge>
                  ) : activeTournament?.id === selectedTournament.id ? (
                    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                      <DialogTrigger asChild>
                        <Button
                          disabled={
                            selectedTournament.current_participants >=
                            selectedTournament.max_participants
                          }
                        >
                          {selectedTournament.current_participants >=
                          selectedTournament.max_participants
                            ? "Registration full"
                            : "Join tournament"}
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Register for {selectedTournament.name}</DialogTitle>
                          <DialogDescription>
                            Confirm the name organizers and opponents will see. Your account email
                            is used for registration.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-2 py-2">
                          <Label htmlFor="participant-display-name">Participant name</Label>
                          <Input
                            id="participant-display-name"
                            value={displayName}
                            onChange={(event) => setDisplayName(event.target.value)}
                            autoComplete="name"
                            maxLength={100}
                          />
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button
                            onClick={handleRegister}
                            disabled={displayName.trim().length < 2 || enroll.isPending}
                          >
                            {enroll.isPending ? "Registering…" : "Confirm registration"}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap gap-5 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" />
                    {selectedTournament.current_participants} / {selectedTournament.max_participants} spots
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <UserRound className="h-4 w-4" />
                    {myTeam ? `Team: ${myTeam.name}` : registration ? "No team assigned" : "Not registered"}
                  </span>
                </div>
                {registration && (
                  <p className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
                    Your registration is {registration.registrationStatus}. The organizer manages
                    the schedule and any team assignments.
                  </p>
                )}
              </CardContent>
            </Card>

            <section aria-labelledby="participant-journey-title" className="space-y-4">
              <div className="flex flex-col gap-1">
                <h2 id="participant-journey-title" className="text-lg font-semibold">
                  Your tournament guide
                </h2>
                <p className="text-sm text-muted-foreground">
                  Five simple steps take you from registration to your final results.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {participantStages.map((stage, index) => (
                  <div key={stage.title} className="rounded-lg border p-4">
                    <div className="flex items-center gap-2">
                      {stage.complete ? (
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="text-xs text-muted-foreground">Step {index + 1}</span>
                    </div>
                    <p className="mt-3 text-sm font-medium">{stage.title}</p>
                  </div>
                ))}
              </div>
              <Progress
                value={
                  participantStages.length
                    ? (participantStages.filter((stage) => stage.complete).length /
                        participantStages.length) *
                      100
                    : 0
                }
                aria-label="Participant journey progress"
                className="h-2"
              />
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Swords className="h-4 w-4" />
                    Your matches
                  </CardTitle>
                  <CardDescription>
                    Live scores, upcoming fixtures and completed results.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {liveMatches.length + upcomingMatches.length + completedMatches.length === 0 ? (
                    <p className="rounded-md bg-muted/50 p-4 text-sm text-muted-foreground">
                      {registration
                        ? "Your matches will appear after the organizer publishes fixtures."
                        : "Register to be included in the tournament schedule."}
                    </p>
                  ) : (
                    [...liveMatches, ...upcomingMatches, ...completedMatches].map((match) => {
                      const opponent = match.team1_id || match.team2_id
                        ? match.team1_id && participantTeamIds.has(match.team1_id)
                          ? match.team2?.name
                          : match.team1?.name
                        : match.player1_id === participant?.id
                          ? match.player2?.name
                          : match.player1?.name;
                      const isLive = match.status === "in_progress";
                      const isComplete = match.status === "completed";
                      return (
                        <Link
                          key={match.id}
                          to={isComplete ? `/matches/${match.id}/history` : `/matches/${match.id}`}
                          className="flex items-center justify-between gap-3 rounded-md border p-3 transition-colors hover:bg-muted/40"
                        >
                          <div>
                            <p className="font-medium">
                              {opponent ? `vs ${opponent}` : match.round}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {match.round}
                              {match.scheduled_time
                                ? ` · ${new Date(match.scheduled_time).toLocaleString()}`
                                : ""}
                              {match.court ? ` · ${match.court}` : ""}
                            </p>
                          </div>
                          <Badge variant={isLive ? "destructive" : "secondary"}>
                            {isLive ? "Live" : isComplete ? "Result" : "Scheduled"}
                          </Badge>
                        </Link>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Medal className="h-4 w-4" />
                    Your performance
                  </CardTitle>
                  <CardDescription>Personal record and tournament standings.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {participant ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-md bg-muted/50 p-3">
                        <p className="text-2xl font-semibold">{participant.matches_played}</p>
                        <p className="text-xs text-muted-foreground">Matches played</p>
                      </div>
                      <div className="rounded-md bg-muted/50 p-3">
                        <p className="text-2xl font-semibold">{participant.matches_won}</p>
                        <p className="text-xs text-muted-foreground">Matches won</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Your stats will appear after you register and play a match.
                    </p>
                  )}
                  {tournamentStages.length > 0 && (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock3 className="h-4 w-4" />
                      Tournament stage:{" "}
                      {tournamentStages.find((stage) => !stage.complete)?.title ??
                        "Results and archive"}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="default">
                      <Link to="/my-analytics">
                        My Analytics <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/leaderboards">
                        View standings <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                    {participant && (
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/participants/${participant.id}`}>Player profile</Link>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </section>
          </>
        )}
      </div>
    </MainLayout>
  );
}
