import { useMemo, useState } from "react";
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
import { ArrowLeft, UsersRound, Edit, Trophy, GripVertical, UserPlus, Trash2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  useAddTeamMember,
  useRemoveTeamMember,
  useTeam,
  useUpdateTeam,
} from "@/hooks/useTeams";
import { useParticipants } from "@/hooks/useParticipants";

export default function TeamDetails() {
  const { id } = useParams();
  const { data: team, isLoading } = useTeam(id);
  const { data: allParticipants = [] } = useParticipants();
  const updateTeam = useUpdateTeam();
  const addTeamMember = useAddTeamMember();
  const removeTeamMember = useRemoveTeamMember();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [selectedParticipantId, setSelectedParticipantId] = useState("");
  const [isSubstitute, setIsSubstitute] = useState("false");

  const availableParticipants = useMemo(() => {
    const memberIds = new Set((team?.members || []).map((m) => m.participant_id));
    return allParticipants.filter((p) => !memberIds.has(p.id));
  }, [allParticipants, team?.members]);

  if (isLoading) {
    return (
      <MainLayout>
        <div className="space-y-6">
          <Skeleton className="h-14 w-72" />
          <div className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-64" />
        </div>
      </MainLayout>
    );
  }

  if (!team) {
    return (
      <MainLayout>
        <div className="text-center py-12 space-y-4">
          <UsersRound className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Team not found</h2>
          <Button asChild variant="outline">
            <Link to="/teams">Back to Teams</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  const wins = team.matches_won;
  const losses = Math.max(0, team.matches_played - team.matches_won);
  const winRate = team.matches_played > 0 ? Math.round((wins / team.matches_played) * 100) : 0;

  const handleSaveTeam = async () => {
    if (!editName.trim()) return;
    await updateTeam.mutateAsync({
      id: team.id,
      updates: { name: editName.trim() },
    });
    setEditOpen(false);
  };

  const handleAddMember = async () => {
    if (!selectedParticipantId) return;
    const nextPosition =
      (team.members.reduce((max, m) => Math.max(max, m.position), 0) || 0) + 1;

    await addTeamMember.mutateAsync({
      team_id: team.id,
      participant_id: selectedParticipantId,
      position: nextPosition,
      is_substitute: isSubstitute === "true",
    });
    setSelectedParticipantId("");
    setIsSubstitute("false");
    setAddMemberOpen(false);
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/teams">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <UsersRound className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h1 className="text-3xl font-bold tracking-tight">{team.name}</h1>
                <p className="text-muted-foreground">
                  Captain: {team.captain?.name || "Unassigned"} • {team.members.length} members
                  {team.tournament ? ` • ${team.tournament.name}` : ""}
                </p>
              </div>
            </div>
          </div>

          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                onClick={() => {
                  setEditName(team.name);
                  setEditOpen(true);
                }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Edit Team
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Team</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label>Team Name</Label>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveTeam} disabled={updateTeam.isPending}>
                  Save
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-accent">{wins}</p>
              <p className="text-sm text-muted-foreground">Wins</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-destructive">{losses}</p>
              <p className="text-sm text-muted-foreground">Losses</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono">{winRate}%</p>
              <p className="text-sm text-muted-foreground">Win Rate</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Team Roster */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Team Roster</CardTitle>
                <CardDescription>Team lineup and roles</CardDescription>
              </div>
              <Dialog open={addMemberOpen} onOpenChange={setAddMemberOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <UserPlus className="mr-2 h-4 w-4" />
                    Add Member
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Team Member</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    <div className="space-y-2">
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
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Role</Label>
                      <Select value={isSubstitute} onValueChange={setIsSubstitute}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="false">Player</SelectItem>
                          <SelectItem value="true">Substitute</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setAddMemberOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      onClick={handleAddMember}
                      disabled={!selectedParticipantId || addTeamMember.isPending}
                    >
                      Add Member
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {team.members.map((member) => {
                  const isCaptain = member.participant_id === team.captain_id;
                  const roleLabel = isCaptain
                    ? "Captain"
                    : member.is_substitute
                      ? "Substitute"
                      : "Player";
                  return (
                    <div
                      key={member.id}
                      className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                    >
                      <GripVertical className="h-4 w-4 text-muted-foreground" />
                      <span className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold">
                        {member.position}
                      </span>
                      <div className="flex-1">
                        <Link
                          to={`/participants/${member.participant_id}`}
                          className="font-medium hover:underline"
                        >
                          {member.participant?.name || "Player"}
                        </Link>
                      </div>
                      <Badge
                        variant={
                          roleLabel === "Captain"
                            ? "default"
                            : roleLabel === "Substitute"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {roleLabel}
                      </Badge>
                      {!isCaptain && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            removeTeamMember.mutate({
                              teamId: team.id,
                              participantId: member.participant_id,
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Match History */}
          <Card>
            <CardHeader>
              <CardTitle>Match History</CardTitle>
              <CardDescription>Recent team matches</CardDescription>
            </CardHeader>
            <CardContent>
              {team.matches.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No team matches recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {team.matches.map((match) => {
                    const isTeam1 = match.team1_id === team.id;
                    const opponent = isTeam1
                      ? match.team2?.name || "TBD"
                      : match.team1?.name || "TBD";
                    const p1Sets = match.sets.filter((s) => s.winner_id === "player1").length;
                    const p2Sets = match.sets.filter((s) => s.winner_id === "player2").length;
                    const score = isTeam1 ? `${p1Sets}-${p2Sets}` : `${p2Sets}-${p1Sets}`;
                    const didWin =
                      match.status === "completed" &&
                      ((isTeam1 && match.winner_id === "player1") ||
                        (!isTeam1 && match.winner_id === "player2"));

                    return (
                      <Link
                        key={match.id}
                        to={
                          match.status === "completed"
                            ? `/matches/${match.id}/history`
                            : `/matches/${match.id}`
                        }
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Trophy className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">vs {opponent}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold">{score}</span>
                          {match.status === "completed" ? (
                            <Badge
                              className={
                                didWin
                                  ? "bg-accent text-accent-foreground"
                                  : "bg-destructive text-destructive-foreground"
                              }
                            >
                              {didWin ? "Win" : "Loss"}
                            </Badge>
                          ) : (
                            <Badge variant="outline">{match.status}</Badge>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
