import { Badge } from "@/components/ui/badge";
import { MatchStatus } from "@/types";

interface MatchStatusBadgeProps {
  status: MatchStatus;
  isDeuce?: boolean;
}

export function MatchStatusBadge({ status, isDeuce }: MatchStatusBadgeProps) {
  return (
    <div className="flex items-center gap-2">
      {status === 'in_progress' && (
        <Badge className="bg-destructive text-destructive-foreground animate-pulse-live">
          <span className="w-2 h-2 rounded-full bg-current mr-2" />
          LIVE
        </Badge>
      )}
      {status === 'paused' && (
        <Badge variant="outline" className="border-secondary text-secondary-foreground">
          PAUSED
        </Badge>
      )}
      {status === 'completed' && (
        <Badge className="bg-accent text-accent-foreground">
          COMPLETED
        </Badge>
      )}
      {status === 'scheduled' && (
        <Badge variant="outline">
          NOT STARTED
        </Badge>
      )}
      {isDeuce && status === 'in_progress' && (
        <Badge className="bg-secondary text-secondary-foreground">
          DEUCE
        </Badge>
      )}
    </div>
  );
}
