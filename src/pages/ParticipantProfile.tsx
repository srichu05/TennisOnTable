import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, User, Trophy, Mail, Phone, Edit, Calendar } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { mockParticipants, mockTournaments, mockMatches } from "@/data/mockData";

const skillLevelColors = {
  beginner: "bg-muted text-muted-foreground",
  intermediate: "bg-primary text-primary-foreground",
  advanced: "bg-accent text-accent-foreground",
  professional: "bg-winner text-primary-foreground",
};

export default function ParticipantProfile() {
  const { id } = useParams();
  
  // Find participant by ID
  const participant = mockParticipants.find(p => p.id === id) || mockParticipants[0];
  
  const winRate = participant.matchesPlayed > 0 
    ? Math.round((participant.matchesWon / participant.matchesPlayed) * 100) 
    : 0;

  // Mock match history for this participant
  const matchHistory = [
    { id: "1", opponent: "Maria Rodriguez", tournament: "Spring Championship 2024", result: "Win", score: "3-1" },
    { id: "2", opponent: "James Wilson", tournament: "Spring Championship 2024", result: "Win", score: "3-2" },
    { id: "3", opponent: "Emma Thompson", tournament: "Doubles Masters Cup", result: "Loss", score: "2-3" },
    { id: "4", opponent: "David Kim", tournament: "Winter Open 2024", result: "Win", score: "3-0" },
  ];

  // Tournaments this participant is in
  const participantTournaments = mockTournaments.slice(0, 3).map((t, index) => ({
    ...t,
    position: index === 0 ? "Quarter Finals" : index === 1 ? "Winner" : "Semi Finals",
  }));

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
                <AvatarImage src={participant.avatarUrl} alt={participant.name} />
                <AvatarFallback className="text-xl">
                  {participant.name.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-3xl font-bold tracking-tight">{participant.name}</h1>
                  <Badge className={skillLevelColors[participant.skillLevel]}>
                    {participant.skillLevel.charAt(0).toUpperCase() + participant.skillLevel.slice(1)}
                  </Badge>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-sm text-muted-foreground mt-1">
                  <span className="flex items-center gap-1">
                    <Mail className="h-4 w-4" />
                    {participant.email}
                  </span>
                  {participant.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-4 w-4" />
                      {participant.phone}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    Joined {new Date(participant.registrationDate).toLocaleDateString()}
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
              <p className="text-3xl font-bold font-mono">{participant.matchesPlayed}</p>
              <p className="text-sm text-muted-foreground">Total Matches</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-winner">{participant.matchesWon}</p>
              <p className="text-sm text-muted-foreground">Wins</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-3xl font-bold font-mono text-destructive">{participant.matchesPlayed - participant.matchesWon}</p>
              <p className="text-sm text-muted-foreground">Losses</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className={`text-3xl font-bold font-mono ${winRate >= 50 ? 'text-winner' : 'text-muted-foreground'}`}>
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
              {participant.preferredCategories.map((category) => (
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
                              ? "bg-winner text-primary-foreground"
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
                  {participantTournaments.map((tournament) => (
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
