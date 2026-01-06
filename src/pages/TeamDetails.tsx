import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, UsersRound, Edit, Trophy, GripVertical } from "lucide-react";
import { Link, useParams } from "react-router-dom";

// Mock team data
const team = {
  id: "1",
  name: "Team Alpha",
  captain: "John Smith",
  wins: 5,
  losses: 1,
  members: [
    { id: "1", name: "John Smith", role: "Captain", position: 1 },
    { id: "2", name: "Maria Garcia", role: "Player", position: 2 },
    { id: "3", name: "Alex Chen", role: "Player", position: 3 },
    { id: "4", name: "Sara Johnson", role: "Substitute", position: 4 },
  ],
};

const matchHistory = [
  { id: "1", opponent: "Team Beta", result: "Win", score: "3-1" },
  { id: "2", opponent: "Team Gamma", result: "Win", score: "3-2" },
  { id: "3", opponent: "Team Delta", result: "Loss", score: "2-3" },
];

export default function TeamDetails() {
  const { id } = useParams();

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
                  Captain: {team.captain} • {team.members.length} members
                </p>
              </div>
            </div>
          </div>
          <Button variant="outline">
            <Edit className="mr-2 h-4 w-4" />
            Edit Team
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-accent">{team.wins}</p>
              <p className="text-sm text-muted-foreground">Wins</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-destructive">{team.losses}</p>
              <p className="text-sm text-muted-foreground">Losses</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono">{Math.round((team.wins / (team.wins + team.losses)) * 100)}%</p>
              <p className="text-sm text-muted-foreground">Win Rate</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Team Roster */}
          <Card>
            <CardHeader>
              <CardTitle>Team Roster</CardTitle>
              <CardDescription>Drag to reorder player positions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {team.members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                  >
                    <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                    <span className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold">
                      {member.position}
                    </span>
                    <div className="flex-1">
                      <p className="font-medium">{member.name}</p>
                    </div>
                    <Badge variant={member.role === "Captain" ? "default" : member.role === "Substitute" ? "secondary" : "outline"}>
                      {member.role}
                    </Badge>
                  </div>
                ))}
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
              <div className="space-y-2">
                {matchHistory.map((match) => (
                  <div
                    key={match.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <Trophy className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">vs {match.opponent}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold">{match.score}</span>
                      <Badge
                        className={
                          match.result === "Win"
                            ? "bg-accent text-accent-foreground"
                            : "bg-destructive text-destructive-foreground"
                        }
                      >
                        {match.result}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
