import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Clock, Trophy } from "lucide-react";
import { Link, useParams } from "react-router-dom";

// Mock match history data
const matchData = {
  id: "1",
  player1: "John Smith",
  player2: "Maria Garcia",
  winner: "John Smith",
  finalScore: "3-1",
  duration: "45 min",
  sets: [
    { player1: 11, player2: 8, duration: "12 min" },
    { player1: 11, player2: 9, duration: "10 min" },
    { player1: 7, player2: 11, duration: "11 min" },
    { player1: 11, player2: 6, duration: "8 min" },
  ],
};

export default function MatchHistory() {
  const { id } = useParams();

  return (
    <MainLayout>
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link to="/tournaments">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Match History</h1>
            <p className="text-muted-foreground">
              Detailed breakdown of the match
            </p>
          </div>
        </div>

        {/* Match Summary */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Match Summary</CardTitle>
              <Badge className="bg-accent text-accent-foreground">Completed</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className={`text-2xl font-bold ${matchData.winner === matchData.player1 ? "text-accent" : ""}`}>
                  {matchData.player1}
                </p>
                {matchData.winner === matchData.player1 && (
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
                <p className={`text-2xl font-bold ${matchData.winner === matchData.player2 ? "text-accent" : ""}`}>
                  {matchData.player2}
                </p>
                {matchData.winner === matchData.player2 && (
                  <Badge className="mt-2 bg-accent text-accent-foreground">
                    <Trophy className="mr-1 h-3 w-3" />
                    Winner
                  </Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Set-by-Set Breakdown */}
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
                    <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-bold">
                      {index + 1}
                    </span>
                    <span className="text-sm text-muted-foreground">Set {index + 1}</span>
                  </div>
                  <div className="flex items-center gap-8">
                    <span className={`font-mono text-xl font-bold ${set.player1 > set.player2 ? "text-accent" : ""}`}>
                      {set.player1}
                    </span>
                    <span className="text-muted-foreground">-</span>
                    <span className={`font-mono text-xl font-bold ${set.player2 > set.player1 ? "text-accent" : ""}`}>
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

        {/* Actions */}
        <div className="flex gap-4">
          <Button variant="outline" className="flex-1">
            Export Match Data
          </Button>
          <Button variant="outline" className="flex-1">
            View Point Timeline
          </Button>
        </div>
      </div>
    </MainLayout>
  );
}
