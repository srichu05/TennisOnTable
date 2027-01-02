import { useMemo } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Clock, Trophy, Download, Share2, TrendingUp } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMatch } from "@/hooks/useMatches";
import { exportMatches } from "@/lib/csvExport";
import { useToast } from "@/hooks/use-toast";

export default function MatchHistory() {
  const { id } = useParams();
  const { toast } = useToast();
  const { data: match, isLoading } = useMatch(id);

  const computed = useMemo(() => {
    if (!match) return null;

    const p1Name = match.player1?.name || match.team1?.name || "Player 1";
    const p2Name = match.player2?.name || match.team2?.name || "Player 2";
    const winnerName =
      match.winner_id === "player1"
        ? p1Name
        : match.winner_id === "player2"
          ? p2Name
          : null;

    const p1SetsWon = match.sets.filter((s) => s.winner_id === "player1").length;
    const p2SetsWon = match.sets.filter((s) => s.winner_id === "player2").length;

    const durationMinutes =
      match.actual_start_time && match.end_time
        ? Math.max(
            1,
            Math.round(
              (new Date(match.end_time).getTime() -
                new Date(match.actual_start_time).getTime()) /
                60000
            )
          )
        : Math.max(
            0,
            Math.round(
              match.sets.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60
            )
          );

    const sets = match.sets.map((s) => {
      const setPoints = (match.points || []).filter((p) => p.set_id === s.id);
      return {
        id: s.id,
        setNumber: s.set_number,
        player1: s.player1_score,
        player2: s.player2_score,
        duration: s.duration_seconds
          ? `${Math.max(1, Math.round(s.duration_seconds / 60))} min`
          : "-",
        points: setPoints.map((pt) => ({
          scorer: pt.scorer === "player1" ? "p1" : "p2",
          score: `${pt.player1_score_after}-${pt.player2_score_after}`,
          isDeuce: pt.is_deuce,
        })),
      };
    });

    const p1TotalPoints = match.sets.reduce((sum, s) => sum + s.player1_score, 0);
    const p2TotalPoints = match.sets.reduce((sum, s) => sum + s.player2_score, 0);

    const calcLongestStreak = (side: "player1" | "player2") => {
      let maxStreak = 0;
      let current = 0;
      for (const pt of match.points || []) {
        if (pt.scorer === side) {
          current++;
          if (current > maxStreak) maxStreak = current;
        } else {
          current = 0;
        }
      }
      return maxStreak;
    };

    const p1DeuceWins = match.sets.filter(
      (s) => s.winner_id === "player1" && s.player1_score > 11
    ).length;
    const p2DeuceWins = match.sets.filter(
      (s) => s.winner_id === "player2" && s.player2_score > 11
    ).length;

    const setCount = Math.max(1, match.sets.length);

    return {
      tournamentName: match.tournament?.shortName || match.tournament?.name || "Tournament",
      tournamentNumber: match.tournament?.tournamentNumber ?? null,
      isWalkover: Boolean(match.isWalkover),
      round: match.round,
      status: match.status,
      p1Name,
      p2Name,
      winnerName,
      finalScore: match.isWalkover ? "W/O" : `${p1SetsWon}-${p2SetsWon}`,
      duration: `${durationMinutes} min`,
      sets,
      stats: {
        player1: {
          totalPoints: p1TotalPoints,
          longestStreak: calcLongestStreak("player1"),
          deuceWins: p1DeuceWins,
          avgPointsPerSet: Math.round((p1TotalPoints / setCount) * 10) / 10,
        },
        player2: {
          totalPoints: p2TotalPoints,
          longestStreak: calcLongestStreak("player2"),
          deuceWins: p2DeuceWins,
          avgPointsPerSet: Math.round((p2TotalPoints / setCount) * 10) / 10,
        },
      },
    };
  }, [match]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: "Link Copied", description: "Match summary link copied to clipboard." });
    } catch {
      toast({ title: "Share", description: window.location.href });
    }
  };

  const handleExport = () => {
    if (!match || !computed) return;
    exportMatches([
      {
        ...match,
        tournament: { name: computed.tournamentName },
        player1: { name: computed.p1Name },
        player2: { name: computed.p2Name },
      },
    ]);
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-14 w-72" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </MainLayout>
    );
  }

  if (!match || !computed) {
    return (
      <MainLayout>
        <div className="text-center py-12 space-y-4">
          <Trophy className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Match not found</h2>
          <Button asChild variant="outline">
            <Link to="/tournaments">Back to Tournaments</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  const totalPoints =
    computed.stats.player1.totalPoints + computed.stats.player2.totalPoints;
  const player1Percentage =
    totalPoints > 0 ? (computed.stats.player1.totalPoints / totalPoints) * 100 : 50;

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to={`/tournaments/${match.tournament_id}`}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold tracking-tight">Match History</h1>
                {computed.tournamentNumber && (
                  <Badge
                    variant="outline"
                    className="border-primary/30 text-primary font-semibold"
                  >
                    T{computed.tournamentNumber}
                  </Badge>
                )}
                {computed.isWalkover && (
                  <Badge
                    variant="outline"
                    className="border-amber-500/40 text-amber-700 dark:text-amber-300"
                  >
                    W/O
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground">
                {computed.tournamentName} • {computed.round}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleShare}>
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </div>

        {/* Match Summary */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle>Match Summary</CardTitle>
              <Badge className="bg-accent text-accent-foreground capitalize">
                {computed.status.replace("_", " ")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-center py-4">
              <div>
                {match.player1_id ? (
                  <Link
                    to={`/participants/${match.player1_id}`}
                    className={`text-2xl font-bold hover:underline ${
                      computed.winnerName === computed.p1Name ? "text-accent" : ""
                    }`}
                  >
                    {computed.p1Name}
                  </Link>
                ) : (
                  <p
                    className={`text-2xl font-bold ${
                      computed.winnerName === computed.p1Name ? "text-accent" : ""
                    }`}
                  >
                    {computed.p1Name}
                  </p>
                )}
                {computed.winnerName === computed.p1Name && (
                  <Badge className="mt-2 bg-accent text-accent-foreground">
                    <Trophy className="mr-1 h-3 w-3" />
                    Winner
                  </Badge>
                )}
              </div>
              <div>
                <p className="score-medium">{computed.finalScore}</p>
                <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 mt-2">
                  <Clock className="h-4 w-4" />
                  {computed.duration}
                </p>
              </div>
              <div>
                {match.player2_id ? (
                  <Link
                    to={`/participants/${match.player2_id}`}
                    className={`text-2xl font-bold hover:underline ${
                      computed.winnerName === computed.p2Name ? "text-accent" : ""
                    }`}
                  >
                    {computed.p2Name}
                  </Link>
                ) : (
                  <p
                    className={`text-2xl font-bold ${
                      computed.winnerName === computed.p2Name ? "text-accent" : ""
                    }`}
                  >
                    {computed.p2Name}
                  </p>
                )}
                {computed.winnerName === computed.p2Name && (
                  <Badge className="mt-2 bg-accent text-accent-foreground">
                    <Trophy className="mr-1 h-3 w-3" />
                    Winner
                  </Badge>
                )}
              </div>
            </div>

            {/* Point Distribution */}
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-2">
                <span>{computed.stats.player1.totalPoints} pts</span>
                <span>Point Distribution</span>
                <span>{computed.stats.player2.totalPoints} pts</span>
              </div>
              <div className="h-3 rounded-full overflow-hidden flex">
                <div
                  className="bg-primary h-full transition-all"
                  style={{ width: `${player1Percentage}%` }}
                />
                <div
                  className="bg-secondary h-full transition-all"
                  style={{ width: `${100 - player1Percentage}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Detailed View */}
        <Tabs defaultValue="sets" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="sets">Set Breakdown</TabsTrigger>
            <TabsTrigger value="timeline">Point Timeline</TabsTrigger>
            <TabsTrigger value="stats">Statistics</TabsTrigger>
          </TabsList>

          <TabsContent value="sets" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Set-by-Set Breakdown</CardTitle>
                <CardDescription>Detailed scores for each set</CardDescription>
              </CardHeader>
              <CardContent>
                {computed.sets.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No sets recorded for this match yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {computed.sets.map((set, index) => (
                      <div
                        key={set.id}
                        className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                      >
                        <div className="flex items-center gap-4">
                          <span className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold">
                            {set.setNumber || index + 1}
                          </span>
                          <div>
                            <span className="text-sm text-muted-foreground">
                              Set {set.setNumber || index + 1}
                            </span>
                            <p className="text-xs text-muted-foreground">
                              {set.points.length} points
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-8">
                          <span
                            className={`font-mono text-2xl font-bold ${
                              set.player1 > set.player2 ? "text-accent" : ""
                            }`}
                          >
                            {set.player1}
                          </span>
                          <span className="text-muted-foreground text-xl">-</span>
                          <span
                            className={`font-mono text-2xl font-bold ${
                              set.player2 > set.player1 ? "text-accent" : ""
                            }`}
                          >
                            {set.player2}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          {set.duration}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="timeline" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Point-by-Point Timeline</CardTitle>
                <CardDescription>Complete progression of each set</CardDescription>
              </CardHeader>
              <CardContent>
                {computed.sets.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No points recorded yet.
                  </p>
                ) : (
                  <Tabs defaultValue={`set-${computed.sets[0].setNumber}`}>
                    <TabsList>
                      {computed.sets.map((set) => (
                        <TabsTrigger key={set.id} value={`set-${set.setNumber}`}>
                          Set {set.setNumber}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    {computed.sets.map((set) => (
                      <TabsContent key={set.id} value={`set-${set.setNumber}`}>
                        <ScrollArea className="h-[300px] mt-4">
                          <div className="space-y-1">
                            {set.points.map((point, pointIndex) => (
                              <div
                                key={pointIndex}
                                className={`flex items-center gap-3 p-2 rounded text-sm ${
                                  point.scorer === "p1" ? "bg-primary/5" : "bg-secondary/5"
                                }`}
                              >
                                <span className="text-xs text-muted-foreground w-6">
                                  #{pointIndex + 1}
                                </span>
                                <span
                                  className={`flex-1 ${
                                    point.scorer === "p1"
                                      ? "font-medium"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {point.scorer === "p1" ? computed.p1Name : computed.p2Name}
                                </span>
                                <span className="font-mono">{point.score}</span>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </TabsContent>
                    ))}
                  </Tabs>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="stats" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Match Statistics
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-4">
                    <h4 className="font-semibold text-lg">{computed.p1Name}</h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Total Points</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player1.totalPoints}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Longest Streak</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player1.longestStreak}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Deuce Wins</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player1.deuceWins}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Avg Points/Set</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player1.avgPointsPerSet}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-semibold text-lg">{computed.p2Name}</h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Total Points</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player2.totalPoints}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Longest Streak</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player2.longestStreak}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Deuce Wins</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player2.deuceWins}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Avg Points/Set</span>
                        <span className="font-mono font-bold">
                          {computed.stats.player2.avgPointsPerSet}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Actions */}
        <div className="flex gap-4 justify-center">
          <Button variant="outline" asChild>
            <Link to={`/tournaments/${match.tournament_id}`}>Back to Tournament</Link>
          </Button>
        </div>
      </div>
    </MainLayout>
  );
}
