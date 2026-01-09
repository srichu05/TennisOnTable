import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SetResult } from "@/types";
import { Trophy, Clock } from "lucide-react";

interface SetHistoryProps {
  player1Name: string;
  player2Name: string;
  sets: SetResult[];
  currentSet: number;
  currentScore: { player1: number; player2: number };
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function SetHistory({
  player1Name,
  player2Name,
  sets,
  currentSet,
  currentScore,
}: SetHistoryProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          Set History
          <Badge variant="outline" className="ml-auto">Set {currentSet}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2 text-sm font-medium text-muted-foreground">Player</th>
                {sets.map((_, index) => (
                  <th key={index} className="text-center py-2 text-sm font-medium text-muted-foreground w-16">
                    S{index + 1}
                  </th>
                ))}
                {sets.length < 7 && (
                  <th className="text-center py-2 text-sm font-medium text-primary w-16">
                    S{currentSet}
                  </th>
                )}
                <th className="text-center py-2 text-sm font-medium text-muted-foreground w-16">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {/* Player 1 */}
              <tr className="border-b">
                <td className="py-3 font-medium">{player1Name}</td>
                {sets.map((set, index) => (
                  <td 
                    key={index} 
                    className={`text-center py-3 font-mono font-bold ${
                      set.winnerId === 'player1' ? 'text-accent' : 'text-muted-foreground'
                    }`}
                  >
                    {set.player1Score}
                  </td>
                ))}
                {sets.length < 7 && (
                  <td className="text-center py-3 font-mono font-bold text-primary">
                    {currentScore.player1}
                  </td>
                )}
                <td className="text-center py-3 font-mono font-bold">
                  {sets.filter(s => s.winnerId === 'player1').length}
                </td>
              </tr>
              {/* Player 2 */}
              <tr>
                <td className="py-3 font-medium">{player2Name}</td>
                {sets.map((set, index) => (
                  <td 
                    key={index} 
                    className={`text-center py-3 font-mono font-bold ${
                      set.winnerId === 'player2' ? 'text-accent' : 'text-muted-foreground'
                    }`}
                  >
                    {set.player2Score}
                  </td>
                ))}
                {sets.length < 7 && (
                  <td className="text-center py-3 font-mono font-bold text-primary">
                    {currentScore.player2}
                  </td>
                )}
                <td className="text-center py-3 font-mono font-bold">
                  {sets.filter(s => s.winnerId === 'player2').length}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        
        {/* Set Durations */}
        {sets.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {sets.map((set, index) => (
              <div key={index} className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                S{index + 1}: {formatDuration(set.duration)}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
