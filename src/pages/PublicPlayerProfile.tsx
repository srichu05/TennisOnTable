import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, LogIn, Trophy, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AnalyticsFilters, usePublicPlayerAnalytics } from '@/hooks/usePlayerAnalytics';
import { PlayerAnalyticsDashboard } from '@/components/player/PlayerAnalyticsDashboard';

export default function PublicPlayerProfile() {
  const { id } = useParams();
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const { data: analytics, isLoading, isError, error } = usePublicPlayerAnalytics(id, filters);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 pb-12">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button variant="ghost" size="icon" asChild className="shrink-0">
              <Link to="/watch" aria-label="Back to Spectator Hub">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <Link to="/watch" className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Trophy className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight">TennisOnTable</p>
                <p className="text-[11px] text-muted-foreground leading-tight">
                  Public Player Analytics
                </p>
              </div>
            </Link>
          </div>
          <Button variant="ghost" size="sm" asChild className="gap-1.5">
            <Link to="/login">
              <LogIn className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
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
        ) : isError || !analytics ? (
          <Card className="mx-auto max-w-md mt-12">
            <CardContent className="py-12 text-center space-y-4">
              <User className="mx-auto h-10 w-10 text-muted-foreground" />
              <h1 className="text-xl font-semibold">Player profile unavailable</h1>
              <p className="text-sm text-muted-foreground">
                {error instanceof Error ? error.message : 'Unable to load player analytics.'}
              </p>
              <Button variant="outline" asChild>
                <Link to="/watch">Back to Spectator Hub</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <PlayerAnalyticsDashboard
            data={analytics}
            filters={filters}
            onFiltersChange={setFilters}
            mode="public"
          />
        )}
      </main>
    </div>
  );
}
