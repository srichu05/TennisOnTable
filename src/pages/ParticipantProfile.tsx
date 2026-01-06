import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, User, Trophy, Mail, Phone, Edit } from "lucide-react";
import { Link, useParams } from "react-router-dom";

// Mock participant data
const participant = {
  id: "1",
  name: "John Smith",
  email: "john@example.com",
  phone: "+1 234-567-8900",
  skillLevel: "Advanced",
  registeredDate: "2024-01-15",
  totalMatches: 42,
  wins: 35,
  losses: 7,
};

const matchHistory = [
  { id: "1", opponent: "Maria Garcia", tournament: "Summer Championship", result: "Win", score: "3-1" },
  { id: "2", opponent: "Alex Chen", tournament: "Summer Championship", result: "Win", score: "3-2" },
  { id: "3", opponent: "Sara Johnson", tournament: "Spring Open", result: "Loss", score: "2-3" },
  { id: "4", opponent: "Mike Brown", tournament: "Spring Open", result: "Win", score: "3-0" },
];

const tournaments = [
  { id: "1", name: "Summer Championship 2024", status: "active", position: "Semi-finals" },
  { id: "2", name: "Spring Open 2024", status: "completed", position: "Winner" },
  { id: "3", name: "Winter League 2023", status: "completed", position: "Quarter-finals" },
];

export default function ParticipantProfile() {
  const { id } = useParams();

  const winRate = Math.round((participant.wins / participant.totalMatches) * 100);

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
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="h-8 w-8 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-bold tracking-tight">{participant.name}</h1>
                  <Badge className="bg-accent text-accent-foreground">
                    {participant.skillLevel}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                  <span className="flex items-center gap-1">
                    <Mail className="h-4 w-4" />
                    {participant.email}
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="h-4 w-4" />
                    {participant.phone}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <Button variant="outline">
            <Edit className="mr-2 h-4 w-4" />
            Edit Profile
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono">{participant.totalMatches}</p>
              <p className="text-sm text-muted-foreground">Total Matches</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-accent">{participant.wins}</p>
              <p className="text-sm text-muted-foreground">Wins</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-destructive">{participant.losses}</p>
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
                <div className="space-y-2">
                  {matchHistory.map((match) => (
                    <div
                      key={match.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div>
                        <p className="font-medium">vs {match.opponent}</p>
                        <p className="text-xs text-muted-foreground">{match.tournament}</p>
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
          </TabsContent>

          <TabsContent value="tournaments" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Tournament Participation</CardTitle>
                <CardDescription>Tournaments participated by this player</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {tournaments.map((tournament) => (
                    <Link
                      key={tournament.id}
                      to={`/tournaments/${tournament.id}`}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Trophy className="h-5 w-5 text-primary" />
                        <div>
                          <p className="font-medium">{tournament.name}</p>
                          <p className="text-xs text-muted-foreground">{tournament.position}</p>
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
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
