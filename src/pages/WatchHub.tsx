import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Eye,
  LogIn,
  Radio,
  Trophy,
  Tv,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { SpectatorProfileDialog } from '@/components/spectator';
import { usePublicTournaments } from '@/hooks/usePublicSpectator';
import {
  SpectatorProfile,
  formatSpectatorBadge,
  loadSpectatorProfile,
} from '@/lib/spectator';

export default function WatchHub() {
  const [profile, setProfile] = useState<SpectatorProfile>(() => loadSpectatorProfile());
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const { data: tournaments = [], isLoading, isError, refetch } = usePublicTournaments();

  const badgeLabel = formatSpectatorBadge(profile);
  const featured = tournaments.find((t) => t.live_match_count > 0) ?? tournaments[0] ?? null;
  const remaining = featured ? tournaments.filter((t) => t.id !== featured.id) : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      {/* Sticky public top bar */}
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/watch" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-bold leading-tight tracking-tight">
                TennisOnTable
              </p>
              <p className="text-[11px] font-medium text-muted-foreground leading-tight">
                Spectator Hub • No login required
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setProfileDialogOpen(true)}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span className="max-w-[140px] truncate hidden sm:inline">
                {badgeLabel || 'Add Flat / Name'}
              </span>
              <span className="sm:hidden">{badgeLabel ? 'Edit' : 'Flat'}</span>
            </Button>
            <Button variant="ghost" size="sm" asChild className="gap-1.5">
              <Link to="/login">
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Watch Live Tournaments
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Follow real-time match scores, live TT room video, fixtures, and standings.
            </p>
          </div>
          {badgeLabel && (
            <p className="text-xs text-muted-foreground">
              Watching as <span className="font-medium text-foreground">{badgeLabel}</span>
            </p>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-44 w-full rounded-xl" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-40 rounded-xl" />
              ))}
            </div>
          </div>
        ) : isError ? (
          <Card>
            <CardContent className="py-12 text-center space-y-3">
              <p className="font-medium">Unable to load live tournaments</p>
              <p className="text-sm text-muted-foreground">
                Please check your connection and try again.
              </p>
              <Button variant="outline" onClick={() => void refetch()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : !featured ? (
          <Card>
            <CardContent className="py-14 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Radio className="h-6 w-6 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold">No public tournaments live right now</h2>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                When an organizer opens a tournament for spectators, it will appear here automatically.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Featured Live / Active Tournament */}
            <Card className="overflow-hidden border-primary/30 shadow-md">
              <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-5 sm:p-6">
                <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {featured.live_match_count > 0 ? (
                        <Badge className="bg-destructive text-destructive-foreground gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
                          {featured.live_match_count} LIVE{' '}
                          {featured.live_match_count === 1 ? 'MATCH' : 'MATCHES'}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="capitalize">
                          {featured.status}
                        </Badge>
                      )}
                      {featured.stream_url && (
                        <Badge variant="outline" className="gap-1 bg-background/80">
                          <Video className="h-3 w-3 text-primary" />
                          Live Video
                        </Badge>
                      )}
                      <Badge variant="outline" className="gap-1 bg-background/80">
                        <Users className="h-3 w-3" />
                        {featured.watching_count} watching
                      </Badge>
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                      {featured.name}
                    </h2>
                    <p className="text-sm text-muted-foreground capitalize">
                      {featured.type} • Best of {featured.number_of_sets} ({featured.points_per_set} pts/set) •{' '}
                      {featured.current_participants} players
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 shrink-0">
                    <Button size="lg" asChild className="gap-2">
                      <Link to={`/watch/${featured.id}`}>
                        <Eye className="h-4 w-4" />
                        Watch Live
                      </Link>
                    </Button>
                    <Button size="lg" variant="outline" asChild className="gap-2 bg-background">
                      <Link to={`/tv/${featured.id}`}>
                        <Tv className="h-4 w-4" />
                        TV Mode
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            </Card>

            {/* Other Public Tournaments */}
            {remaining.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold">More Tournaments</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {remaining.map((tournament) => (
                    <Card key={tournament.id} className="flex flex-col">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          {tournament.live_match_count > 0 ? (
                            <Badge className="bg-destructive text-destructive-foreground gap-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                              {tournament.live_match_count} Live
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="capitalize">
                              {tournament.status}
                            </Badge>
                          )}
                          {tournament.stream_url && (
                            <Badge variant="secondary" className="gap-1 text-xs">
                              <Video className="h-3 w-3" />
                              Video
                            </Badge>
                          )}
                        </div>
                        <CardTitle className="text-lg leading-snug">
                          {tournament.name}
                        </CardTitle>
                        <CardDescription className="capitalize">
                          {tournament.type} • Best of {tournament.number_of_sets} •{' '}
                          {tournament.watching_count} watching
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="mt-auto flex gap-2 pt-0">
                        <Button asChild className="flex-1 gap-1.5" size="sm">
                          <Link to={`/watch/${tournament.id}`}>
                            <Eye className="h-3.5 w-3.5" />
                            Watch
                          </Link>
                        </Button>
                        <Button asChild variant="outline" size="sm" className="gap-1.5">
                          <Link to={`/tv/${tournament.id}`}>
                            <Tv className="h-3.5 w-3.5" />
                            TV
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <SpectatorProfileDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        profile={profile}
        onChange={setProfile}
      />
    </div>
  );
}
