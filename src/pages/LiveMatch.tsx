import { useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  RotateCcw, 
  CheckCircle,
  Clock
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

export default function LiveMatch() {
  const { id } = useParams();
  const { toast } = useToast();

  const [matchState, setMatchState] = useState({
    status: "in_progress" as "not_started" | "in_progress" | "paused" | "completed",
    player1: { name: "John Smith", score: 9, sets: 2 },
    player2: { name: "Maria Garcia", score: 10, sets: 1 },
    currentSet: 4,
    pointsToWin: 11,
    setsToWin: 3,
    setHistory: [
      { player1: 11, player2: 8 },
      { player1: 11, player2: 9 },
      { player1: 7, player2: 11 },
    ],
  });

  const isDeuce = matchState.player1.score >= 10 && matchState.player2.score >= 10;

  const addPoint = (player: "player1" | "player2") => {
    setMatchState((prev) => {
      const newState = { ...prev };
      newState[player].score += 1;

      // Check for set win
      const player1Score = newState.player1.score;
      const player2Score = newState.player2.score;
      const minScore = prev.pointsToWin;
      const leadRequired = isDeuce ? 2 : 2;

      const player1Wins = player1Score >= minScore && player1Score - player2Score >= leadRequired;
      const player2Wins = player2Score >= minScore && player2Score - player1Score >= leadRequired;

      if (player1Wins || player2Wins) {
        // Record set
        newState.setHistory = [
          ...prev.setHistory,
          { player1: player1Score, player2: player2Score },
        ];
        
        // Update sets won
        if (player1Wins) newState.player1.sets += 1;
        if (player2Wins) newState.player2.sets += 1;

        // Reset scores
        newState.player1.score = 0;
        newState.player2.score = 0;
        newState.currentSet += 1;

        // Check for match win
        if (newState.player1.sets >= prev.setsToWin || newState.player2.sets >= prev.setsToWin) {
          newState.status = "completed";
          toast({
            title: "Match Complete!",
            description: `${newState.player1.sets >= prev.setsToWin ? newState.player1.name : newState.player2.name} wins!`,
          });
        }
      }

      return newState;
    });
  };

  const undoLastPoint = () => {
    toast({
      title: "Point Undone",
      description: "Last point has been removed.",
    });
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/tournaments">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Live Match</h1>
              <p className="text-muted-foreground">Set {matchState.currentSet}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {matchState.status === "in_progress" && (
              <Badge className="bg-destructive text-destructive-foreground animate-pulse-live">
                <span className="w-2 h-2 rounded-full bg-current mr-2" />
                LIVE
              </Badge>
            )}
            {isDeuce && (
              <Badge className="bg-secondary text-secondary-foreground">
                DEUCE
              </Badge>
            )}
          </div>
        </div>

        {/* Score Display */}
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="grid grid-cols-2 divide-x">
              {/* Player 1 */}
              <button
                onClick={() => addPoint("player1")}
                disabled={matchState.status === "completed"}
                className="p-8 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="text-center space-y-4">
                  <p className="text-lg font-medium">{matchState.player1.name}</p>
                  <p className="score-large text-primary">{matchState.player1.score}</p>
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-sm text-muted-foreground">Sets:</span>
                    <span className="font-mono font-bold text-2xl">{matchState.player1.sets}</span>
                  </div>
                </div>
              </button>

              {/* Player 2 */}
              <button
                onClick={() => addPoint("player2")}
                disabled={matchState.status === "completed"}
                className="p-8 hover:bg-muted/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="text-center space-y-4">
                  <p className="text-lg font-medium">{matchState.player2.name}</p>
                  <p className="score-large text-primary">{matchState.player2.score}</p>
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-sm text-muted-foreground">Sets:</span>
                    <span className="font-mono font-bold text-2xl">{matchState.player2.sets}</span>
                  </div>
                </div>
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Match Controls */}
        <div className="flex justify-center gap-4">
          <Button variant="outline" onClick={undoLastPoint}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Undo
          </Button>
          {matchState.status === "in_progress" ? (
            <Button variant="outline" onClick={() => setMatchState((s) => ({ ...s, status: "paused" }))}>
              <Pause className="mr-2 h-4 w-4" />
              Pause
            </Button>
          ) : matchState.status === "paused" ? (
            <Button onClick={() => setMatchState((s) => ({ ...s, status: "in_progress" }))}>
              <Play className="mr-2 h-4 w-4" />
              Resume
            </Button>
          ) : null}
          {matchState.status !== "completed" && (
            <Button 
              variant="destructive" 
              onClick={() => {
                setMatchState((s) => ({ ...s, status: "completed" }));
                toast({ title: "Match Ended", description: "Match has been marked as complete." });
              }}
            >
              <CheckCircle className="mr-2 h-4 w-4" />
              End Match
            </Button>
          )}
        </div>

        {/* Set History */}
        <Card>
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-4">Set History</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                {matchState.setHistory.map((set, index) => (
                  <div key={index} className="flex items-center justify-between p-2 rounded bg-muted/50">
                    <span className="text-sm text-muted-foreground">Set {index + 1}</span>
                    <span className={`font-mono font-bold ${set.player1 > set.player2 ? "text-accent" : ""}`}>
                      {set.player1}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {matchState.setHistory.map((set, index) => (
                  <div key={index} className="flex items-center justify-between p-2 rounded bg-muted/50">
                    <span className={`font-mono font-bold ${set.player2 > set.player1 ? "text-accent" : ""}`}>
                      {set.player2}
                    </span>
                    <span className="text-sm text-muted-foreground">Set {index + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Info */}
        <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            First to {matchState.pointsToWin} points
          </div>
          <div>Best of {matchState.setsToWin * 2 - 1} sets</div>
        </div>
      </div>
    </MainLayout>
  );
}
