import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Trophy } from "lucide-react";

interface PlayerScoreProps {
  name: string;
  score: number;
  sets: number;
  isWinner?: boolean;
  disabled?: boolean;
  onAddPoint: () => void;
}

function PlayerScore({ name, score, sets, isWinner, disabled, onAddPoint }: PlayerScoreProps) {
  return (
    <button
      onClick={onAddPoint}
      disabled={disabled}
      className={`
        p-8 transition-all duration-200 flex-1
        hover:bg-muted/50 active:scale-[0.99]
        disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent
        ${isWinner ? 'bg-accent/5' : ''}
      `}
    >
      <div className="text-center space-y-4">
        <div className="flex items-center justify-center gap-2">
          <p className="text-lg font-medium">{name}</p>
          {isWinner && (
            <Trophy className="h-5 w-5 text-accent" />
          )}
        </div>
        <p className="score-large text-primary transition-transform">{score}</p>
        <div className="flex items-center justify-center gap-2">
          <span className="text-sm text-muted-foreground">Sets:</span>
          <span className="font-mono font-bold text-2xl">{sets}</span>
        </div>
      </div>
    </button>
  );
}

interface ScoreDisplayProps {
  player1: { name: string; score: number; sets: number };
  player2: { name: string; score: number; sets: number };
  isComplete?: boolean;
  winnerId?: 'player1' | 'player2' | null;
  disabled?: boolean;
  onAddPoint: (player: 'player1' | 'player2') => void;
}

export function ScoreDisplay({
  player1,
  player2,
  isComplete,
  winnerId,
  disabled,
  onAddPoint,
}: ScoreDisplayProps) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-2 divide-x">
          <PlayerScore
            name={player1.name}
            score={player1.score}
            sets={player1.sets}
            isWinner={winnerId === 'player1'}
            disabled={disabled || isComplete}
            onAddPoint={() => onAddPoint('player1')}
          />
          <PlayerScore
            name={player2.name}
            score={player2.score}
            sets={player2.sets}
            isWinner={winnerId === 'player2'}
            disabled={disabled || isComplete}
            onAddPoint={() => onAddPoint('player2')}
          />
        </div>
      </CardContent>
    </Card>
  );
}
