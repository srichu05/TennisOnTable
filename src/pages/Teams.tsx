import { useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UsersRound, Plus, Search, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useCreateTeam, useTeams } from "@/hooks/useTeams";
import { useTournaments } from "@/hooks/useTournaments";
import { useParticipants } from "@/hooks/useParticipants";

export default function Teams() {
  const [searchParams] = useSearchParams();
  const scopedTournamentId = searchParams.get("tournamentId");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [tournamentId, setTournamentId] = useState("");
  const [captainId, setCaptainId] = useState("");

  const { data: teams = [], isLoading } = useTeams(scopedTournamentId ?? undefined);
  const { data: tournaments = [] } = useTournaments();
  const { data: participants = [] } = useParticipants();
  const createTeam = useCreateTeam();
  const teamTournaments = tournaments.filter(
    (tournament) =>
      tournament.type === "teams" &&
      !["completed", "cancelled"].includes(tournament.status)
  );
  const selectedTournamentId = scopedTournamentId || tournamentId;
  const selectedTournament = tournaments.find(
    (tournament) => tournament.id === scopedTournamentId
  );

  const filteredTeams = teams.filter(
    (team) =>
      team.name.toLowerCase().includes(search.toLowerCase()) ||
      (team.captain?.name || "").toLowerCase().includes(search.toLowerCase())
  );

  const handleCreateTeam = async () => {
    if (!teamName.trim() || !selectedTournamentId || !captainId) return;
    await createTeam.mutateAsync({
      name: teamName.trim(),
      tournament_id: selectedTournamentId,
      captain_id: captainId,
    });
    setTeamName("");
    setTournamentId("");
    setCaptainId("");
    setCreateOpen(false);
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Teams</h1>
            <p className="text-muted-foreground">
              {selectedTournament
                ? `Manage teams for ${selectedTournament.name}`
                : "Manage team compositions for team tournaments"}
            </p>
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Team
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Team</DialogTitle>
                <DialogDescription>
                  Create a new team for a tournament and assign a captain.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label htmlFor="team-name">Team Name</Label>
                  <Input
                    id="team-name"
                    placeholder="e.g., Team Alpha"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tournament</Label>
                  <Select
                    value={selectedTournamentId}
                    onValueChange={setTournamentId}
                    disabled={Boolean(scopedTournamentId)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select tournament" />
                    </SelectTrigger>
                    <SelectContent>
                      {teamTournaments.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name} ({t.type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Captain</Label>
                  <Select value={captainId} onValueChange={setCaptainId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select team captain" />
                    </SelectTrigger>
                    <SelectContent>
                      {participants.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateTeam}
                  disabled={
                    !teamName.trim() || !selectedTournamentId || !captainId || createTeam.isPending
                  }
                >
                  {createTeam.isPending ? "Creating..." : "Create Team"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search teams..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Teams Grid */}
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredTeams.map((team) => {
              const losses = Math.max(0, team.matches_played - team.matches_won);
              return (
                <Link key={team.id} to={`/teams/${team.id}`}>
                  <Card className="transition-smooth hover:shadow-md hover:border-primary/50 cursor-pointer h-full">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                            <UsersRound className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{team.name}</CardTitle>
                            <CardDescription>
                              Captain: {team.captain?.name || "Unassigned"}
                            </CardDescription>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Users className="h-4 w-4" />
                          {team.members?.length || 0} members
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className="bg-accent text-accent-foreground">
                            {team.matches_won}W
                          </Badge>
                          <Badge variant="outline">{losses}L</Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}

        {!isLoading && filteredTeams.length === 0 && (
          <div className="text-center py-12">
            <UsersRound className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 text-lg font-semibold">No teams found</h3>
            <p className="text-muted-foreground">
              Try adjusting your search or create a new team
            </p>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
