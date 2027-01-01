import { Link } from "react-router-dom";
import { Archive, ArrowRight, CalendarDays, Plus, Trophy, Users } from "lucide-react";
import { MainLayout } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTournaments, useTournamentWithParticipants } from "@/hooks/useTournaments";
import { getNextTournamentAction, getTournamentStages } from "@/lib/tournamentJourney";
import { PendingOrganizerRequestsBanner } from "@/components/dashboard/PendingOrganizerRequestsBanner";
import type { DbTournament } from "@/types/database";

function getTournamentDate(tournament: DbTournament) {
  const start = new Date(tournament.start_date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const end = new Date(tournament.end_date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return start === end ? start : `${start} – ${end}`;
}

export default function Tournaments() {
  const { data: tournaments = [], isLoading, isError } = useTournaments();
  const openTournaments = tournaments
    .filter((tournament) => ["active", "draft"].includes(tournament.status))
    .sort((a, b) => {
      const priority = (status: DbTournament["status"]) => (status === "active" ? 0 : 1);
      return priority(a.status) - priority(b.status) ||
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  const primary = openTournaments[0];
  const archived = tournaments
    .filter((tournament) => ["completed", "cancelled"].includes(tournament.status))
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  const { data: details, isLoading: detailsLoading } = useTournamentWithParticipants(primary?.id);

  const stages = details
    ? getTournamentStages({
        tournament: details,
        participants: details.participants.filter((participant) => participant.registrationStatus !== "withdrawn").length,
        teams: details.teams?.length ?? 0,
        matches: details.matches,
      })
    : [];
  const nextAction =
    primary && details
      ? getNextTournamentAction(primary.id, stages, details.matches)
      : null;
  const completedStages = stages.filter((stage) => stage.complete).length;

  return (
    <MainLayout>
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Organizer workspace</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Tournament workspace</h1>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              One place to set up the event, manage players, run matches and publish results.
            </p>
          </div>
          {!primary && (
            <Button asChild>
              <Link to="/tournaments/create">
                <Plus className="mr-2 h-4 w-4" />
                Set up a tournament
              </Link>
            </Button>
          )}
        </header>

        <PendingOrganizerRequestsBanner />

        {isError && (
          <Card>
            <CardContent className="py-6 text-sm text-destructive">
              Tournament data couldn’t be loaded. Refresh the page to try again.
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <Card>
            <CardHeader>
              <Skeleton className="h-7 w-64" />
              <Skeleton className="h-4 w-96 max-w-full" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
        ) : primary ? (
          <section aria-labelledby="primary-tournament-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="primary-tournament-heading" className="text-lg font-semibold">
                  Your primary tournament
                </h2>
                <p className="text-sm text-muted-foreground">
                  Finish this event before starting another one.
                </p>
              </div>
              <Badge variant={primary.status === "active" ? "default" : "secondary"}>
                {primary.status === "active" ? "In progress" : "Setup"}
              </Badge>
            </div>

            <Card className="overflow-hidden">
              <CardHeader className="border-b bg-muted/20">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-primary/10 p-2.5 text-primary">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-xl">{primary.name}</CardTitle>
                      <CardDescription className="mt-1">
                        {primary.type} · {primary.tournament_number}
                      </CardDescription>
                    </div>
                  </div>
                  <Button asChild variant="outline">
                    <Link to={`/tournaments/${primary.id}`}>
                      Open workspace <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-6 p-5 sm:p-6">
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" />
                    {getTournamentDate(primary)}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    {primary.current_participants} / {primary.max_participants} registered
                  </span>
                </div>

                {detailsLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : details && nextAction ? (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">Tournament progress</span>
                        <span className="text-muted-foreground">
                          {completedStages} of {stages.length} stages
                        </span>
                      </div>
                      <Progress
                        value={stages.length ? (completedStages / stages.length) * 100 : 0}
                        aria-label="Tournament setup progress"
                        className="h-2"
                      />
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {stages.map((stage, index) => (
                          <Tooltip key={stage.id}>
                            <TooltipTrigger asChild>
                              <div className="flex items-center gap-2 rounded-md border p-3 text-sm">
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                                    stage.complete
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  {stage.complete ? "✓" : index + 1}
                                </span>
                                <span className={stage.complete ? "text-foreground" : "text-muted-foreground"}>
                                  {stage.title}
                                </span>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>{stage.description}</TooltipContent>
                          </Tooltip>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 rounded-lg bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                          Next action
                        </p>
                        <p className="mt-1 font-medium">{nextAction.title}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{nextAction.description}</p>
                      </div>
                      <Button asChild className="shrink-0">
                        <Link to={nextAction.href}>
                          Continue <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Open the tournament workspace to continue setup and view participants, fixtures,
                    matches and results.
                  </p>
                )}
              </CardContent>
            </Card>
          </section>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-start gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-primary/10 p-2.5 text-primary">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold">Start with one tournament</h2>
                  <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                    Set the dates, format, registration limit and match rules. Then follow the guided
                    steps to prepare and run the event.
                  </p>
                </div>
              </div>
              <Button asChild>
                <Link to="/tournaments/create">
                  Set up tournament <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {openTournaments.length > 1 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Other open tournaments</h2>
            <p className="text-sm text-muted-foreground">
              These existing events remain available. Complete or cancel them before starting another.
            </p>
            <div className="divide-y rounded-lg border">
              {openTournaments.slice(1).map((tournament) => (
                <Link
                  key={tournament.id}
                  to={`/tournaments/${tournament.id}`}
                  className="flex flex-col gap-2 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-medium">{tournament.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {tournament.status} · {getTournamentDate(tournament)} ·{" "}
                    {tournament.current_participants}/{tournament.max_participants} players
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {archived.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Archive className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-lg font-semibold">Tournament archive</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Completed and cancelled tournaments stay available for results and review.
            </p>
            <div className="divide-y rounded-lg border">
              {archived.map((tournament) => (
                <Link
                  key={tournament.id}
                  to={`/tournaments/${tournament.id}`}
                  className="flex flex-col gap-2 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-medium">{tournament.name}</span>
                  <span className="text-sm capitalize text-muted-foreground">
                    {tournament.status} · {getTournamentDate(tournament)} ·{" "}
                    {tournament.current_participants} players
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </MainLayout>
  );
}
