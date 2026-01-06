import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Trophy, 
  Users, 
  Calendar, 
  Settings, 
  Play,
  ArrowLeft,
  MoreVertical
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Mock tournament data
const tournament = {
  id: "1",
  name: "Summer Championship 2024",
  type: "singles",
  status: "active",
  participants: 16,
  pointsPerSet: 11,
  numberOfSets: 5,
  startDate: "2024-06-15",
  endDate: "2024-06-20",
  description: "Annual summer championship tournament featuring the best players from the region.",
};

const participants = [
  { id: "1", name: "John Smith", wins: 3, losses: 0, status: "active" },
  { id: "2", name: "Maria Garcia", wins: 2, losses: 1, status: "active" },
  { id: "3", name: "Alex Chen", wins: 2, losses: 1, status: "active" },
  { id: "4", name: "Sara Johnson", wins: 1, losses: 2, status: "eliminated" },
];

const matches = [
  { id: "1", player1: "John Smith", player2: "Maria Garcia", status: "completed", score: "3-1" },
  { id: "2", player1: "Alex Chen", player2: "Sara Johnson", status: "live", score: "2-1" },
  { id: "3", player1: "TBD", player2: "TBD", status: "scheduled", score: "-" },
];

export default function TournamentDetails() {
  const { id } = useParams();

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
                  {tournament.type} Tournament • {tournament.participants} participants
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
                <DropdownMenuItem>Edit Tournament</DropdownMenuItem>
                <DropdownMenuItem>Export Results</DropdownMenuItem>
                <DropdownMenuItem className="text-destructive">Delete Tournament</DropdownMenuItem>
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
                  <p className="text-2xl font-bold font-mono">{tournament.participants}</p>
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
                  <p className="text-2xl font-bold font-mono">{tournament.numberOfSets}</p>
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
                  <p className="text-2xl font-bold font-mono">{tournament.pointsPerSet}</p>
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
                    {new Date(tournament.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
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
              <CardHeader>
                <CardTitle>Tournament Participants</CardTitle>
                <CardDescription>Players registered for this tournament</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {participants.map((participant) => (
                    <div
                      key={participant.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                          {participant.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium">{participant.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {participant.wins}W - {participant.losses}L
                          </p>
                        </div>
                      </div>
                      <Badge variant={participant.status === "active" ? "default" : "secondary"}>
                        {participant.status}
                      </Badge>
                    </div>
                  ))}
                </div>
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
                <div className="space-y-2">
                  {matches.map((match) => (
                    <Link
                      key={match.id}
                      to={`/matches/${match.id}`}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <span className="font-medium">{match.player1}</span>
                        <span className="text-muted-foreground">vs</span>
                        <span className="font-medium">{match.player2}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold">{match.score}</span>
                        <Badge
                          className={
                            match.status === "live"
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
                  ))}
                </div>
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
                <div className="space-y-2">
                  {participants
                    .sort((a, b) => b.wins - a.wins)
                    .map((participant, index) => (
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
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
