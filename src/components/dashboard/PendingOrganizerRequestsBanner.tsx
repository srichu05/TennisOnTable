import { Link } from 'react-router-dom';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useOrganizerApprovalsList } from '@/hooks/useOrganizerApprovals';

export function PendingOrganizerRequestsBanner() {
  const { isMasterOrganizer } = useAuth();
  const { data } = useOrganizerApprovalsList(isMasterOrganizer);

  if (!isMasterOrganizer || !data || data.pendingCount === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <div className="flex items-center gap-2">
            <p className="font-semibold text-sm">Organizer access requests pending</p>
            <Badge className="bg-amber-600 text-white hover:bg-amber-600">
              {data.pendingCount}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {data.pendingCount === 1
              ? '1 user is waiting for your approval to manage tournaments.'
              : `${data.pendingCount} users are waiting for your approval to manage tournaments.`}
          </p>
        </div>
      </div>
      <Button asChild size="sm" variant="outline" className="shrink-0 bg-background">
        <Link to="/settings?tab=approvals">
          Review Requests <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
        </Link>
      </Button>
    </div>
  );
}
