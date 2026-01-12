import { MainLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Clock, Keyboard, Loader2, AlertCircle, Wifi, WifiOff } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useRealtimeMatch } from "@/hooks/useRealtimeMatch";
import { useEffect, useCallback, useState } from "react";
import {
  ScoreDisplay,
  MatchControls,
  SetHistory,
  PointTimeline,
  MatchStatusBadge,
} from "@/components/match";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

export default function LiveMatch() {
  const { id } = useParams();
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [isConnected, setIsConnected] = useState(true);

  const {
    matchState,
    isDeuce,
    isLoading,
    error,
    startMatch,
    pauseMatch,
    resumeMatch,
    addPoint,
    undoLastPoint,
    endMatch,
    getMatchDuration,
    getWinner,
  } = useRealtimeMatch({
    matchId: id || '',
    pointsToWin: 11,
    setsToWin: 3,
  });

  const winner = getWinner();

  // Monitor connection status
  useEffect(() => {
    const handleOnline = () => setIsConnected(true);
    const handleOffline = () => setIsConnected(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Keyboard shortcuts
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }

    switch (e.key.toLowerCase()) {
      case 'a':
      case 'arrowleft':
        if (matchState.status === 'in_progress') {
          addPoint('player1');
        }
        break;
      case 'l':
      case 'arrowright':
        if (matchState.status === 'in_progress') {
          addPoint('player2');
        }
        break;
      case ' ':
        e.preventDefault();
        if (matchState.status === 'scheduled') {
          startMatch();
        } else if (matchState.status === 'in_progress') {
          pauseMatch();
        } else if (matchState.status === 'paused') {
          resumeMatch();
        }
        break;
      case 'z':
        if (e.ctrlKey || e.metaKey) {
          undoLastPoint();
        }
        break;
      case '?':
        setShowShortcuts(true);
        break;
    }
  }, [matchState.status, addPoint, startMatch, pauseMatch, resumeMatch, undoLastPoint]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Loading match...</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (error) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Alert variant="destructive" className="max-w-md">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error loading match</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
            <Button variant="outline" className="mt-4" asChild>
              <Link to="/tournaments">Back to Tournaments</Link>
            </Button>
          </Alert>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Connection Status Banner */}
        {!isConnected && (
          <Alert variant="destructive">
            <WifiOff className="h-4 w-4" />
            <AlertTitle>Connection Lost</AlertTitle>
            <AlertDescription>
              You are currently offline. Scores will sync when connection is restored.
            </AlertDescription>
          </Alert>
        )}

        {/* Page Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to="/tournaments">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">Live Match</h1>
                <Badge variant="outline" className="gap-1">
                  {isConnected ? (
                    <>
                      <Wifi className="h-3 w-3 text-green-500" />
                      <span className="text-xs">Live</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3 text-destructive" />
                      <span className="text-xs">Offline</span>
                    </>
                  )}
                </Badge>
              </div>
              <p className="text-muted-foreground">
                Set {matchState.currentSet} • Best of {matchState.setsToWin * 2 - 1}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => setShowShortcuts(true)}>
                    <Keyboard className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Keyboard shortcuts (?)</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <MatchStatusBadge status={matchState.status} isDeuce={isDeuce} />
          </div>
        </div>

        {/* Score Display */}
        <ScoreDisplay
          player1={matchState.player1}
          player2={matchState.player2}
          isComplete={matchState.status === 'completed'}
          winnerId={winner ? (winner.name === matchState.player1.name ? 'player1' : 'player2') : null}
          disabled={matchState.status !== 'in_progress'}
          onAddPoint={addPoint}
        />

        {/* Match Controls */}
        <MatchControls
          status={matchState.status}
          canUndo={matchState.pointHistory.length > 0}
          onStart={startMatch}
          onPause={pauseMatch}
          onResume={resumeMatch}
          onUndo={undoLastPoint}
          onEnd={endMatch}
        />

        {/* Set History & Point Timeline */}
        <div className="grid gap-6 lg:grid-cols-2">
          <SetHistory
            player1Name={matchState.player1.name}
            player2Name={matchState.player2.name}
            sets={matchState.setHistory}
            currentSet={matchState.currentSet}
            currentScore={{ player1: matchState.player1.score, player2: matchState.player2.score }}
          />
          <PointTimeline
            points={matchState.pointHistory}
            player1Name={matchState.player1.name}
            player2Name={matchState.player2.name}
            currentSet={matchState.currentSet}
          />
        </div>

        {/* Quick Info */}
        <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            First to {matchState.pointsToWin} points
          </div>
          <div>Win by 2 in deuce</div>
          {matchState.status !== 'scheduled' && (
            <div className="font-mono">{formatTime(getMatchDuration())}</div>
          )}
        </div>

        {/* Actions for completed match */}
        {matchState.status === 'completed' && (
          <div className="flex justify-center gap-4">
            <Button variant="outline" asChild>
              <Link to={`/matches/${id}/history`}>View Full History</Link>
            </Button>
            <Button asChild>
              <Link to="/tournaments">Back to Tournament</Link>
            </Button>
          </div>
        )}
      </div>

      {/* Keyboard Shortcuts Dialog */}
      <Dialog open={showShortcuts} onOpenChange={setShowShortcuts}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
            <DialogDescription>Use these shortcuts for faster scoring</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <div className="flex justify-between items-center">
              <span className="text-sm">Add point to Player 1</span>
              <div className="flex gap-1">
                <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">A</kbd>
                <span className="text-muted-foreground">or</span>
                <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">←</kbd>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Add point to Player 2</span>
              <div className="flex gap-1">
                <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">L</kbd>
                <span className="text-muted-foreground">or</span>
                <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">→</kbd>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Start / Pause / Resume</span>
              <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">Space</kbd>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Undo last point</span>
              <div className="flex gap-1">
                <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">Ctrl</kbd>
                <span>+</span>
                <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">Z</kbd>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Show shortcuts</span>
              <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">?</kbd>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
