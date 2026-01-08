import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Match } from "@/types";
import { format } from "date-fns";
import { Clock, Play } from "lucide-react";
import { Link } from "react-router-dom";

interface UpcomingMatchesProps {
  matches: Match[];
}

function getPlayerName(player: Match['player1']): string {
  if ('name' in player) {
    return player.name;
  }
  return 'Unknown';
}

export function UpcomingMatches({ matches }: UpcomingMatchesProps) {
  const scheduledMatches = matches.filter(m => m.status === 'scheduled' || m.status === 'in_progress');

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Upcoming Matches</CardTitle>
        <Link to="/tournaments">
          <Button variant="ghost" size="sm">View All</Button>
        </Link>
      </CardHeader>
      <CardContent>
        {scheduledMatches.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No upcoming matches scheduled
          </p>
        ) : (
          <div className="space-y-3">
            {scheduledMatches.map((match) => (
              <div 
                key={match.id}
                className="p-3 rounded-lg border border-border bg-card hover:bg-accent/50 transition-colors animate-fade-in"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">{match.tournamentName}</span>
                  <Badge 
                    variant={match.status === 'in_progress' ? 'default' : 'secondary'}
                    className={match.status === 'in_progress' ? 'bg-live animate-pulse-live' : ''}
                  >
                    {match.status === 'in_progress' ? 'LIVE' : match.round}
                  </Badge>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{getPlayerName(match.player1)}</p>
                    <p className="text-xs text-muted-foreground">vs</p>
                    <p className="font-medium text-sm">{getPlayerName(match.player2)}</p>
                  </div>
                  
                  {match.status === 'in_progress' ? (
                    <div className="text-right font-mono">
                      <p className="text-sm font-bold">
                        {match.player1Score.reduce((a, b) => a + b, 0)} - {match.player2Score.reduce((a, b) => a + b, 0)}
                      </p>
                    </div>
                  ) : (
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span className="text-xs">
                          {format(new Date(match.scheduledTime), 'MMM d, h:mm a')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                
                {match.status === 'in_progress' && (
                  <Link to={`/matches/${match.id}`}>
                    <Button size="sm" className="w-full mt-2" variant="secondary">
                      <Play className="h-3 w-3 mr-1" />
                      Watch Live
                    </Button>
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
