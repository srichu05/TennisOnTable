import { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Trophy,
  Users,
  Calendar,
  Play,
  ArrowLeft,
  MoreVertical,
  UserPlus,
  ArrowRight,
  Trash2,
  Eye,
  Tv,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  useTournamentWithParticipants,
  useUpdateTournament,
} from "@/hooks/useTournaments";
import {
  useParticipants,
  useRegisterParticipant,
  useUnregisterParticipant,
  useUpdateRegistrationStatus,
} from "@/hooks/useParticipants";
import { exportTournamentResults } from "@/lib/csvExport";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { getNextTournamentAction, getTournamentStages } from "@/lib/tournamentJourney";
import { SpectatorStreamCard } from "@/components/tournament/SpectatorStreamCard";

export default function TournamentDetails() {
  const { id } = useParams();
  const location = useLocation();
  const { toast } = useToast();

  const { data: tournament, isLoading } = useTournamentWithParticipants(id);
  const { data: allParticipants = [] } = useParticipants();
  const updateTournament = useUpdateTournament();
  const registerParticipant = useRegisterParticipant();
  const unregisterParticipant = useUnregisterParticipant();
  const updateRegistrationStatus = useUpdateRegistrationStatus();

  const [registerOpen, setRegisterOpen] = useState(false);
  const [selectedParticipantId, setSelectedParticipantId] = useState("");
  const [activeTab, setActiveTab] = useState("participants");
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupValues, setSetupValues] = useState({
    name: "",
    type: "singles" as "singles" | "doubles" | "teams",
    pointsPerSet: "11",
    numberOfSets: "3",
    maxParticipants: "16",
    startDate: "",
    endDate: "",
  });

  useEffect(() => {
    const requestedTab = location.hash.slice(1);
    if (["setup", "participants", "teams", "fixtures", "matches", "results"].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [location.hash]);

  const availableParticipants = useMemo(() => {
    const registeredIds = new Set((tournament?.participants || []).map((p) => p.id));
    return allParticipants.filter((p) => !registeredIds.has(p.id));
  }, [allParticipants, tournament?.participants]);

  const standings = useMemo(() => {
    if (!tournament) return [];
    const statsMap = new Map<
      string,
      { id: string; name: string; wins: number; losses: number; status: string }
    >();

    for (const p of tournament.participants) {
      statsMap.set(p.id, {
        id: p.id,
        name: p.name,
        wins: 0,
        losses: 0,
        status: p.registrationStatus || "registered",
      });
    }

    for (const m of tournament.matches || []) {
      if (m.status !== "completed" || !m.player1 || !m.player2) continue;
      const p1 = statsMap.get(m.player1.id) || {
        id: m.player1.id,
        name: m.player1.name,
        wins: 0,
        losses: 0,
        status: "registered",
      };
      const p2 = statsMap.get(m.player2.id) || {
        id: m.player2.id,
        name: m.player2.name,
        wins: 0,
        losses: 0,
        status: "registered",
      };
      if (m.winner_id === "player1") {
        p1.wins += 1;
        p2.losses += 1;
      } else if (m.winner_id === "player2") {
        p2.wins += 1;
        p1.losses += 1;
      }
      statsMap.set(p1.id, p1);
      statsMap.set(p2.id, p2);
    }

    return Array.from(statsMap.values()).sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  }, [tournament]);

  const stages = tournament
    ? getTournamentStages({
        tournament,
        participants: tournament.participants.filter((participant) => participant.registrationStatus !== "withdrawn").length,
        teams: tournament.teams.length,
        matches: tournament.matches,
      })
    : [];
  const nextAction =
    tournament && id
      ? getNextTournamentAction(id, stages, tournament.matches)
      : null;

  const handleRegister = async () => {
    if (!id || !selectedParticipantId) return;
    await registerParticipant.mutateAsync({
      tournamentId: id,
      participantId: selectedParticipantId,
    });
    setSelectedParticipantId("");
    setRegisterOpen(false);
  };

  const handleStatusToggle = async () => {
    if (!tournament) return;
    const nextStatus =
      tournament.status === "draft"
        ? "active"
        : tournament.status === "active"
          ? "completed"
          : tournament.status === "cancelled"
            ? "active"
            : null;
    if (!nextStatus) return;
    await updateTournament.mutateAsync({
      id: tournament.id,
      updates: { status: nextStatus },
    });
  };

  const openSetupEditor = () => {
    if (!tournament) return;
    setSetupValues({
      name: tournament.name,
      type: tournament.type,
      pointsPerSet: String(tournament.points_per_set),
      numberOfSets: String(tournament.number_of_sets),
      maxParticipants: String(tournament.max_participants),
      startDate: tournament.start_date.slice(0, 10),
      endDate: tournament.end_date.slice(0, 10),
    });
    setSetupOpen(true);
  };

  const saveSetup = () => {
    if (!tournament) return;
    updateTournament.mutate(
      {
        id: tournament.id,
        updates: {
          name: setupValues.name.trim(),
          type: setupValues.type,
          points_per_set: Number(setupValues.pointsPerSet) as 11 | 21,
          number_of_sets: Number(setupValues.numberOfSets) as 3 | 5 | 7,
          max_participants: Number(setupValues.maxParticipants),
          start_date: setupValues.startDate,
          end_date: setupValues.endDate,
        },
      },
      { onSuccess: () => setSetupOpen(false) }
    );
  };

  const handleExport = () => {
    if (!tournament) return;
    exportTournamentResults(
      standings.map((s, idx) => ({
        position: idx + 1,
        playerName: s.name,
        matchesPlayed: s.wins + s.losses,
        matchesWon: s.wins,
        matchesLost: s.losses,
        setsWon: 0,
        setsLost: 0,
        pointsWon: 0,
        pointsLost: 0,
      })),
      tournament.name
    );
    toast({ title: "Results Exported", description: "Tournament standings CSV downloaded." });
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="space-y-6">
          <Skeleton className="h-12 w-72" />
          <div className="grid gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-64" />
        </div>
      </MainLayout>
    );
  }

  if (!tournament) {
    return (
      <MainLayout>
        <div className="text-center py-12 space-y-4">
          <Trophy className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Tournament not found</h2>
          <Button asChild variant="outline">
            <Link to="/tournaments">Back to Tournaments</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/tournaments">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Trophy className="h-6 w-6 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-bold tracking-tight">{tournament.name}</h1>
                  <Badge className="bg-accent text-accent-foreground">
                    {tournament.status}
                  </Badge>
                </div>
                <p className="text-muted-foreground capitalize">
                  {tournament.type} Tournament • {tournament.current_participants}/
                  {tournament.max_participants} participants
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tournament.is_public_spectator_enabled !== false && (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/watch/${tournament.id}`}>
                    <Eye className="mr-1.5 h-4 w-4" />
                    Watch
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/tv/${tournament.id}`}>
                    <Tv className="mr-1.5 h-4 w-4" />
                    TV Mode
                  </Link>
                </Button>
              </>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {tournament.status !== "completed" && (
                  <DropdownMenuItem onClick={handleStatusToggle}>
                    {tournament.status === "draft"
                      ? "Open registration"
                      : tournament.status === "active"
                        ? "Complete and archive"
                        : "Reopen Tournament"}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleExport}>Export Results</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {nextAction && (
          <section aria-label="Tournament progress" className="space-y-4 rounded-lg border p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold">Organizer guide</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {stages.filter((stage) => stage.complete).length} of {stages.length} stages complete
                </p>
              </div>
              <div className="w-full sm:max-w-xs">
                <Progress
                  value={
                    stages.length
                      ? (stages.filter((stage) => stage.complete).length / stages.length) * 100
                      : 0
                  }
                  aria-label="Tournament workflow progress"
                  className="h-2"
                />
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {stages.map((stage, index) => (
                <div
                  key={stage.id}
                  className="flex items-start gap-3 rounded-md bg-muted/40 p-3"
                  aria-current={stages.find((item) => !item.complete)?.id === stage.id ? "step" : undefined}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                      stage.complete
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground"
                    }`}
                  >
                    {stage.complete ? "✓" : index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium">{stage.title}</p>
                    <p className="text-xs text-muted-foreground">{stage.description}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 rounded-md border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">Next action</p>
                <p className="mt-1 text-sm font-medium">{nextAction.title}</p>
                <p className="text-xs text-muted-foreground">{nextAction.description}</p>
              </div>
              <Button asChild size="sm">
                <Link to={nextAction.href}>
                  Continue <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </section>
        )}

        {/* Quick Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-2xl font-bold font-mono">
                    {tournament.current_participants}
                  </p>
                  <p className="text-xs text-muted-foreground">Participants</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Play className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-2xl font-bold font-mono">{tournament.number_of_sets}</p>
                  <p className="text-xs text-muted-foreground">Sets per Match</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Trophy className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-2xl font-bold font-mono">{tournament.points_per_set}</p>
                  <p className="text-xs text-muted-foreground">Points per Set</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-2xl font-bold font-mono">
                    {new Date(tournament.start_date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground">Start Date</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="h-auto w-full justify-start overflow-x-auto">
            <TabsTrigger value="setup">Setup</TabsTrigger>
            <TabsTrigger value="participants">Participants</TabsTrigger>
            <TabsTrigger value="teams">Teams</TabsTrigger>
            <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
            <TabsTrigger value="matches">Live & results</TabsTrigger>
            <TabsTrigger value="results">Leaderboard</TabsTrigger>
          </TabsList>

          <TabsContent id="setup" value="setup" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Tournament setup</CardTitle>
                  <CardDescription className="mt-1">
                    Core format and match rules for this event.
                  </CardDescription>
                </div>
                {tournament.status === "draft" && (
                  <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" onClick={openSetupEditor}>
                        Edit settings
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Configure tournament</DialogTitle>
                        <DialogDescription>
                          Confirm the event format, dates, capacity and match rules before opening registration.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-2 sm:grid-cols-2">
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor="setup-name">Tournament name</Label>
                          <Input
                            id="setup-name"
                            value={setupValues.name}
                            onChange={(event) =>
                              setSetupValues((current) => ({ ...current, name: event.target.value }))
                            }
                            minLength={3}
                            maxLength={100}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Format</Label>
                          <Select
                            value={setupValues.type}
                            onValueChange={(value) =>
                              setSetupValues((current) => ({
                                ...current,
                                type: value as typeof current.type,
                              }))
                            }
                            disabled={tournament.participants.length > 0 || tournament.matches.length > 0}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="singles">Singles</SelectItem>
                              <SelectItem value="doubles">Doubles</SelectItem>
                              <SelectItem value="teams">Teams</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Points per set</Label>
                          <Select
                            value={setupValues.pointsPerSet}
                            onValueChange={(value) =>
                              setSetupValues((current) => ({ ...current, pointsPerSet: value }))
                            }
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="11">11 points</SelectItem>
                              <SelectItem value="21">21 points</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Sets per match</Label>
                          <Select
                            value={setupValues.numberOfSets}
                            onValueChange={(value) =>
                              setSetupValues((current) => ({ ...current, numberOfSets: value }))
                            }
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="3">Best of 3</SelectItem>
                              <SelectItem value="5">Best of 5</SelectItem>
                              <SelectItem value="7">Best of 7</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="setup-capacity">Registration capacity</Label>
                          <Input
                            id="setup-capacity"
                            type="number"
                            min={Math.max(2, tournament.current_participants)}
                            max={256}
                            value={setupValues.maxParticipants}
                            onChange={(event) =>
                              setSetupValues((current) => ({
                                ...current,
                                maxParticipants: event.target.value,
                              }))
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="setup-start-date">Start date</Label>
                          <Input
                            id="setup-start-date"
                            type="date"
                            value={setupValues.startDate}
                            onChange={(event) =>
                              setSetupValues((current) => ({ ...current, startDate: event.target.value }))
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="setup-end-date">End date</Label>
                          <Input
                            id="setup-end-date"
                            type="date"
                            min={setupValues.startDate}
                            value={setupValues.endDate}
                            onChange={(event) =>
                              setSetupValues((current) => ({ ...current, endDate: event.target.value }))
                            }
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setSetupOpen(false)}>
                          Cancel
                        </Button>
                        <Button
                          onClick={saveSetup}
                          disabled={
                            setupValues.name.trim().length < 3 ||
                            !setupValues.startDate ||
                            !setupValues.endDate ||
                            setupValues.endDate < setupValues.startDate ||
                            Number(setupValues.maxParticipants) < tournament.current_participants ||
                            Number(setupValues.maxParticipants) > 256 ||
                            updateTournament.isPending
                          }
                        >
                          Save settings
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Format</p>
                  <p className="mt-1 font-medium capitalize">{tournament.type}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Dates</p>
                  <p className="mt-1 font-medium">
                    {new Date(tournament.start_date).toLocaleDateString()} –{" "}
                    {new Date(tournament.end_date).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Match rules</p>
                  <p className="mt-1 font-medium">
                    Best of {tournament.number_of_sets}, {tournament.points_per_set} points per set
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Registration capacity</p>
                  <p className="mt-1 font-medium">
                    {tournament.current_participants} / {tournament.max_participants} participants
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Registration</p>
                  <p className="mt-1 font-medium capitalize">{tournament.status}</p>
                </div>
              </CardContent>
            </Card>
            <SpectatorStreamCard tournament={tournament} />
          </TabsContent>

          <TabsContent id="participants" value="participants" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Tournament Participants</CardTitle>
                  <CardDescription>Players registered for this tournament</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link to="/participants">Participant directory</Link>
                  </Button>
                  <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm">
                        <UserPlus className="mr-2 h-4 w-4" />
                        Register Player
                      </Button>
                    </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Register Participant</DialogTitle>
                      <DialogDescription>
                        Add an existing player to {tournament.name}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2">
                      <Label>Participant</Label>
                      <Select
                        value={selectedParticipantId}
                        onValueChange={setSelectedParticipantId}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select participant" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableParticipants.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} ({p.skill_level})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setRegisterOpen(false)}>
                        Cancel
                      </Button>
                      <Button
                        onClick={handleRegister}
                        disabled={!selectedParticipantId || registerParticipant.isPending}
                      >
                        Register
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {standings.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No participants registered yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {standings.map((participant) => (
                      <div
                        key={participant.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                            {participant.name.charAt(0)}
                          </div>
                          <div>
                            <Link
                              to={`/participants/${participant.id}`}
                              className="font-medium hover:underline"
                            >
                              {participant.name}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {participant.wins}W - {participant.losses}L
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={participant.status === "withdrawn" ? "secondary" : "default"}>
                            {participant.status}
                          </Badge>
                          {participant.status === "registered" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={updateRegistrationStatus.isPending}
                                onClick={() =>
                                  updateRegistrationStatus.mutate({
                                    tournamentId: tournament.id,
                                    participantId: participant.id,
                                    status: "confirmed",
                                  })
                                }
                              >
                                Confirm
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={updateRegistrationStatus.isPending}
                                onClick={() =>
                                  updateRegistrationStatus.mutate({
                                    tournamentId: tournament.id,
                                    participantId: participant.id,
                                    status: "withdrawn",
                                  })
                                }
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          {participant.status === "confirmed" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={updateRegistrationStatus.isPending}
                              onClick={() =>
                                updateRegistrationStatus.mutate({
                                  tournamentId: tournament.id,
                                  participantId: participant.id,
                                  status: "withdrawn",
                                })
                              }
                            >
                              Withdraw
                            </Button>
                          )}
                          {participant.status === "withdrawn" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={updateRegistrationStatus.isPending}
                              onClick={() =>
                                updateRegistrationStatus.mutate({
                                  tournamentId: tournament.id,
                                  participantId: participant.id,
                                  status: "registered",
                                })
                              }
                            >
                              Reinstate
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${participant.name} from tournament`}
                            title="Remove participant"
                            onClick={() =>
                              unregisterParticipant.mutate({
                                tournamentId: tournament.id,
                                participantId: participant.id,
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent id="teams" value="teams" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Teams</CardTitle>
                <CardDescription>
                  {tournament.type === "teams"
                    ? "Organize team entries and review team assignments."
                    : "Team setup is available when the tournament format uses teams."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {tournament.teams.length === 0 ? (
                  <div className="rounded-md bg-muted/40 p-5">
                    <p className="text-sm text-muted-foreground">
                      {tournament.type === "teams"
                        ? "No teams have been created yet. Confirm participants first, then organize them into teams."
                        : "This tournament format does not require team assignments."}
                    </p>
                    {tournament.type === "teams" && (
                      <Button asChild size="sm" className="mt-4" variant="outline">
                        <Link to={`/teams?tournamentId=${tournament.id}`}>
                          Manage teams <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y rounded-md border">
                    {tournament.teams.map((team) => (
                      <Link
                        key={team.id}
                        to={`/teams/${team.id}`}
                        className="flex items-center justify-between p-3 transition-colors hover:bg-muted/40"
                      >
                        <span className="font-medium">{team.name}</span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent id="fixtures" value="fixtures" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Fixtures and scheduling</CardTitle>
                <CardDescription>
                  Generate fixtures, assign match times and courts, then review the schedule before play begins.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  {tournament.matches.length
                    ? `${tournament.matches.length} matches are in the schedule.`
                    : "Fixtures have not been generated yet."}
                </p>
                <Button asChild>
                  <Link to={`/tournaments/${id}/fixtures`}>
                    {tournament.matches.length ? "Review schedule" : "Build schedule"}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent id="matches" value="matches" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Match Schedule</CardTitle>
                <CardDescription>All matches in this tournament</CardDescription>
              </CardHeader>
              <CardContent>
                {tournament.matches.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No matches created yet. Use Manage Fixtures to generate the bracket.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {tournament.matches.map((match) => {
                      const p1Sets = match.sets.filter((s) => s.winner_id === "player1").length;
                      const p2Sets = match.sets.filter((s) => s.winner_id === "player2").length;
                      const score =
                        match.sets.length > 0 ? `${p1Sets}-${p2Sets}` : "-";
                      const p1Name = match.player1?.name || match.team1?.name || "TBD";
                      const p2Name = match.player2?.name || match.team2?.name || "TBD";
                      const targetUrl =
                        match.status === "completed"
                          ? `/matches/${match.id}/history`
                          : `/matches/${match.id}`;

                      return (
                        <Link
                          key={match.id}
                          to={targetUrl}
                          className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                        >
                          <div className="flex items-center gap-4">
                            <span className="text-xs text-muted-foreground min-w-[90px]">
                              {match.round}
                            </span>
                            <span className="font-medium">{p1Name}</span>
                            <span className="text-muted-foreground">vs</span>
                            <span className="font-medium">{p2Name}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold">{score}</span>
                            <Badge
                              className={
                                match.status === "in_progress"
                                  ? "bg-destructive text-destructive-foreground animate-pulse-live"
                                  : match.status === "completed"
                                    ? "bg-accent text-accent-foreground"
                                    : "bg-muted text-muted-foreground"
                              }
                            >
                              {match.status}
                            </Badge>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent id="results" value="results" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Current Standings</CardTitle>
                <CardDescription>Player rankings based on performance</CardDescription>
              </CardHeader>
              <CardContent>
                {standings.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No standings available yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {standings.map((participant, index) => (
                      <div
                        key={participant.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold">
                            {index + 1}
                          </span>
                          <span className="font-medium">{participant.name}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-sm text-muted-foreground">
                            {participant.wins}W - {participant.losses}L
                          </span>
                          <span className="font-mono font-bold text-accent">
                            {participant.wins * 3}pts
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
