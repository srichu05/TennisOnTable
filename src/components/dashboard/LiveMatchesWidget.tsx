import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Play, Zap } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface LiveMatch {
  id: string;
  tournament?: { name: string } | null;
  player1?: { id: string; name: string } | null;
  player2?: { id: string; name: string } | null;
  currentSet?: {
    player1_score: number;
    player2_score: number;
    set_number: number;
  } | null;
  player1Sets: number;
  player2Sets: number;
}

interface LiveMatchesWidgetProps {
  matches: LiveMatch[];
  isLoading?: boolean;
}

export function LiveMatchesWidget({ matches, isLoading }: LiveMatchesWidgetProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Zap className="h-5 w-5 text-orange-500" />
            Live Matches
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="p-4 rounded-lg border bg-card">
              <Skeleton className="h-4 w-32 mb-3" />
              <div className="flex items-center justify-between">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-10 w-20" />
                <Skeleton className="h-6 w-24" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (matches.length === 0) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Zap className="h-5 w-5 text-muted-foreground" />
            Live Matches
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Play className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>No live matches at the moment</p>
            <p className="text-sm">Start a match from the Tournaments page</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-orange-500/30">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Zap className="h-5 w-5 text-orange-500 animate-pulse" />
          Live Matches
          <Badge variant="secondary" className="ml-2">{matches.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {matches.map((match) => (
          <Link 
            key={match.id} 
            to={`/matches/${match.id}`}
            className="block"
          >
            <div className="p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors cursor-pointer">
              {/* Tournament name */}
              <p className="text-xs text-muted-foreground mb-2 truncate">
                {match.tournament?.name || 'Tournament'}
              </p>
              
              {/* Players and score */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 text-right">
                  <p className="font-medium truncate">
                    {match.player1?.name || 'TBD'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Sets: {match.player1Sets}
                  </p>
                </div>
                
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-2 bg-primary/10 px-3 py-2 rounded-lg">
                    <span className="text-2xl font-bold font-mono">
                      {match.currentSet?.player1_score || 0}
                    </span>
                    <span className="text-muted-foreground">-</span>
                    <span className="text-2xl font-bold font-mono">
                      {match.currentSet?.player2_score || 0}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground mt-1">
                    Set {match.currentSet?.set_number || 1}
                  </span>
                </div>
                
                <div className="flex-1">
                  <p className="font-medium truncate">
                    {match.player2?.name || 'TBD'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Sets: {match.player2Sets}
                  </p>
                </div>
              </div>
            </div>
          </Link>
        ))}
        
        {matches.length > 0 && (
          <div className="text-center pt-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/tournaments">View All Matches</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
