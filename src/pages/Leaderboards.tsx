import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Medal, Trophy, Calendar, TrendingUp, Search, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useLeaderboards } from "@/hooks/useLeaderboards";

export default function Leaderboards() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTournament, setSelectedTournament] = useState("all");

  const { data, isLoading } = useLeaderboards(selectedTournament);

  const leaderboard = data?.leaderboard ?? [];
  const liveMatches = data?.liveMatches ?? [];
  const upcomingMatches = data?.upcomingMatches ?? [];
  const recentResults = data?.recentResults ?? [];
  const tournaments = data?.tournaments ?? [];

  const filteredLeaderboard = leaderboard.filter((player) =>
    player.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const personalEntry = data?.currentParticipantId
    ? leaderboard.find((p) => p.id === data.currentParticipantId)
    : leaderboard[0];
  const personalWins = personalEntry?.wins ?? 0;
  const personalLosses = personalEntry?.losses ?? 0;
  const personalTotal = personalWins + personalLosses;
  const personalWinRate =
    personalTotal > 0 ? Math.round((personalWins / personalTotal) * 100) : 0;

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Leaderboards</h1>
          <p className="text-muted-foreground">
            View standings, your matches, and tournament progress
          </p>
        </div>

        {/* Live Matches Banner */}
        {liveMatches.length > 0 && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="py-4">
              <div className="flex items-center gap-2 mb-3">
                <Badge className="bg-destructive text-destructive-foreground animate-pulse-live">
                  <span className="w-2 h-2 rounded-full bg-current mr-2" />
                  LIVE
                </Badge>
                <span className="text-sm font-medium">Matches in Progress</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {liveMatches.map((match) => (
                  <Link
                    key={match.id}
                    to={`/matches/${match.id}`}
                    className="flex items-center justify-between p-3 rounded-lg bg-background hover:bg-muted/50 transition-colors"
                  >
                    <div>
                      <p className="font-medium text-sm">
                        {match.player1} vs {match.player2}
                      </p>
                      <p className="text-xs text-muted-foreground">{match.tournament}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-bold">{match.score}</p>
                      <p className="text-xs text-primary">{match.currentSet}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Leaderboard */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Medal className="h-5 w-5" />
                    Overall Standings
                  </CardTitle>
                  <CardDescription>Top performers across tournaments</CardDescription>
                </div>
                <div className="flex gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search player..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 w-[180px]"
                    />
                  </div>
                  <Select value={selectedTournament} onValueChange={setSelectedTournament}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="Tournament" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Tournaments</SelectItem>
                      {tournaments.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : filteredLeaderboard.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No player standings available yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredLeaderboard.map((player) => (
                    <div
                      key={player.id}
                      className={`flex items-center justify-between p-3 rounded-lg transition-colors hover:bg-muted/80 ${
                        player.rank <= 3
                          ? "bg-primary/5 border border-primary/20"
                          : "bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                            player.rank === 1
                              ? "bg-yellow-500 text-yellow-950"
                              : player.rank === 2
                                ? "bg-gray-300 text-gray-800"
                                : player.rank === 3
                                  ? "bg-amber-600 text-amber-50"
                                  : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {player.rank}
                        </span>
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">{player.avatar}</AvatarFallback>
                        </Avatar>
                        <div>
                          <span className="font-medium">{player.name}</span>
                          <span
                            className={`ml-2 text-xs ${
                              player.streak.startsWith("W")
                                ? "text-accent"
                                : "text-destructive"
                            }`}
                          >
                            {player.streak}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-sm text-muted-foreground">
                          <span className="text-accent">{player.wins}W</span>
                          {" - "}
                          <span>{player.losses}L</span>
                        </div>
                        <span className="font-mono font-bold w-16 text-right">
                          {player.points} pts
                        </span>
                        <Button variant="ghost" size="icon" asChild>
                          <Link to={`/participants/${player.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Side Panel */}
          <div className="space-y-6">
            {/* Upcoming Matches */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Upcoming Matches
                </CardTitle>
              </CardHeader>
              <CardContent>
                {upcomingMatches.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No upcoming matches scheduled
                  </p>
                ) : (
                  <div className="space-y-3">
                    {upcomingMatches.map((match) => (
                      <div
                        key={match.id}
                        className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                      >
                        <p className="font-medium">
                          {match.player1} vs {match.player2}
                        </p>
                        <p className="text-xs text-muted-foreground">{match.tournament}</p>
                        <div className="flex items-center justify-between mt-1">
                          <p className="text-xs text-primary">
                            {match.time !== "TBD"
                              ? new Date(match.time).toLocaleString()
                              : "TBD"}
                          </p>
                          <p className="text-xs text-muted-foreground">{match.court}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Results */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Recent Results
                </CardTitle>
              </CardHeader>
              <CardContent>
                {recentResults.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No recent match results
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recentResults.map((match) => (
                      <Link
                        key={match.id}
                        to={`/matches/${match.id}/history`}
                        className="flex items-center justify-between p-2 rounded bg-muted/50 hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm">vs {match.opponent}</span>
                          <span className="text-xs text-muted-foreground">{match.date}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm">{match.score}</span>
                          <Badge
                            variant={match.result === "Win" ? "default" : "secondary"}
                            className={match.result === "Win" ? "bg-accent" : ""}
                          >
                            {match.result}
                          </Badge>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Personal Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Trophy className="h-5 w-5" />
                  {data?.currentParticipantId ? "Your Stats" : "Top Player Stats"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono text-accent">{personalWins}</p>
                    <p className="text-xs text-muted-foreground">Wins</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono">{personalLosses}</p>
                    <p className="text-xs text-muted-foreground">Losses</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono text-primary">
                      {personalWinRate}%
                    </p>
                    <p className="text-xs text-muted-foreground">Win Rate</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono">
                      {personalEntry ? `#${personalEntry.rank}` : "-"}
                    </p>
                    <p className="text-xs text-muted-foreground">Rank</p>
                  </div>
                </div>
                <div className="mt-4 p-3 rounded-lg bg-accent/10 border border-accent/20">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Current Streak</span>
                    <Badge className="bg-accent text-accent-foreground">
                      {personalEntry?.streak || "-"}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
