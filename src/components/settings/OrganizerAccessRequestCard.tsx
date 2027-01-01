import { useState } from 'react';
import { Clock, ShieldAlert, ShieldCheck, ShieldPlus, X } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import {
  clearOrganizerRequestIntent,
  useMyOrganizerApproval,
  useRequestOrganizerAccess,
} from '@/hooks/useOrganizerApprovals';

interface OrganizerAccessRequestCardProps {
  highlightedFromLogin?: boolean;
  onDismissHighlight?: () => void;
}

export function OrganizerAccessRequestCard({
  highlightedFromLogin = false,
  onDismissHighlight,
}: OrganizerAccessRequestCardProps) {
  const { isOrganizer, isMasterOrganizer, organizerRequestStatus } = useAuth();
  const { data: approvalInfo } = useMyOrganizerApproval(!isOrganizer && !isMasterOrganizer);
  const requestAccess = useRequestOrganizerAccess();
  const [note, setNote] = useState('');

  if (isOrganizer || isMasterOrganizer) {
    return null;
  }

  const status = approvalInfo?.organizerRequestStatus ?? organizerRequestStatus;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    requestAccess.mutate(
      { note },
      {
        onSuccess: () => {
          setNote('');
          onDismissHighlight?.();
        },
      }
    );
  };

  const handleDismiss = () => {
    clearOrganizerRequestIntent();
    onDismissHighlight?.();
  };

  if (status === 'PENDING') {
    return (
      <Card className="border-amber-500/40 bg-amber-500/5">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <CardTitle className="text-base">Organizer Access Pending</CardTitle>
                <CardDescription className="mt-0.5">
                  Your organizer access request is pending approval from the Master Organizer.
                </CardDescription>
              </div>
            </div>
            <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-300 shrink-0">
              Pending
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-1">
          {approvalInfo?.requestedAt && (
            <p>
              Requested on {new Date(approvalInfo.requestedAt).toLocaleString()}
            </p>
          )}
          {approvalInfo?.note && (
            <p>
              Note: <span className="text-foreground">{approvalInfo.note}</span>
            </p>
          )}
          <p className="pt-1">
            Until approved, you can keep using all Participant features normally.
          </p>
        </CardContent>
      </Card>
    );
  }

  const isRetryState = status === 'REJECTED' || status === 'REVOKED';

  return (
    <Card className={highlightedFromLogin ? 'border-primary shadow-sm ring-1 ring-primary/20' : ''}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {isRetryState ? (
              <ShieldAlert className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            ) : highlightedFromLogin ? (
              <ShieldPlus className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
            )}
            <div>
              <CardTitle className="text-base">
                {highlightedFromLogin
                  ? 'Confirm Organizer Access Request'
                  : isRetryState
                    ? status === 'REJECTED'
                      ? 'Organizer Request Rejected'
                      : 'Organizer Access Revoked'
                    : 'Request Organizer Access'}
              </CardTitle>
              <CardDescription className="mt-0.5">
                {highlightedFromLogin
                  ? 'You checked "Request Organizer Access" before signing in. Send your request to the Master Organizer for review.'
                  : isRetryState
                    ? status === 'REJECTED'
                      ? 'Your previous request was not approved. You can submit a new request below.'
                      : 'Your organizer access was revoked by the Master Organizer. You can request access again below.'
                    : 'Need to create tournaments and score matches? Request approval from the Master Organizer.'}
              </CardDescription>
            </div>
          </div>
          {highlightedFromLogin && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={handleDismiss}
              aria-label="Dismiss organizer access request prompt"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="organizer-request-note" className="text-xs">
              Flat / Role Note <span className="font-normal text-muted-foreground">(Optional)</span>
            </Label>
            <Input
              id="organizer-request-note"
              placeholder="e.g., Block B coordinator, Flat B-402"
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={requestAccess.isPending}>
              {requestAccess.isPending
                ? 'Submitting...'
                : isRetryState
                  ? 'Request Access Again'
                  : 'Request Organizer Access'}
            </Button>
            {highlightedFromLogin && (
              <Button type="button" variant="ghost" onClick={handleDismiss}>
                Not now
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
