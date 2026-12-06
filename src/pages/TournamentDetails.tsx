import { useMemo, useState } from "react";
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
  Settings,
  Play,
  ArrowLeft,
  MoreVertical,
  UserPlus,
  Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
import {
  useDeleteTournament,
  useTournamentWithParticipants,
  useUpdateTournament,
} from "@/hooks/useTournaments";
import {
  useParticipants,
  useRegisterParticipant,
  useUnregisterParticipant,
} from "@/hooks/useParticipants";
import { exportTournamentResults } from "@/lib/csvExport";
import { useToast } from "@/hooks/use-toast";

export default function TournamentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const { data: tournament, isLoading } = useTournamentWithParticipants(id);
  const { data: allParticipants = [] } = useParticipants();
  const updateTournament = useUpdateTournament();
  const deleteTournament = useDeleteTournament();
  const registerParticipant = useRegisterParticipant();
  const unregisterParticipant = useUnregisterParticipant();

  const [registerOpen, setRegisterOpen] = useState(false);
  const [selectedParticipantId, setSelectedParticipantId] = useState("");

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
          : "active";
    await updateTournament.mutateAsync({
      id: tournament.id,
      updates: { status: nextStatus },
    });
  };

  const handleDelete = async () => {
    if (!tournament) return;
    await deleteTournament.mutateAsync(tournament.id);
    navigate("/tournaments");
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
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to={`/tournaments/${id}/fixtures`}>
                <Settings className="mr-2 h-4 w-4" />
                Manage Fixtures
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleStatusToggle}>
                  {tournament.status === "draft"
                    ? "Activate Tournament"
                    : tournament.status === "active"
                      ? "Mark Completed"
                      : "Reopen Tournament"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExport}>Export Results</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive" onClick={handleDelete}>
                  Delete Tournament
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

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
        <Tabs defaultValue="participants" className="space-y-4">
          <TabsList>
            <TabsTrigger value="participants">Participants</TabsTrigger>
            <TabsTrigger value="matches">Matches</TabsTrigger>
            <TabsTrigger value="standings">Standings</TabsTrigger>
          </TabsList>

          <TabsContent value="participants" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Tournament Participants</CardTitle>
                  <CardDescription>Players registered for this tournament</CardDescription>
                </div>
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
                          <Badge variant="default">{participant.status}</Badge>
                          <Button
                            variant="ghost"
                            size="icon"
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

          <TabsContent value="matches" className="space-y-4">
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

          <TabsContent value="standings" className="space-y-4">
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
