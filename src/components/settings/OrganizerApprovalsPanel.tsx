import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  UserPlus,
  UserX,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import {
  useApproveOrganizer,
  useOrganizerApprovalsList,
  usePreapproveOrganizer,
  useRejectOrganizer,
  useRevokeOrganizer,
} from '@/hooks/useOrganizerApprovals';

export function OrganizerApprovalsPanel() {
  const { isMasterOrganizer } = useAuth();
  const { data, isLoading, isError, refetch } = useOrganizerApprovalsList(isMasterOrganizer);
  const approve = useApproveOrganizer();
  const reject = useRejectOrganizer();
  const revoke = useRevokeOrganizer();
  const preapprove = usePreapproveOrganizer();

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');

  if (!isMasterOrganizer) {
    return null;
  }

  const handlePreapprove = (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    preapprove.mutate(
      { email, displayName },
      {
        onSuccess: () => {
          setEmail('');
          setDisplayName('');
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="py-10 text-center space-y-3">
          <p className="font-medium">Unable to load organizer approvals</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const pending = data.records.filter((r) => r.status === 'PENDING');
  const approved = data.records.filter((r) => r.status === 'APPROVED');
  const history = data.records.filter((r) => r.status === 'REJECTED' || r.status === 'REVOKED');

  return (
    <div className="space-y-6">
      {/* Pre-Approve by Email */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="h-5 w-5 text-primary" />
            Pre-Approve Organizer by Email
          </CardTitle>
          <CardDescription>
            Trusted emails added here receive organizer access immediately when they sign in with Clerk.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePreapprove} className="grid gap-3 sm:grid-cols-[1fr_220px_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="preapprove-email">Email Address</Label>
              <Input
                id="preapprove-email"
                type="email"
                required
                placeholder="coordinator@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="preapprove-name">
                Name <span className="font-normal text-muted-foreground">(Optional)</span>
              </Label>
              <Input
                id="preapprove-name"
                placeholder="e.g., Priya Sharma"
                maxLength={120}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={!email.trim() || preapprove.isPending}>
              {preapprove.isPending ? 'Adding...' : 'Add Organizer'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Pending Requests */}
      <Card className={pending.length > 0 ? 'border-amber-500/40' : ''}>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clock className="h-5 w-5 text-amber-500" />
                Pending Requests
              </CardTitle>
              <CardDescription className="mt-1">
                Review users waiting for organizer privileges.
              </CardDescription>
            </div>
            <Badge variant={pending.length > 0 ? 'default' : 'secondary'}>
              {pending.length} pending
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No pending organizer requests right now.
            </p>
          ) : (
            <div className="divide-y">
              {pending.map((record) => (
                <div
                  key={record.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">
                        {record.displayName || record.email.split('@')[0]}
                      </p>
                      <Badge variant="outline" className="text-xs border-amber-500/50 text-amber-700 dark:text-amber-300">
                        Pending
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground break-all">{record.email}</p>
                    {record.note && (
                      <p className="text-xs rounded bg-muted/60 px-2.5 py-1 inline-block">
                        Note: {record.note}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Requested {new Date(record.requestedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      className="gap-1.5"
                      disabled={approve.isPending || reject.isPending}
                      onClick={() => approve.mutate(record.id)}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      disabled={approve.isPending || reject.isPending}
                      onClick={() => reject.mutate(record.id)}
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approved Organizers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Approved Organizers
          </CardTitle>
          <CardDescription>
            The Master Organizer is permanently locked and cannot be revoked.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          {/* Locked Master Organizer row */}
          <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <p className="font-semibold">Master Organizer</p>
                <Badge className="gap-1 text-xs">
                  <Lock className="h-3 w-3" />
                  Master Organizer
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{data.masterOrganizerEmail}</p>
            </div>
            <span className="text-xs font-medium text-muted-foreground">Permanent access</span>
          </div>

          {approved.map((record) => (
            <div
              key={record.id}
              className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">
                    {record.displayName || record.email.split('@')[0]}
                  </p>
                  <Badge variant="secondary" className="text-xs">
                    {record.clerkUserId ? 'Active' : 'Pre-approved'}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground break-all">{record.email}</p>
                {record.reviewedAt && (
                  <p className="text-xs text-muted-foreground">
                    Approved {new Date(record.reviewedAt).toLocaleString()}
                  </p>
                )}
              </div>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 text-destructive hover:text-destructive shrink-0"
                    disabled={revoke.isPending}
                  >
                    <UserX className="h-4 w-4" />
                    Revoke
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Revoke organizer access?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {record.email} will immediately lose organizer privileges and revert to a Participant account.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground"
                      onClick={() => revoke.mutate(record.id)}
                    >
                      Revoke Access
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          ))}

          {approved.length === 0 && (
            <p className="py-4 text-sm text-muted-foreground">
              No additional organizers have been approved yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Rejected & Revoked History */}
      {history.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Rejected &amp; Revoked</CardTitle>
            <CardDescription>Previous decisions — you can approve them at any time.</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {history.map((record) => (
              <div
                key={record.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-sm">
                      {record.displayName || record.email.split('@')[0]}
                    </p>
                    <Badge variant="outline" className="text-xs">
                      {record.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground break-all">{record.email}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={approve.isPending}
                  onClick={() => approve.mutate(record.id)}
                >
                  Approve
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
