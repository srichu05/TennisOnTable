import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Clock, Trophy, Download, Share2, TrendingUp } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";

// Mock match history data
const matchData = {
  id: "1",
  tournament: "Summer Championship 2024",
  round: "Semi-Final",
  player1: { name: "John Smith", id: "p1" },
  player2: { name: "Maria Garcia", id: "p2" },
  winner: "John Smith",
  finalScore: "3-1",
  duration: "45 min",
  date: "2024-01-09",
  sets: [
    { 
      player1: 11, 
      player2: 8, 
      duration: "12 min",
      points: [
        { scorer: "p1", score: "1-0" },
        { scorer: "p1", score: "2-0" },
        { scorer: "p2", score: "2-1" },
        { scorer: "p1", score: "3-1" },
        { scorer: "p1", score: "4-1" },
        { scorer: "p2", score: "4-2" },
        { scorer: "p1", score: "5-2" },
        { scorer: "p2", score: "5-3" },
        { scorer: "p1", score: "6-3" },
        { scorer: "p1", score: "7-3" },
        { scorer: "p2", score: "7-4" },
        { scorer: "p1", score: "8-4" },
        { scorer: "p2", score: "8-5" },
        { scorer: "p1", score: "9-5" },
        { scorer: "p2", score: "9-6" },
        { scorer: "p2", score: "9-7" },
        { scorer: "p1", score: "10-7" },
        { scorer: "p2", score: "10-8" },
        { scorer: "p1", score: "11-8" },
      ]
    },
    { 
      player1: 11, 
      player2: 9, 
      duration: "10 min",
      points: Array(20).fill(null).map((_, i) => ({ scorer: i % 2 === 0 ? "p1" : "p2", score: `${Math.ceil((i+1)/2)}-${Math.floor((i+1)/2)}` }))
    },
    { 
      player1: 7, 
      player2: 11, 
      duration: "11 min",
      points: Array(18).fill(null).map((_, i) => ({ scorer: i % 3 === 0 ? "p1" : "p2", score: `${Math.floor((i+1)/3)}-${i+1-Math.floor((i+1)/3)}` }))
    },
    { 
      player1: 11, 
      player2: 6, 
      duration: "8 min",
      points: Array(17).fill(null).map((_, i) => ({ scorer: i % 2 === 0 ? "p1" : "p2", score: `${Math.ceil((i+1)/1.5)}-${Math.floor((i+1)/2.8)}` }))
    },
  ],
  stats: {
    player1: {
      totalPoints: 40,
      longestStreak: 4,
      deuceWins: 1,
      avgPointsPerSet: 10,
    },
    player2: {
      totalPoints: 34,
      longestStreak: 3,
      deuceWins: 0,
      avgPointsPerSet: 8.5,
    },
  },
};

export default function MatchHistory() {
  const { id } = useParams();

  const totalPoints = matchData.stats.player1.totalPoints + matchData.stats.player2.totalPoints;
  const player1Percentage = (matchData.stats.player1.totalPoints / totalPoints) * 100;

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/tournaments">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Match History</h1>
              <p className="text-muted-foreground">
                {matchData.tournament} • {matchData.round}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </Button>
            <Button variant="outline" size="sm">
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
              <Badge className="bg-accent text-accent-foreground">Completed</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-center py-4">
              <div>
                <p className={`text-2xl font-bold ${matchData.winner === matchData.player1.name ? "text-accent" : ""}`}>
                  {matchData.player1.name}
                </p>
                {matchData.winner === matchData.player1.name && (
                  <Badge className="mt-2 bg-accent text-accent-foreground">
                    <Trophy className="mr-1 h-3 w-3" />
                    Winner
                  </Badge>
                )}
              </div>
              <div>
                <p className="score-medium">{matchData.finalScore}</p>
                <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 mt-2">
                  <Clock className="h-4 w-4" />
                  {matchData.duration}
                </p>
              </div>
              <div>
                <p className={`text-2xl font-bold ${matchData.winner === matchData.player2.name ? "text-accent" : ""}`}>
                  {matchData.player2.name}
                </p>
                {matchData.winner === matchData.player2.name && (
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
                <span>{matchData.stats.player1.totalPoints} pts</span>
                <span>Point Distribution</span>
                <span>{matchData.stats.player2.totalPoints} pts</span>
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
                <div className="space-y-4">
                  {matchData.sets.map((set, index) => (
                    <div key={index} className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-4">
                        <span className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-bold">
                          {index + 1}
                        </span>
                        <div>
                          <span className="text-sm text-muted-foreground">Set {index + 1}</span>
                          <p className="text-xs text-muted-foreground">{set.points.length} points</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-8">
                        <span className={`font-mono text-2xl font-bold ${set.player1 > set.player2 ? "text-accent" : ""}`}>
                          {set.player1}
                        </span>
                        <span className="text-muted-foreground text-xl">-</span>
                        <span className={`font-mono text-2xl font-bold ${set.player2 > set.player1 ? "text-accent" : ""}`}>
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
                <Tabs defaultValue="set-1">
                  <TabsList>
                    {matchData.sets.map((_, index) => (
                      <TabsTrigger key={index} value={`set-${index + 1}`}>
                        Set {index + 1}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {matchData.sets.map((set, setIndex) => (
                    <TabsContent key={setIndex} value={`set-${setIndex + 1}`}>
                      <ScrollArea className="h-[300px] mt-4">
                        <div className="space-y-1">
                          {set.points.map((point, pointIndex) => (
                            <div 
                              key={pointIndex}
                              className={`
                                flex items-center gap-3 p-2 rounded text-sm
                                ${point.scorer === 'p1' ? 'bg-primary/5' : 'bg-secondary/5'}
                              `}
                            >
                              <span className="text-xs text-muted-foreground w-6">
                                #{pointIndex + 1}
                              </span>
                              <span className={`flex-1 ${point.scorer === 'p1' ? 'font-medium' : 'text-muted-foreground'}`}>
                                {point.scorer === 'p1' ? matchData.player1.name : matchData.player2.name}
                              </span>
                              <span className="font-mono">
                                {point.score}
                              </span>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    </TabsContent>
                  ))}
                </Tabs>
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
                  {/* Player 1 Stats */}
                  <div className="space-y-4">
                    <h4 className="font-semibold text-lg">{matchData.player1.name}</h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Total Points</span>
                        <span className="font-mono font-bold">{matchData.stats.player1.totalPoints}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Longest Streak</span>
                        <span className="font-mono font-bold">{matchData.stats.player1.longestStreak}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Deuce Wins</span>
                        <span className="font-mono font-bold">{matchData.stats.player1.deuceWins}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Avg Points/Set</span>
                        <span className="font-mono font-bold">{matchData.stats.player1.avgPointsPerSet}</span>
                      </div>
                    </div>
                  </div>

                  {/* Player 2 Stats */}
                  <div className="space-y-4">
                    <h4 className="font-semibold text-lg">{matchData.player2.name}</h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Total Points</span>
                        <span className="font-mono font-bold">{matchData.stats.player2.totalPoints}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Longest Streak</span>
                        <span className="font-mono font-bold">{matchData.stats.player2.longestStreak}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Deuce Wins</span>
                        <span className="font-mono font-bold">{matchData.stats.player2.deuceWins}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Avg Points/Set</span>
                        <span className="font-mono font-bold">{matchData.stats.player2.avgPointsPerSet}</span>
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
            <Link to="/tournaments">Back to Tournament</Link>
          </Button>
        </div>
      </div>
    </MainLayout>
  );
}
