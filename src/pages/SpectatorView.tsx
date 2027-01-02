import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Eye,
  EyeOff,
  MapPin,
  Share2,
  Trophy,
  Tv,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  LiveStreamPlayer,
  ShareQrDialog,
  SpectatorProfileDialog,
} from '@/components/spectator';
import { usePublicTournamentStream } from '@/hooks/usePublicSpectator';
import { PublicMatch, getMatchSideNames } from '@/lib/publicApi';
import {
  SpectatorProfile,
  formatSpectatorBadge,
  loadSpectatorProfile,
} from '@/lib/spectator';

function LiveScoreboardCard({ match }: { match: PublicMatch }) {
  const { side1, side2 } = getMatchSideNames(match);
  const isPaused = match.status === 'paused';

  return (
    <Card className="overflow-hidden border-primary/20 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-4 py-2.5">
        <div className="flex items-center gap-2">
          {isPaused ? (
            <Badge variant="outline" className="border-amber-500 text-amber-600 dark:text-amber-400">
              PAUSED
            </Badge>
          ) : (
            <Badge className="bg-destructive text-destructive-foreground gap-1.5">
              <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
              LIVE
            </Badge>
          )}
          {match.is_deuce && (
            <Badge className="bg-secondary text-secondary-foreground">DEUCE</Badge>
          )}
          <span className="text-xs font-medium text-muted-foreground">
            {match.round} • Set {match.current_set_number}
          </span>
        </div>
        {match.court && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" />
            {match.court}
          </span>
        )}
      </div>

      <CardContent className="p-4 sm:p-6">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
          {/* Side 1 */}
          <div className="flex flex-col items-center text-center min-w-0">
            <div className="flex items-center gap-1.5 max-w-full">
              {match.server === 'player1' && (
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-secondary"
                  title="Serving"
                  aria-label="Serving"
                />
              )}
              {match.player1?.id ? (
                <Link
                  to={`/watch/players/${match.player1.id}`}
                  className="truncate text-base font-semibold sm:text-xl hover:text-primary hover:underline"
                >
                  {side1}
                </Link>
              ) : (
                <p className="truncate text-base font-semibold sm:text-xl">{side1}</p>
              )}
            </div>
            <p className="mt-2 font-score text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
              {match.score.player1_points}
            </p>
            <Badge variant="secondary" className="mt-2 font-score">
              Sets: {match.score.player1_sets}
            </Badge>
          </div>

          <div className="flex flex-col items-center gap-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <span>VS</span>
          </div>

          {/* Side 2 */}
          <div className="flex flex-col items-center text-center min-w-0">
            <div className="flex items-center gap-1.5 max-w-full">
              {match.server === 'player2' && (
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-secondary"
                  title="Serving"
                  aria-label="Serving"
                />
              )}
              {match.player2?.id ? (
                <Link
                  to={`/watch/players/${match.player2.id}`}
                  className="truncate text-base font-semibold sm:text-xl hover:text-primary hover:underline"
                >
                  {side2}
                </Link>
              ) : (
                <p className="truncate text-base font-semibold sm:text-xl">{side2}</p>
              )}
            </div>
            <p className="mt-2 font-score text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
              {match.score.player2_points}
            </p>
            <Badge variant="secondary" className="mt-2 font-score">
              Sets: {match.score.player2_sets}
            </Badge>
          </div>
        </div>

        {/* Set-by-set pills */}
        {match.sets.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t pt-4">
            {match.sets.map((set) => {
              const isActive = !set.winner_id;
              return (
                <span
                  key={set.id}
                  className={`rounded-md px-2.5 py-1 text-xs font-score font-medium ${
                    isActive
                      ? 'bg-primary/10 text-primary ring-1 ring-primary/30'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  S{set.set_number}: {set.player1_score}-{set.player2_score}
                </span>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function SpectatorView() {
  const { tournamentId } = useParams();
  const [profile, setProfile] = useState<SpectatorProfile>(() => loadSpectatorProfile());
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [showVideo, setShowVideo] = useState(true);

  const {
    tournament,
    liveMatches,
    upcomingMatches,
    completedMatches,
    standings,
    spectators,
    connectionStatus,
    isLoading,
    error,
    refetch,
  } = usePublicTournamentStream(tournamentId, profile);

  const badgeLabel = formatSpectatorBadge(profile);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="aspect-video w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="py-10 text-center space-y-4">
            <Trophy className="mx-auto h-10 w-10 text-muted-foreground" />
            <h1 className="text-xl font-semibold">Tournament unavailable</h1>
            <p className="text-sm text-muted-foreground">
              {error || 'This tournament is not available for public viewing.'}
            </p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" asChild>
                <Link to="/watch">Back to Hub</Link>
              </Button>
              <Button onClick={() => void refetch()}>Retry</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 pb-12">
      {/* Sticky Spectator Header */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button variant="ghost" size="icon" asChild className="shrink-0">
              <Link to="/watch" aria-label="Back to spectator hub">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-bold sm:text-lg">
                  {tournament.name}
                </h1>
                {connectionStatus === 'live' ? (
                  <Badge className="shrink-0 bg-accent text-accent-foreground gap-1 text-[10px]">
                    <Wifi className="h-3 w-3" />
                    LIVE
                  </Badge>
                ) : connectionStatus === 'reconnecting' ? (
                  <Badge variant="outline" className="shrink-0 border-amber-500 text-amber-600 dark:text-amber-400 gap-1 text-[10px]">
                    <WifiOff className="h-3 w-3" />
                    Reconnecting...
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    Connecting
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground capitalize">
                {tournament.type} • Best of {tournament.number_of_sets} • First to{' '}
                {tournament.points_per_set}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Badge variant="outline" className="gap-1 px-2 py-1 text-xs">
              <Users className="h-3.5 w-3.5 text-primary" />
              <span>{spectators.count} watching</span>
            </Badge>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setProfileDialogOpen(true)}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span className="max-w-[130px] truncate hidden md:inline">
                {badgeLabel || 'Add Flat / Name'}
              </span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setShareOpen(true)}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share / QR</span>
            </Button>
            <Button size="sm" asChild className="gap-1.5">
              <Link to={`/tv/${tournament.id}`}>
                <Tv className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">TV Mode</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6">
        {/* Optional resident viewer tags */}
        {spectators.viewers.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="mr-1 font-medium">Watching:</span>
            {spectators.viewers.slice(0, 12).map((viewer) => (
              <Badge key={viewer.label} variant="secondary" className="text-[11px] font-normal">
                {viewer.label}
              </Badge>
            ))}
          </div>
        )}

        {/* Collapsible Live Video Stream */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              TT Room Live Video
            </h2>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setShowVideo((prev) => !prev)}
            >
              {showVideo ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Hide Video (Score Only)
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Show Video
                </>
              )}
            </Button>
          </div>

          {showVideo && (
            <LiveStreamPlayer
              streamUrl={tournament.stream_url}
              streamTitle={tournament.stream_title}
            />
          )}
        </section>

        {/* Live Scoreboard Section */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Live Scoreboard</h2>
          {liveMatches.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-1.5">
                <p className="font-medium">No match is in progress right now</p>
                <p className="text-sm text-muted-foreground">
                  This page updates automatically as soon as the next match starts.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {liveMatches.map((match) => (
                <LiveScoreboardCard key={match.id} match={match} />
              ))}
            </div>
          )}
        </section>

        {/* Fixtures & Standings Tabs */}
        <Tabs defaultValue="upcoming" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:inline-flex">
            <TabsTrigger value="upcoming">
              Upcoming ({upcomingMatches.length})
            </TabsTrigger>
            <TabsTrigger value="results">
              Results ({completedMatches.length})
            </TabsTrigger>
            <TabsTrigger value="standings">Standings</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Upcoming Matches</CardTitle>
                <CardDescription>Read-only fixture schedule</CardDescription>
              </CardHeader>
              <CardContent>
                {upcomingMatches.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No upcoming matches scheduled yet.
                  </p>
                ) : (
                  <div className="divide-y">
                    {upcomingMatches.map((match) => {
                      const { side1, side2 } = getMatchSideNames(match);
                      return (
                        <div
                          key={match.id}
                          className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-muted-foreground">
                              {match.round}
                            </p>
                            <p className="text-sm font-semibold">
                              {match.player1?.id ? (
                                <Link
                                  to={`/watch/players/${match.player1.id}`}
                                  className="hover:text-primary hover:underline"
                                >
                                  {side1}
                                </Link>
                              ) : (
                                side1
                              )}{' '}
                              <span className="font-normal text-muted-foreground">vs</span>{' '}
                              {match.player2?.id ? (
                                <Link
                                  to={`/watch/players/${match.player2.id}`}
                                  className="hover:text-primary hover:underline"
                                >
                                  {side2}
                                </Link>
                              ) : (
                                side2
                              )}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            {match.scheduled_time && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />
                                {new Date(match.scheduled_time).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                            {match.court && (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {match.court}
                              </span>
                            )}
                            {!match.scheduled_time && !match.court && (
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                Pending time
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="results">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Completed Results</CardTitle>
                <CardDescription>Final match and set scores</CardDescription>
              </CardHeader>
              <CardContent>
                {completedMatches.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No completed matches yet.
                  </p>
                ) : (
                  <div className="divide-y">
                    {completedMatches.map((match) => {
                      const { side1, side2 } = getMatchSideNames(match);
                      const p1Won = match.winner_id === 'player1';
                      const p2Won = match.winner_id === 'player2';
                      return (
                        <div
                          key={match.id}
                          className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs font-medium text-muted-foreground">
                              {match.round}
                            </p>
                            <p className="text-sm">
                              {match.player1?.id ? (
                                <Link
                                  to={`/watch/players/${match.player1.id}`}
                                  className={`${p1Won ? 'font-bold text-accent' : 'font-medium'} hover:underline`}
                                >
                                  {side1}
                                </Link>
                              ) : (
                                <span className={p1Won ? 'font-bold text-accent' : 'font-medium'}>
                                  {side1}
                                </span>
                              )}{' '}
                              <span className="text-muted-foreground">vs</span>{' '}
                              {match.player2?.id ? (
                                <Link
                                  to={`/watch/players/${match.player2.id}`}
                                  className={`${p2Won ? 'font-bold text-accent' : 'font-medium'} hover:underline`}
                                >
                                  {side2}
                                </Link>
                              ) : (
                                <span className={p2Won ? 'font-bold text-accent' : 'font-medium'}>
                                  {side2}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="font-score text-sm">
                              {match.score.player1_sets} - {match.score.player2_sets}
                            </Badge>
                            <div className="flex flex-wrap gap-1">
                              {match.sets.map((set) => (
                                <span
                                  key={set.id}
                                  className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-score text-muted-foreground"
                                >
                                  {set.player1_score}-{set.player2_score}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="standings">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Standings</CardTitle>
                <CardDescription>Updated live after every completed match</CardDescription>
              </CardHeader>
              <CardContent>
                {standings.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Standings will appear once participants are registered.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs text-muted-foreground">
                          <th className="py-2 pr-3 font-medium">#</th>
                          <th className="py-2 pr-3 font-medium">Player / Team</th>
                          <th className="py-2 px-2 text-center font-medium">W</th>
                          <th className="py-2 px-2 text-center font-medium">L</th>
                          <th className="py-2 px-2 text-center font-medium hidden sm:table-cell">
                            Sets
                          </th>
                          <th className="py-2 px-2 text-center font-medium hidden sm:table-cell">
                            Streak
                          </th>
                          <th className="py-2 pl-2 text-right font-medium">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {standings.map((row) => (
                          <tr key={row.id}>
                            <td className="py-2.5 pr-3 font-score font-semibold text-muted-foreground">
                              {row.rank}
                            </td>
                            <td className="py-2.5 pr-3 font-medium">
                              <Link
                                to={`/watch/players/${row.id}`}
                                className="hover:text-primary hover:underline"
                              >
                                {row.name}
                              </Link>
                            </td>
                            <td className="py-2.5 px-2 text-center font-score">{row.wins}</td>
                            <td className="py-2.5 px-2 text-center font-score text-muted-foreground">
                              {row.losses}
                            </td>
                            <td className="py-2.5 px-2 text-center font-score text-muted-foreground hidden sm:table-cell">
                              {row.sets_won}-{row.sets_lost}
                            </td>
                            <td className="py-2.5 px-2 text-center hidden sm:table-cell">
                              <Badge variant="secondary" className="text-[11px] font-score">
                                {row.streak}
                              </Badge>
                            </td>
                            <td className="py-2.5 pl-2 text-right font-score font-bold text-accent">
                              {row.points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <SpectatorProfileDialog
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
        profile={profile}
        onChange={setProfile}
      />
      <ShareQrDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        tournamentId={tournament.id}
        tournamentName={tournament.name}
      />
    </div>
  );
}
