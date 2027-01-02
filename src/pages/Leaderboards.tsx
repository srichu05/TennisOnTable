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
import { LeaderboardSortBy, useLeaderboards } from "@/hooks/useLeaderboards";

export default function Leaderboards() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTournament, setSelectedTournament] = useState("all");
  const [sortBy, setSortBy] = useState<LeaderboardSortBy>("elo");

  const { data, isLoading } = useLeaderboards(selectedTournament, sortBy);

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
        {/* Page Header & Dynamic Tournament Switcher */}
        <div className="space-y-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Leaderboards</h1>
            <p className="text-muted-foreground">
              View standings, your matches, and tournament progress
            </p>
          </div>
          {tournaments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={selectedTournament === "all" ? "default" : "outline"}
                onClick={() => setSelectedTournament("all")}
              >
                All-Time Career
              </Button>
              {tournaments.map((t) => (
                <Button
                  key={t.id}
                  type="button"
                  size="sm"
                  variant={selectedTournament === t.id ? "default" : "outline"}
                  onClick={() => setSelectedTournament(t.id)}
                >
                  {t.shortName || t.name}
                </Button>
              ))}
            </div>
          )}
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
                  <Select
                    value={sortBy}
                    onValueChange={(v) => setSortBy(v as LeaderboardSortBy)}
                  >
                    <SelectTrigger className="w-[155px]">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="elo">Sort: Elo Rating</SelectItem>
                      <SelectItem value="wins">Sort: Wins</SelectItem>
                      <SelectItem value="winRate">Sort: Win %</SelectItem>
                      <SelectItem value="pointDiff">Sort: Point Diff</SelectItem>
                      <SelectItem value="deuceWinRate">Sort: Deuce %</SelectItem>
                      <SelectItem value="titles">Sort: Titles</SelectItem>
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              to={`/participants/${player.id}`}
                              className="font-medium hover:text-primary hover:underline"
                            >
                              {player.name}
                            </Link>
                            <span
                              className={`text-xs ${
                                player.streak.startsWith("W")
                                  ? "text-accent"
                                  : "text-destructive"
                              }`}
                            >
                              {player.streak}
                            </span>
                            {(player.tournamentsPlayed ?? []).map((t) => (
                              <Badge
                                key={t.tournamentId}
                                variant="outline"
                                title={t.shortName}
                                className="text-[10px] py-0 px-1.5 border-primary/30 text-primary"
                              >
                                {t.tournamentNumber ? `T${t.tournamentNumber}` : t.shortName}
                              </Badge>
                            ))}
                            {player.isDebutInLatest && player.debutTournamentNumber && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] py-0 px-1.5 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                              >
                                New in T{player.debutTournamentNumber}
                              </Badge>
                            )}
                            {player.titlesCount > 0 && (
                              <Badge
                                variant="outline"
                                className="text-[10px] py-0 px-1.5 border-amber-500/40 text-amber-700 dark:text-amber-300 gap-0.5"
                              >
                                <Trophy className="h-2.5 w-2.5" />
                                {player.titlesCount}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 sm:gap-5">
                        <span className="hidden sm:inline font-mono text-xs text-muted-foreground whitespace-nowrap">
                          Elo {player.eloRating}
                        </span>
                        <div className="text-sm text-muted-foreground whitespace-nowrap">
                          <span className="text-accent">{player.wins}W</span>
                          {"–"}
                          <span>{player.losses}L</span>
                          <span className="hidden md:inline text-xs ml-1">
                            ({player.winRate}%)
                          </span>
                        </div>
                        <span
                          className={`hidden lg:inline font-mono text-xs whitespace-nowrap ${
                            player.pointDiff >= 0 ? "text-accent" : "text-destructive"
                          }`}
                        >
                          {player.pointDiff >= 0 ? `+${player.pointDiff}` : player.pointDiff} pts
                        </span>
                        <span className="hidden xl:inline font-mono text-xs text-muted-foreground whitespace-nowrap">
                          Deuce {player.deuceSetsPlayed > 0 ? `${player.deuceWinRate}%` : "—"}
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
                        <div className="flex items-center gap-2 min-w-0">
                          {match.tournamentNumber && (
                            <Badge
                              variant="outline"
                              className="text-[10px] py-0 px-1.5 border-primary/30 text-primary shrink-0"
                            >
                              T{match.tournamentNumber}
                            </Badge>
                          )}
                          <span className="text-sm truncate">vs {match.opponent}</span>
                          <span className="text-xs text-muted-foreground shrink-0">
                            {match.date}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {match.isWalkover ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] py-0 px-1.5 border-amber-500/40 text-amber-700 dark:text-amber-300"
                            >
                              W/O
                            </Badge>
                          ) : (
                            <span className="font-mono text-sm">{match.score}</span>
                          )}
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
