import { useState, useCallback, useRef, useEffect } from 'react';
import { LiveMatchState, PointEvent, SetResult, MatchStatus } from '@/types';

interface UseMatchScoringProps {
  matchId: string;
  player1Name: string;
  player2Name: string;
  pointsToWin: 11 | 21;
  setsToWin: number;
}

export function useMatchScoring({
  matchId,
  player1Name,
  player2Name,
  pointsToWin,
  setsToWin,
}: UseMatchScoringProps) {
  const [matchState, setMatchState] = useState<LiveMatchState>({
    id: matchId,
    status: 'scheduled',
    player1: { id: 'p1', name: player1Name, score: 0, sets: 0 },
    player2: { id: 'p2', name: player2Name, score: 0, sets: 0 },
    currentSet: 1,
    pointsToWin,
    setsToWin,
    setHistory: [],
    pointHistory: [],
  });

  const setStartTimeRef = useRef<number>(Date.now());
  const matchStartTimeRef = useRef<number | null>(null);

  const isDeuce = matchState.player1.score >= (pointsToWin - 1) && 
                  matchState.player2.score >= (pointsToWin - 1);

  const canWinSet = (score1: number, score2: number) => {
    if (score1 >= pointsToWin && score1 - score2 >= 2) return 'player1';
    if (score2 >= pointsToWin && score2 - score1 >= 2) return 'player2';
    return null;
  };

  const startMatch = useCallback(() => {
    matchStartTimeRef.current = Date.now();
    setStartTimeRef.current = Date.now();
    setMatchState(prev => ({
      ...prev,
      status: 'in_progress',
      startTime: Date.now(),
      setStartTime: Date.now(),
    }));
  }, []);

  const pauseMatch = useCallback(() => {
    setMatchState(prev => ({ ...prev, status: 'paused' }));
  }, []);

  const resumeMatch = useCallback(() => {
    setMatchState(prev => ({ ...prev, status: 'in_progress' }));
  }, []);

  const addPoint = useCallback((player: 'player1' | 'player2') => {
    setMatchState(prev => {
      if (prev.status !== 'in_progress') return prev;

      const newState = { ...prev };
      const newScore = {
        player1: prev.player1.score + (player === 'player1' ? 1 : 0),
        player2: prev.player2.score + (player === 'player2' ? 1 : 0),
      };

      // Record point event
      const pointEvent: PointEvent = {
        id: `point-${Date.now()}`,
        timestamp: Date.now(),
        scorer: player,
        player1Score: newScore.player1,
        player2Score: newScore.player2,
        setNumber: prev.currentSet,
        isDeuce: newScore.player1 >= (pointsToWin - 1) && newScore.player2 >= (pointsToWin - 1),
      };

      newState.pointHistory = [...prev.pointHistory, pointEvent];
      newState.player1.score = newScore.player1;
      newState.player2.score = newScore.player2;

      // Check for set winner
      const setWinner = canWinSet(newScore.player1, newScore.player2);
      
      if (setWinner) {
        const setDuration = Math.round((Date.now() - setStartTimeRef.current) / 1000);
        const setResult: SetResult = {
          setNumber: prev.currentSet,
          player1Score: newScore.player1,
          player2Score: newScore.player2,
          winnerId: setWinner,
          duration: setDuration,
          pointEvents: newState.pointHistory.filter(p => p.setNumber === prev.currentSet),
        };

        newState.setHistory = [...prev.setHistory, setResult];
        
        if (setWinner === 'player1') {
          newState.player1.sets = prev.player1.sets + 1;
        } else {
          newState.player2.sets = prev.player2.sets + 1;
        }

        // Check for match winner
        if (newState.player1.sets >= setsToWin || newState.player2.sets >= setsToWin) {
          newState.status = 'completed';
          newState.endTime = Date.now();
        } else {
          // Reset for next set
          newState.player1.score = 0;
          newState.player2.score = 0;
          newState.currentSet = prev.currentSet + 1;
          setStartTimeRef.current = Date.now();
        }
      }

      return newState;
    });
  }, [pointsToWin, setsToWin]);

  const undoLastPoint = useCallback(() => {
    setMatchState(prev => {
      if (prev.pointHistory.length === 0) return prev;

      const newState = { ...prev };
      const lastPoint = prev.pointHistory[prev.pointHistory.length - 1];

      // If we're at 0-0 and have set history, we need to restore the previous set
      if (prev.player1.score === 0 && prev.player2.score === 0 && prev.setHistory.length > 0) {
        const lastSet = prev.setHistory[prev.setHistory.length - 1];
        const lastPointOfPrevSet = lastSet.pointEvents[lastSet.pointEvents.length - 1];
        
        // Restore to score just before set was won
        const restoredScore1 = lastPointOfPrevSet.player1Score - (lastPointOfPrevSet.scorer === 'player1' ? 1 : 0);
        const restoredScore2 = lastPointOfPrevSet.player2Score - (lastPointOfPrevSet.scorer === 'player2' ? 1 : 0);

        newState.player1.score = restoredScore1;
        newState.player2.score = restoredScore2;
        newState.currentSet = lastSet.setNumber;
        
        if (lastSet.winnerId === 'player1') {
          newState.player1.sets = prev.player1.sets - 1;
        } else {
          newState.player2.sets = prev.player2.sets - 1;
        }

        newState.setHistory = prev.setHistory.slice(0, -1);
        newState.pointHistory = prev.pointHistory.slice(0, -1);
        
        if (prev.status === 'completed') {
          newState.status = 'in_progress';
          newState.endTime = undefined;
        }
      } else {
        // Normal undo within current set
        newState.pointHistory = prev.pointHistory.slice(0, -1);
        
        if (lastPoint.scorer === 'player1') {
          newState.player1.score = prev.player1.score - 1;
        } else {
          newState.player2.score = prev.player2.score - 1;
        }
      }

      return newState;
    });
  }, []);

  const endMatch = useCallback(() => {
    setMatchState(prev => ({
      ...prev,
      status: 'completed',
      endTime: Date.now(),
    }));
  }, []);

  const getMatchDuration = useCallback(() => {
    if (!matchStartTimeRef.current) return 0;
    const endTime = matchState.endTime || Date.now();
    return Math.round((endTime - matchStartTimeRef.current) / 1000);
  }, [matchState.endTime]);

  const getWinner = useCallback(() => {
    if (matchState.status !== 'completed') return null;
    if (matchState.player1.sets >= setsToWin) return matchState.player1;
    if (matchState.player2.sets >= setsToWin) return matchState.player2;
    // If match ended early, the one with more sets wins
    return matchState.player1.sets > matchState.player2.sets 
      ? matchState.player1 
      : matchState.player2;
  }, [matchState, setsToWin]);

  return {
    matchState,
    isDeuce,
    startMatch,
    pauseMatch,
    resumeMatch,
    addPoint,
    undoLastPoint,
    endMatch,
    getMatchDuration,
    getWinner,
  };
}
