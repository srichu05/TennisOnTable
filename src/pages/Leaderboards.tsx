import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Medal, 
  Trophy, 
  Calendar,
  TrendingUp
} from "lucide-react";
import { Link } from "react-router-dom";

// Mock leaderboard data
const leaderboard = [
  { rank: 1, name: "John Smith", wins: 35, losses: 7, points: 105 },
  { rank: 2, name: "Maria Garcia", wins: 28, losses: 12, points: 84 },
  { rank: 3, name: "Alex Chen", wins: 25, losses: 15, points: 75 },
  { rank: 4, name: "Sara Johnson", wins: 22, losses: 18, points: 66 },
  { rank: 5, name: "Mike Brown", wins: 20, losses: 20, points: 60 },
  { rank: 6, name: "Lisa Wang", wins: 18, losses: 22, points: 54 },
];

const upcomingMatches = [
  { id: "1", opponent: "Maria Garcia", tournament: "Summer Championship", time: "Today, 2:00 PM" },
  { id: "2", opponent: "Alex Chen", tournament: "Summer Championship", time: "Tomorrow, 10:00 AM" },
];

const recentResults = [
  { id: "1", opponent: "Sara Johnson", result: "Win", score: "3-1" },
  { id: "2", opponent: "Mike Brown", result: "Win", score: "3-0" },
  { id: "3", opponent: "Lisa Wang", result: "Loss", score: "2-3" },
];

export default function Leaderboards() {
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

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Leaderboard */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Medal className="h-5 w-5" />
                Overall Standings
              </CardTitle>
              <CardDescription>Top performers across all tournaments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {leaderboard.map((player) => (
                  <div
                    key={player.rank}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      player.rank <= 3 ? "bg-primary/5 border border-primary/20" : "bg-muted/50"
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
                      <span className="font-medium">{player.name}</span>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-sm text-muted-foreground">
                        <span className="text-accent">{player.wins}W</span>
                        {" - "}
                        <span>{player.losses}L</span>
                      </div>
                      <span className="font-mono font-bold w-16 text-right">{player.points} pts</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Side Panel */}
          <div className="space-y-6">
            {/* Upcoming Matches */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Your Upcoming Matches
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {upcomingMatches.map((match) => (
                    <div key={match.id} className="p-3 rounded-lg bg-muted/50">
                      <p className="font-medium">vs {match.opponent}</p>
                      <p className="text-xs text-muted-foreground">{match.tournament}</p>
                      <p className="text-xs text-primary mt-1">{match.time}</p>
                    </div>
                  ))}
                </div>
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
                <div className="space-y-2">
                  {recentResults.map((match) => (
                    <div key={match.id} className="flex items-center justify-between p-2 rounded bg-muted/50">
                      <span className="text-sm">vs {match.opponent}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm">{match.score}</span>
                        <Badge
                          variant={match.result === "Win" ? "default" : "destructive"}
                          className={match.result === "Win" ? "bg-accent" : ""}
                        >
                          {match.result}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Personal Stats */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Trophy className="h-5 w-5" />
                  Your Stats
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono text-accent">35</p>
                    <p className="text-xs text-muted-foreground">Wins</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono">7</p>
                    <p className="text-xs text-muted-foreground">Losses</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono">83%</p>
                    <p className="text-xs text-muted-foreground">Win Rate</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-2xl font-bold font-mono">#1</p>
                    <p className="text-xs text-muted-foreground">Rank</p>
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
