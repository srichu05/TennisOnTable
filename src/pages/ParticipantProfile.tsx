import { useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { ArrowLeft, Trophy, Mail, Phone, Edit, Calendar, User } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useParticipantWithMatches, useUpdateParticipant } from "@/hooks/useParticipants";
import { useAuth } from "@/contexts/AuthContext";
import { SkillLevel } from "@/types/database";

const skillLevelColors: Record<string, string> = {
  beginner: "bg-muted text-muted-foreground",
  intermediate: "bg-primary text-primary-foreground",
  advanced: "bg-accent text-accent-foreground",
  professional: "bg-winner text-primary-foreground",
};

export default function ParticipantProfile() {
  const { id } = useParams();
  const { isOrganizer } = useAuth();
  const { data: participant, isLoading } = useParticipantWithMatches(id);
  const updateParticipant = useUpdateParticipant();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editSkill, setEditSkill] = useState<SkillLevel>("beginner");

  const openEditModal = () => {
    if (!participant) return;
    setEditName(participant.name);
    setEditPhone(participant.phone || "");
    setEditSkill(participant.skill_level);
    setEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!participant) return;
    await updateParticipant.mutateAsync({
      id: participant.id,
      updates: {
        name: editName,
        phone: editPhone || null,
        skill_level: editSkill,
      },
    });
    setEditOpen(false);
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="space-y-6">
          <Skeleton className="h-16 w-80" />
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

  if (!participant) {
    return (
      <MainLayout>
        <div className="text-center py-12 space-y-4">
          <User className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Participant not found</h2>
          <Button asChild variant="outline">
            <Link to="/participants">Back to Participants</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  const winRate =
    participant.matches_played > 0
      ? Math.round((participant.matches_won / participant.matches_played) * 100)
      : 0;

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/participants">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div className="flex items-center gap-4">
              <Avatar className="w-16 h-16">
                <AvatarImage
                  src={participant.avatar_url || undefined}
                  alt={participant.name}
                />
                <AvatarFallback className="text-xl">
                  {participant.name.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-bold tracking-tight">{participant.name}</h1>
                  <Badge
                    className={
                      skillLevelColors[participant.skill_level] || skillLevelColors.beginner
                    }
                  >
                    {participant.skill_level.charAt(0).toUpperCase() +
                      participant.skill_level.slice(1)}
                  </Badge>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-sm text-muted-foreground mt-1">
                  {participant.email && (
                    <span className="flex items-center gap-1">
                      <Mail className="h-4 w-4" />
                      {participant.email}
                    </span>
                  )}
                  {participant.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-4 w-4" />
                      {participant.phone}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Joined {new Date(participant.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {isOrganizer && (
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" onClick={openEditModal}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit Profile
                </Button>
              </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Participant</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Skill Level</Label>
                  <Select
                    value={editSkill}
                    onValueChange={(v) => setEditSkill(v as SkillLevel)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                      <SelectItem value="professional">Professional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveEdit} disabled={updateParticipant.isPending}>
                  Save
                </Button>
              </DialogFooter>
            </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono">{participant.matches_played}</p>
              <p className="text-sm text-muted-foreground">Total Matches</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-winner">
                {participant.matches_won}
              </p>
              <p className="text-sm text-muted-foreground">Wins</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-destructive">
                {Math.max(0, participant.matches_played - participant.matches_won)}
              </p>
              <p className="text-sm text-muted-foreground">Losses</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p
                className={`text-3xl font-bold font-mono ${
                  winRate >= 50 ? "text-winner" : "text-muted-foreground"
                }`}
              >
                {winRate}%
              </p>
              <p className="text-sm text-muted-foreground">Win Rate</p>
            </CardContent>
          </Card>
        </div>

        {/* Preferred Categories */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Preferred Categories</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              {participant.preferred_categories.map((category) => (
                <Badge key={category} variant="outline" className="capitalize">
                  {category}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="history" className="space-y-4">
          <TabsList>
            <TabsTrigger value="history">Match History</TabsTrigger>
            <TabsTrigger value="tournaments">Tournaments</TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Recent Matches</CardTitle>
                <CardDescription>Last matches played by this participant</CardDescription>
              </CardHeader>
              <CardContent>
                {participant.matches.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No matches recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {participant.matches.map((match) => {
                      const isP1 = match.player1_id === participant.id;
                      const opponent = isP1
                        ? match.player2?.name || "TBD"
                        : match.player1?.name || "TBD";
                      const p1Sets = match.sets.filter((s) => s.winner_id === "player1").length;
                      const p2Sets = match.sets.filter((s) => s.winner_id === "player2").length;
                      const score = isP1 ? `${p1Sets}-${p2Sets}` : `${p2Sets}-${p1Sets}`;
                      const didWin =
                        match.status === "completed" &&
                        ((isP1 && match.winner_id === "player1") ||
                          (!isP1 && match.winner_id === "player2"));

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
                          <div>
                            <p className="font-medium">vs {opponent}</p>
                            <p className="text-xs text-muted-foreground">
                              {match.tournament?.name || "Tournament"}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold">{score}</span>
                            {match.status === "completed" ? (
                              <Badge
                                className={
                                  didWin
                                    ? "bg-winner text-primary-foreground"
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
          </TabsContent>

          <TabsContent value="tournaments" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Tournament Participation</CardTitle>
                <CardDescription>Tournaments participated by this player</CardDescription>
              </CardHeader>
              <CardContent>
                {participant.tournaments.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Not registered in any tournaments yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {participant.tournaments.map((tournament) => (
                      <Link
                        key={tournament.id}
                        to={`/tournaments/${tournament.id}`}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Trophy className="h-5 w-5 text-primary" />
                          <div>
                            <p className="font-medium">{tournament.name}</p>
                            <p className="text-xs text-muted-foreground capitalize">
                              {tournament.registrationStatus}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={tournament.status === "active" ? "default" : "secondary"}
                        >
                          {tournament.status}
                        </Badge>
                      </Link>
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
