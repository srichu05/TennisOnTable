import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, UserRound } from 'lucide-react';
import { MainLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AnalyticsFilters, useMyAnalytics } from '@/hooks/usePlayerAnalytics';
import { PlayerAnalyticsDashboard } from '@/components/player/PlayerAnalyticsDashboard';

export default function MyAnalytics() {
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const { data, isLoading, isError, error } = useMyAnalytics(filters);

  return (
    <MainLayout>
      <div className="space-y-6">
        {isLoading ? (
          <div className="space-y-6">
            <Skeleton className="h-36 w-full rounded-xl" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        ) : isError || !data ? (
          <Card className="mx-auto max-w-lg mt-12">
            <CardContent className="py-12 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <UserRound className="h-6 w-6 text-muted-foreground" />
              </div>
              <h1 className="text-xl font-semibold">No linked player profile yet</h1>
              <p className="text-sm text-muted-foreground">
                {error instanceof Error
                  ? error.message
                  : 'Ask your tournament organizer to add your verified Clerk email to your player profile so your Elo, stats, and match history appear here.'}
              </p>
              <div className="flex justify-center gap-2">
                <Button variant="outline" asChild>
                  <Link to="/leaderboards">View Standings</Link>
                </Button>
                <Button asChild>
                  <Link to="/watch">Watch Live</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="flex items-center gap-2 text-sm text-primary font-medium">
              <BarChart3 className="h-4 w-4" />
              <span>My Profile &amp; Analytics</span>
            </div>
            <PlayerAnalyticsDashboard
              data={data}
              filters={filters}
              onFiltersChange={setFilters}
              mode="authenticated"
            />
          </>
        )}
      </div>
    </MainLayout>
  );
}
