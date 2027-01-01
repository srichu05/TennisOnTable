import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LiveStreamPlayer } from '@/components/spectator';
import { usePublicTournamentStream } from '@/hooks/usePublicSpectator';
import { PublicMatch, getMatchSideNames } from '@/lib/publicApi';
import { loadSpectatorProfile } from '@/lib/spectator';
import { cn } from '@/lib/utils';

function TvScoreboardPanel({
  match,
  expanded,
}: {
  match: PublicMatch;
  expanded: boolean;
}) {
  const { side1, side2 } = getMatchSideNames(match);
  const isPaused = match.status === 'paused';
  const isCompleted = match.status === 'completed';

  return (
    <div
      className={cn(
        'flex h-full flex-col justify-between rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 sm:p-7 shadow-2xl',
        expanded && 'p-8 sm:p-12'
      )}
    >
      {/* Top metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isCompleted ? (
            <Badge className="bg-emerald-600 text-white text-sm px-3 py-1">FINAL</Badge>
          ) : isPaused ? (
            <Badge className="bg-amber-500 text-slate-950 text-sm px-3 py-1">PAUSED</Badge>
          ) : (
            <Badge className="bg-red-600 text-white text-sm px-3 py-1 gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
              LIVE
            </Badge>
          )}
          {match.is_deuce && (
            <Badge className="bg-orange-500 text-white text-sm px-3 py-1">DEUCE</Badge>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm font-medium text-slate-300">
          <span>
            {match.round} • Set {match.current_set_number}
          </span>
          {match.court && (
            <span className="flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-slate-200">
              <MapPin className="h-3.5 w-3.5" />
              {match.court}
            </span>
          )}
        </div>
      </div>

      {/* Main oversized score */}
      <div
        className={cn(
          'my-auto py-6',
          expanded ? 'grid grid-cols-[1fr_auto_1fr] items-center gap-8' : 'space-y-5'
        )}
      >
        {expanded ? (
          <>
            <div className="flex flex-col items-center text-center min-w-0">
              <div className="flex items-center gap-3 max-w-full">
                {match.server === 'player1' && (
                  <span className="h-4 w-4 shrink-0 rounded-full bg-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.8)]" />
                )}
                <h2 className="truncate text-3xl font-bold tracking-tight sm:text-5xl text-white">
                  {side1}
                </h2>
              </div>
              <p className="mt-4 font-score text-8xl xl:text-[10rem] font-extrabold leading-none tracking-tighter text-white">
                {match.score.player1_points}
              </p>
              <div className="mt-4 rounded-lg bg-slate-800 px-5 py-2 font-score text-2xl font-bold text-slate-200">
                Sets: {match.score.player1_sets}
              </div>
            </div>

            <div className="text-2xl font-bold uppercase tracking-widest text-slate-500">
              VS
            </div>

            <div className="flex flex-col items-center text-center min-w-0">
              <div className="flex items-center gap-3 max-w-full">
                {match.server === 'player2' && (
                  <span className="h-4 w-4 shrink-0 rounded-full bg-orange-400 shadow-[0_0_16px_rgba(251,146,60,0.8)]" />
                )}
                <h2 className="truncate text-3xl font-bold tracking-tight sm:text-5xl text-white">
                  {side2}
                </h2>
              </div>
              <p className="mt-4 font-score text-8xl xl:text-[10rem] font-extrabold leading-none tracking-tighter text-white">
                {match.score.player2_points}
              </p>
              <div className="mt-4 rounded-lg bg-slate-800 px-5 py-2 font-score text-2xl font-bold text-slate-200">
                Sets: {match.score.player2_sets}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Player 1 Row */}
            <div
              className={cn(
                'flex items-center justify-between gap-4 rounded-xl bg-slate-950/70 px-5 py-4 border',
                match.server === 'player1' ? 'border-orange-500/60' : 'border-slate-800'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 rounded-full',
                    match.server === 'player1'
                      ? 'bg-orange-400 shadow-[0_0_12px_rgba(251,146,60,0.8)]'
                      : 'bg-slate-700'
                  )}
                />
                <div className="min-w-0">
                  <p className="truncate text-2xl xl:text-3xl font-bold text-white">{side1}</p>
                  <p className="font-score text-xs font-medium uppercase tracking-wider text-slate-400">
                    Sets Won: {match.score.player1_sets}
                  </p>
                </div>
              </div>
              <p className="font-score text-6xl xl:text-7xl font-extrabold leading-none text-white tabular-nums">
                {match.score.player1_points}
              </p>
            </div>

            {/* Player 2 Row */}
            <div
              className={cn(
                'flex items-center justify-between gap-4 rounded-xl bg-slate-950/70 px-5 py-4 border',
                match.server === 'player2' ? 'border-orange-500/60' : 'border-slate-800'
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 rounded-full',
                    match.server === 'player2'
                      ? 'bg-orange-400 shadow-[0_0_12px_rgba(251,146,60,0.8)]'
                      : 'bg-slate-700'
                  )}
                />
                <div className="min-w-0">
                  <p className="truncate text-2xl xl:text-3xl font-bold text-white">{side2}</p>
                  <p className="font-score text-xs font-medium uppercase tracking-wider text-slate-400">
                    Sets Won: {match.score.player2_sets}
                  </p>
                </div>
              </div>
              <p className="font-score text-6xl xl:text-7xl font-extrabold leading-none text-white tabular-nums">
                {match.score.player2_points}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Set history chips */}
      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-800 pt-4">
        {match.sets.length > 0 ? (
          match.sets.map((set) => {
            const isActive = !set.winner_id;
            return (
              <span
                key={set.id}
                className={cn(
                  'rounded-lg px-3 py-1.5 font-score text-sm font-semibold',
                  isActive
                    ? 'bg-blue-600/30 text-blue-200 ring-1 ring-blue-500/50'
                    : 'bg-slate-800 text-slate-300'
                )}
              >
                S{set.set_number}: {set.player1_score}–{set.player2_score}
              </span>
            );
          })
        ) : (
          <span className="text-sm text-slate-400">
            Best of {match.number_of_sets} • First to {match.points_per_set}
          </span>
        )}
      </div>
    </div>
  );
}

export default function TvMode() {
  const { tournamentId } = useParams();
  const [profile] = useState(() => loadSpectatorProfile());
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const {
    tournament,
    liveMatches,
    upcomingMatches,
    completedMatches,
    spectators,
    connectionStatus,
    isLoading,
    error,
  } = usePublicTournamentStream(tournamentId, profile);

  // Live clock
  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 15_000);
    return () => clearInterval(timer);
  }, []);

  // Auto-hide controls after 3.5s idle
  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const reveal = () => {
      setControlsVisible(true);
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setControlsVisible(false), 3_500);
    };
    reveal();

    window.addEventListener('mousemove', reveal);
    window.addEventListener('touchstart', reveal);
    window.addEventListener('keydown', reveal);
    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      window.removeEventListener('mousemove', reveal);
      window.removeEventListener('touchstart', reveal);
      window.removeEventListener('keydown', reveal);
    };
  }, []);

  // Track fullscreen state
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // fullscreen unsupported or denied
    }
  }, []);

  // Auto-rotate featured match when multiple live matches exist
  useEffect(() => {
    if (liveMatches.length <= 1) {
      setSelectedMatchId(liveMatches[0]?.id ?? null);
      return;
    }
    if (!selectedMatchId || !liveMatches.some((m) => m.id === selectedMatchId)) {
      setSelectedMatchId(liveMatches[0].id);
    }
    const rotateTimer = setInterval(() => {
      setSelectedMatchId((current) => {
        const idx = liveMatches.findIndex((m) => m.id === current);
        const nextIdx = (idx + 1) % liveMatches.length;
        return liveMatches[nextIdx]?.id ?? null;
      });
    }, 15_000);
    return () => clearInterval(rotateTimer);
  }, [liveMatches, selectedMatchId]);

  const activeMatch =
    liveMatches.find((m) => m.id === selectedMatchId) ??
    liveMatches[0] ??
    completedMatches[0] ??
    null;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-10 w-10 animate-spin text-blue-400" />
          <p className="text-lg font-medium">Loading Clubhouse TV Display...</p>
        </div>
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center gap-4">
        <Trophy className="h-12 w-12 text-slate-500" />
        <h1 className="text-2xl font-bold">Display unavailable</h1>
        <p className="text-slate-400 max-w-md">
          {error || 'This tournament is not available for public TV display.'}
        </p>
        <Button variant="secondary" asChild>
          <Link to="/watch">Back to Spectator Hub</Link>
        </Button>
      </div>
    );
  }

  const hasVideo = Boolean(tournament.stream_url);

  return (
    <div className="relative min-h-screen w-full bg-slate-950 text-slate-50 flex flex-col overflow-hidden select-none">
      {/* Auto-hiding top control overlay */}
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-4 bg-gradient-to-b from-slate-950/95 via-slate-950/80 to-transparent px-6 py-4 transition-opacity duration-300',
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Trophy className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight">{tournament.name}</h1>
            <p className="text-xs text-slate-400 capitalize">
              Clubhouse TV Display • {tournament.type} • Best of {tournament.number_of_sets}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {connectionStatus === 'live' ? (
            <Badge className="bg-emerald-600/90 text-white gap-1.5">
              <Wifi className="h-3.5 w-3.5" />
              LIVE
            </Badge>
          ) : (
            <Badge className="bg-amber-500 text-slate-950 gap-1.5">
              <WifiOff className="h-3.5 w-3.5" />
              Reconnecting...
            </Badge>
          )}
          <Badge variant="outline" className="border-slate-700 bg-slate-900/80 text-slate-200 gap-1.5">
            <Users className="h-3.5 w-3.5" />
            {spectators.count}
          </Badge>
          <Badge variant="outline" className="border-slate-700 bg-slate-900/80 text-slate-200 font-score gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            {clock}
          </Badge>
          <Button variant="secondary" size="sm" asChild className="gap-1.5">
            <Link to={`/watch/${tournament.id}`}>
              <ArrowLeft className="h-4 w-4" />
              Exit TV
            </Link>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void toggleFullscreen()}
            className="gap-1.5"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4" />
                Exit Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4" />
                Fullscreen
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Main broadcast stage */}
      <main className="flex-1 flex flex-col justify-center px-5 pt-20 pb-5 sm:px-8 gap-4 min-h-0">
        {liveMatches.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {liveMatches.map((m) => {
              const { side1, side2 } = getMatchSideNames(m);
              const active = m.id === activeMatch?.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMatchId(m.id)}
                  className={cn(
                    'rounded-full px-3.5 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  )}
                >
                  {side1} vs {side2} ({m.score.player1_points}-{m.score.player2_points})
                </button>
              );
            })}
          </div>
        )}

        <div
          className={cn(
            'flex-1 grid gap-6 items-stretch min-h-0',
            hasVideo ? 'lg:grid-cols-12' : 'grid-cols-1'
          )}
        >
          {hasVideo && (
            <div className="lg:col-span-7 xl:col-span-8 flex items-center">
              <LiveStreamPlayer
                streamUrl={tournament.stream_url}
                streamTitle={tournament.stream_title}
                tvMode
              />
            </div>
          )}

          <div className={cn(hasVideo ? 'lg:col-span-5 xl:col-span-4' : 'max-w-6xl mx-auto w-full')}>
            {activeMatch ? (
              <TvScoreboardPanel match={activeMatch} expanded={!hasVideo} />
            ) : (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/80 p-10 text-center">
                <Trophy className="h-14 w-14 text-blue-400 mb-4" />
                <h2 className="text-3xl font-bold text-white">{tournament.name}</h2>
                <p className="mt-2 text-lg text-slate-400">
                  Waiting for the next match to begin — scores will appear here live.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom "Up Next" queue ticker */}
      <footer className="border-t border-slate-800 bg-slate-900/95 px-5 py-3 sm:px-8">
        <div className="flex items-center gap-4 overflow-x-auto">
          <Badge className="shrink-0 bg-blue-600 text-white uppercase tracking-wider text-xs px-3 py-1">
            Up Next
          </Badge>
          {upcomingMatches.length === 0 ? (
            <p className="text-sm text-slate-400 whitespace-nowrap">
              No additional upcoming matches scheduled yet.
            </p>
          ) : (
            <div className="flex items-center gap-6">
              {upcomingMatches.slice(0, 6).map((match) => {
                const { side1, side2 } = getMatchSideNames(match);
                return (
                  <div
                    key={match.id}
                    className="flex shrink-0 items-center gap-2.5 text-sm text-slate-200 whitespace-nowrap"
                  >
                    <span className="text-xs font-medium text-slate-400">{match.round}</span>
                    <span className="font-semibold">{side1}</span>
                    <span className="text-slate-500">vs</span>
                    <span className="font-semibold">{side2}</span>
                    {match.court && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                        {match.court}
                      </span>
                    )}
                    {match.scheduled_time && (
                      <span className="font-score text-xs text-blue-300">
                        {new Date(match.scheduled_time).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
