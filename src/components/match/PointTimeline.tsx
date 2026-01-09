import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PointEvent } from "@/types";
import { ScrollArea } from "@/components/ui/scroll-area";

interface PointTimelineProps {
  points: PointEvent[];
  player1Name: string;
  player2Name: string;
  currentSet: number;
}

export function PointTimeline({
  points,
  player1Name,
  player2Name,
  currentSet,
}: PointTimelineProps) {
  const currentSetPoints = points.filter(p => p.setNumber === currentSet);
  const reversedPoints = [...currentSetPoints].reverse();

  if (reversedPoints.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Point Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-8">
            No points scored yet in this set
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center justify-between">
          Point Timeline
          <Badge variant="outline">{currentSetPoints.length} points</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[200px] px-6">
          <div className="space-y-2 pb-4">
            {reversedPoints.map((point, index) => (
              <div 
                key={point.id}
                className={`
                  flex items-center gap-3 p-2 rounded-lg text-sm
                  ${index === 0 ? 'bg-primary/10 border border-primary/20' : 'bg-muted/50'}
                `}
              >
                <span className="text-xs text-muted-foreground w-8">
                  #{currentSetPoints.length - index}
                </span>
                <div className="flex-1 flex items-center gap-2">
                  <span className={point.scorer === 'player1' ? 'font-medium text-accent' : 'text-muted-foreground'}>
                    {point.scorer === 'player1' ? player1Name : player2Name}
                  </span>
                  {point.isDeuce && (
                    <Badge variant="secondary" className="text-xs">Deuce</Badge>
                  )}
                </div>
                <span className="font-mono text-sm">
                  {point.player1Score} - {point.player2Score}
                </span>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
