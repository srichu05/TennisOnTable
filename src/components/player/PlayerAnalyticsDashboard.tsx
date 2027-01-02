import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  CalendarRange,
  Flame,
  Home,
  Medal,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { AnalyticsFilters, PlayerAnalyticsResponse } from '@/hooks/usePlayerAnalytics';

interface PlayerAnalyticsDashboardProps {
  data: PlayerAnalyticsResponse;
  filters: AnalyticsFilters;
  onFiltersChange: (next: AnalyticsFilters) => void;
  mode: 'authenticated' | 'public';
  headerActions?: React.ReactNode;
}

const placementConfig = {
  CHAMPION: {
    label: 'Champion',
    className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  },
  RUNNER_UP: {
    label: 'Runner-Up',
    className: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/40',
  },
  SECOND_RUNNER_UP: {
    label: 'Second Runner-Up',
    className: 'bg-amber-700/15 text-amber-800 dark:text-amber-200 border-amber-700/40',
  },
  SEMI_FINALIST: {
    label: 'Semi-Finalist',
    className: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40',
  },
} as const;

function formatEditionPill(tournamentNumber?: number | null, fallbackName?: string): string {
  if (tournamentNumber !== undefined && tournamentNumber !== null) {
    return `T${tournamentNumber}`;
  }
  if (!fallbackName) return 'T?';
  return fallbackName.length > 10 ? `${fallbackName.slice(0, 8)}…` : fallbackName;
}

export function PlayerAnalyticsDashboard({
  data,
  filters,
  onFiltersChange,
  mode,
  headerActions,
}: PlayerAnalyticsDashboardProps) {
  const [stageFilter, setStageFilter] = useState<'all' | 'group' | 'knockout'>('all');
  const [resultFilter, setResultFilter] = useState<'all' | 'W' | 'L'>('all');
  const [timelineTournamentFilter, setTimelineTournamentFilter] = useState<string>('all');
  const [timelineEventFilter, setTimelineEventFilter] = useState<string>('all');

  const {
    profile,
    tournamentsPlayed,
    tournamentSummaries,
    overview,
    eloProgression,
    categoryBreakdown,
    stageSplit,
    clutchMetrics,
    headToHead,
    partnerSynergy,
    matchHistory,
  } = data;

  const isAllTime = !filters.tournamentId || filters.tournamentId === 'all';
  const showTournamentSwitcher = tournamentsPlayed.length > 0;
  const showProgressionSection = isAllTime && tournamentSummaries.length >= 2;

  const playerHref = (id: string) =>
    mode === 'public' ? `/watch/players/${id}` : `/participants/${id}`;

  const handleTournamentSelect = (tournamentId?: string) => {
    setTimelineTournamentFilter('all');
    setTimelineEventFilter('all');
    onFiltersChange({
      tournamentId,
      event: undefined,
    });
  };

  const filteredHistory = useMemo(
    () =>
      matchHistory.filter((match) => {
        if (
          isAllTime &&
          timelineTournamentFilter !== 'all' &&
          match.tournamentId !== timelineTournamentFilter
        ) {
          return false;
        }
        if (timelineEventFilter !== 'all' && match.event !== timelineEventFilter) {
          return false;
        }
        if (stageFilter !== 'all' && match.stageGroup !== stageFilter) return false;
        if (resultFilter !== 'all' && match.result !== resultFilter) return false;
        return true;
      }),
    [matchHistory, isAllTime, timelineTournamentFilter, timelineEventFilter, stageFilter, resultFilter]
  );

  const initials = profile.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const eloChartData = useMemo(
    () =>
      eloProgression.map((pt, index) => ({
        idx: index + 1,
        label: `M${index + 1}`,
        rating: pt.ratingAfter,
        before: pt.ratingBefore,
        delta: pt.delta,
        opponent: pt.opponentLabel,
        event: pt.event,
        stage: pt.stage,
        result: pt.result,
        date: pt.date,
        tournamentId: pt.tournamentId,
        tournamentNumber: pt.tournamentNumber,
        tournamentShortName: pt.tournamentShortName,
      })),
    [eloProgression]
  );

  const tournamentDividers = useMemo(() => {
    if (!isAllTime || eloChartData.length === 0) return [];
    const distinctIds = new Set(eloChartData.map((d) => d.tournamentId));
    if (distinctIds.size < 2) return [];
    const dividers: Array<{ label: string; text: string }> = [];
    let prevTournamentId: string | null = null;
    for (const point of eloChartData) {
      if (point.tournamentId !== prevTournamentId) {
        dividers.push({
          label: point.label,
          text: formatEditionPill(point.tournamentNumber, point.tournamentShortName),
        });
        prevTournamentId = point.tournamentId;
      }
    }
    return dividers;
  }, [eloChartData, isAllTime]);

  const categoryChartData = useMemo(
    () =>
      categoryBreakdown.map((cat) => ({
        event: cat.event.length > 14 ? `${cat.event.slice(0, 12)}…` : cat.event,
        fullEvent: cat.event,
        winRate: cat.winRate,
        played: cat.played,
        wins: cat.wins,
        losses: cat.losses,
      })),
    [categoryBreakdown]
  );

  const eloMin = useMemo(() => {
    if (!eloChartData.length) return 1150;
    const min = Math.min(...eloChartData.map((d) => Math.min(d.rating, d.before)));
    return Math.floor((min - 25) / 10) * 10;
  }, [eloChartData]);

  const eloMax = useMemo(() => {
    if (!eloChartData.length) return 1250;
    const max = Math.max(...eloChartData.map((d) => Math.max(d.rating, d.before)));
    return Math.ceil((max + 25) / 10) * 10;
  }, [eloChartData]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Header */}
      <Card className="overflow-hidden border-primary/20 shadow-sm">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <Avatar className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 ring-2 ring-primary/20">
                <AvatarFallback className="bg-primary text-primary-foreground text-xl sm:text-2xl font-bold">
                  {initials || 'P'}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight truncate">
                    {profile.name}
                  </h1>
                  {profile.isCurrentUser && (
                    <Badge variant="secondary" className="text-xs">
                      You
                    </Badge>
                  )}
                  {profile.skillTier && (
                    <Badge className="bg-primary/90 text-primary-foreground text-xs">
                      {profile.skillTier}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {profile.flat && (
                    <Badge variant="outline" className="gap-1 bg-background/80">
                      <Home className="h-3 w-3" />
                      Flat {profile.flat}
                    </Badge>
                  )}
                  {profile.ageCategories.map((cat) => (
                    <Badge key={cat} variant="secondary" className="font-medium">
                      {cat}
                    </Badge>
                  ))}
                  <Badge variant="outline" className="gap-1 font-score bg-background/80 border-primary/30">
                    <TrendingUp className="h-3 w-3 text-primary" />
                    Elo {profile.eloRating}
                  </Badge>
                  <Badge variant="outline" className="gap-1 font-score bg-background/80">
                    Peak {profile.peakElo}
                  </Badge>
                  {profile.rallyBestShots !== null && (
                    <Badge className="gap-1 bg-secondary text-secondary-foreground font-score">
                      <Zap className="h-3 w-3" />
                      Rally Best: {profile.rallyBestShots} shots / 60s
                    </Badge>
                  )}
                </div>

                {/* Last 5 Form Pills */}
                {overview.recentForm.length > 0 && (
                  <TooltipProvider>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-xs font-medium text-muted-foreground mr-1">
                        Last {overview.recentForm.length}:
                      </span>
                      {overview.recentForm.map((form) => (
                        <Tooltip key={form.matchId}>
                          <TooltipTrigger asChild>
                            <span
                              className={cn(
                                'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold cursor-default',
                                form.result === 'W'
                                  ? 'bg-accent text-accent-foreground'
                                  : 'bg-destructive/90 text-destructive-foreground'
                              )}
                            >
                              {form.result}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="font-medium">
                              {form.result === 'W' ? 'Beat' : 'Lost to'} {form.opponentLabel}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {form.tournamentNumber ? `T${form.tournamentNumber} • ` : ''}
                              {form.event} • {form.isWalkover ? 'W/O' : form.scoreline}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      ))}
                    </div>
                  </TooltipProvider>
                )}

                {/* Trophy Cabinet */}
                {profile.titles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {profile.titles.map((title, idx) => {
                      const cfg = placementConfig[title.placement] ?? placementConfig.CHAMPION;
                      const editionTag =
                        title.tournamentShortName ??
                        (title.tournamentNumber ? `T${title.tournamentNumber}` : null);
                      return (
                        <Badge
                          key={`${title.tournamentName}-${title.event}-${title.placement}-${idx}`}
                          variant="outline"
                          className={cn('gap-1 text-xs font-medium', cfg.className)}
                        >
                          {title.placement === 'CHAMPION' ? (
                            <Trophy className="h-3 w-3" />
                          ) : (
                            <Medal className="h-3 w-3" />
                          )}
                          <span>
                            {title.event} {cfg.label}
                            {title.partnerName ? ` (w/ ${title.partnerName})` : ''}
                          </span>
                          {editionTag && (
                            <span className="ml-0.5 rounded bg-background/60 px-1 py-0.25 text-[10px] font-semibold">
                              {editionTag}
                            </span>
                          )}
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
              {headerActions}
              <Select
                value={filters.event ?? 'all'}
                onValueChange={(value) =>
                  onFiltersChange({ ...filters, event: value === 'all' ? undefined : value })
                }
              >
                <SelectTrigger className="w-[185px] bg-background">
                  <SelectValue placeholder="All Events" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Events</SelectItem>
                  {data.availableEvents.map((ev) => (
                    <SelectItem key={ev} value={ev}>
                      {ev}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Dynamic Tournament Switcher */}
          {showTournamentSwitcher && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-primary/10 pt-4">
              <Button
                type="button"
                size="sm"
                variant={isAllTime ? 'default' : 'outline'}
                onClick={() => handleTournamentSelect(undefined)}
                className="h-8 text-xs"
              >
                All-Time Career
              </Button>
              {tournamentsPlayed.map((t) => {
                const isSelected = filters.tournamentId === t.tournamentId;
                return (
                  <Button
                    key={t.tournamentId}
                    type="button"
                    size="sm"
                    variant={isSelected ? 'default' : 'outline'}
                    onClick={() => handleTournamentSelect(t.tournamentId)}
                    className="h-8 text-xs"
                  >
                    {t.shortName}
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      {/* Top KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">Overall Record</p>
            <p className="mt-1 font-score text-2xl font-bold">
              <span className="text-accent">{overview.wins}W</span>
              <span className="text-muted-foreground mx-1">–</span>
              <span className="text-destructive">{overview.losses}L</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {overview.winRate}% win rate ({overview.matchesPlayed} played)
            </p>
            {(overview.walkoverWins > 0 || overview.walkoverLosses > 0) && (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Incl.{' '}
                {[
                  overview.walkoverWins > 0 ? `${overview.walkoverWins} W/O win` : null,
                  overview.walkoverLosses > 0 ? `${overview.walkoverLosses} W/O loss` : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">Set Win Rate</p>
            <p className="mt-1 font-score text-2xl font-bold text-primary">
              {overview.setWinRate}%
            </p>
            <p className="mt-1 text-xs text-muted-foreground font-score">
              {overview.setsWon} won / {overview.setsLost} lost
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">Dominance Index</p>
            <p className="mt-1 font-score text-2xl font-bold">
              {overview.pointWinRate}%
            </p>
            <p className="mt-1 text-xs text-muted-foreground font-score">
              {overview.pointDiff >= 0 ? `+${overview.pointDiff}` : overview.pointDiff} pts (
              {overview.avgPointMarginPerSet >= 0 ? '+' : ''}
              {overview.avgPointMarginPerSet}/set)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">Clutch Index</p>
            <p className="mt-1 font-score text-2xl font-bold text-secondary">
              {clutchMetrics.deuceSetsPlayed > 0 ? `${clutchMetrics.deuceWinRate}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Deuce ({clutchMetrics.deuceSetsWon}/{clutchMetrics.deuceSetsPlayed}) · Comeback{' '}
              {clutchMetrics.comebackRate}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-secondary" />
              Longest Win Streak
            </p>
            <p className="mt-1 font-score text-2xl font-bold">
              {overview.longestWinStreak}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Current:{' '}
              <span
                className={cn(
                  'font-score font-semibold',
                  overview.currentStreak.count > 0 && overview.currentStreak.type === 'W'
                    ? 'text-accent'
                    : overview.currentStreak.count > 0
                      ? 'text-destructive'
                      : ''
                )}
              >
                {overview.currentStreak.count > 0
                  ? `${overview.currentStreak.type}${overview.currentStreak.count}`
                  : '—'}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tournament-over-Tournament Progression (All-Time Career when >= 2 tournaments) */}
      {showProgressionSection && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarRange className="h-4 w-4 text-primary" />
              Tournament-over-Tournament Progression
            </CardTitle>
            <CardDescription>
              Compare performance edition by edition — select any tournament to drill down
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tournament</TableHead>
                    <TableHead className="text-center">W–L</TableHead>
                    <TableHead className="text-center">Win %</TableHead>
                    <TableHead className="text-center">Pt Diff</TableHead>
                    <TableHead className="text-center hidden sm:table-cell">Elo Range</TableHead>
                    <TableHead className="text-center">Net Elo Δ</TableHead>
                    <TableHead>Titles</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tournamentSummaries.map((summary) => (
                    <TableRow
                      key={summary.tournamentId}
                      onClick={() => handleTournamentSelect(summary.tournamentId)}
                      className="cursor-pointer hover:bg-muted/60"
                    >
                      <TableCell className="font-semibold text-sm whitespace-nowrap">
                        {summary.shortName}
                        {(summary.walkoverWins > 0 || summary.walkoverLosses > 0) && (
                          <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                            ({summary.walkoverWins + summary.walkoverLosses} W/O)
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center font-score font-bold whitespace-nowrap">
                        <span className="text-accent">{summary.wins}W</span>–
                        <span className="text-destructive">{summary.losses}L</span>
                      </TableCell>
                      <TableCell className="text-center font-score">{summary.winRate}%</TableCell>
                      <TableCell
                        className={cn(
                          'text-center font-score font-semibold',
                          summary.pointDiff >= 0 ? 'text-accent' : 'text-destructive'
                        )}
                      >
                        {summary.pointDiff >= 0 ? `+${summary.pointDiff}` : summary.pointDiff}
                      </TableCell>
                      <TableCell className="text-center font-score text-xs text-muted-foreground hidden sm:table-cell whitespace-nowrap">
                        {summary.eloStart !== null && summary.eloEnd !== null
                          ? `${summary.eloStart} → ${summary.eloEnd}`
                          : '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            'font-score text-[11px]',
                            summary.eloNetDelta > 0
                              ? 'border-accent/40 text-accent'
                              : summary.eloNetDelta < 0
                                ? 'border-destructive/40 text-destructive'
                                : ''
                          )}
                        >
                          {summary.eloNetDelta >= 0
                            ? `+${summary.eloNetDelta}`
                            : summary.eloNetDelta}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {summary.titles.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {summary.titles.map((title, idx) => {
                              const cfg =
                                placementConfig[title.placement] ?? placementConfig.CHAMPION;
                              return (
                                <Badge
                                  key={`${title.event}-${title.placement}-${idx}`}
                                  variant="outline"
                                  className={cn('text-[10px] py-0 gap-1', cfg.className)}
                                >
                                  <Trophy className="h-2.5 w-2.5" />
                                  {title.event} {cfg.label}
                                </Badge>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Elo Progression Area Chart */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" />
              Elo Rating Progression
            </CardTitle>
            <CardDescription>
              Chronological rating trajectory (Singles K=32, Doubles K=24)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {eloChartData.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No Elo history matches the selected filter.
              </p>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={eloChartData} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="eloFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                    <YAxis domain={[eloMin, eloMax]} tick={{ fontSize: 11 }} className="text-muted-foreground" />
                    <RechartsTooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="rounded-lg border bg-popover p-3 text-xs shadow-md space-y-1">
                            <p className="font-semibold text-foreground">
                              {item.result === 'W' ? 'WIN' : 'LOSS'} vs {item.opponent}
                            </p>
                            <p className="text-muted-foreground">
                              {item.tournamentShortName ? `${item.tournamentShortName} • ` : ''}
                              {item.event} • {item.stage} • {item.date}
                            </p>
                            <p className="font-score font-bold text-foreground">
                              {item.before} → {item.rating}{' '}
                              <span className={item.delta >= 0 ? 'text-accent' : 'text-destructive'}>
                                ({item.delta >= 0 ? `+${item.delta}` : item.delta})
                              </span>
                            </p>
                          </div>
                        );
                      }}
                    />
                    {tournamentDividers.map((divider) => (
                      <ReferenceLine
                        key={`${divider.text}-${divider.label}`}
                        x={divider.label}
                        stroke="hsl(var(--muted-foreground))"
                        strokeDasharray="4 4"
                        strokeOpacity={0.65}
                        label={{
                          value: divider.text,
                          position: 'insideTopRight',
                          fontSize: 10,
                          fill: 'hsl(var(--muted-foreground))',
                        }}
                      />
                    ))}
                    <Area
                      type="monotone"
                      dataKey="rating"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2.5}
                      fill="url(#eloFill)"
                      activeDot={{ r: 5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Event Category Performance */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4 text-primary" />
              Event Category Performance
            </CardTitle>
            <CardDescription>Win % across events played</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryChartData.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No event breakdown available.
              </p>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryChartData} margin={{ top: 10, right: 10, left: -12, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="event" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <RechartsTooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="rounded-lg border bg-popover p-2.5 text-xs shadow-md space-y-0.5">
                            <p className="font-semibold">{item.fullEvent}</p>
                            <p className="font-score">
                              {item.wins}W – {item.losses}L ({item.winRate}%)
                            </p>
                            <p className="text-muted-foreground">{item.played} matches played</p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="winRate" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pressure Split & Clutch Metrics */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="h-4 w-4 text-primary" />
              Group vs. Knockout Pressure Split
            </CardTitle>
            <CardDescription>How performance shifts in elimination rounds</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {([
              { key: 'group', label: 'Group / League Stage', stats: stageSplit.group, barClass: 'bg-primary' },
              { key: 'knockout', label: 'Knockout / Pressure Rounds', stats: stageSplit.knockout, barClass: 'bg-secondary' },
            ] as const).map((entry) => (
              <div key={entry.key} className="space-y-2 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{entry.label}</span>
                  <Badge variant="outline" className="font-score">
                    {entry.stats.wins}W – {entry.stats.losses}L ({entry.stats.winRate}%)
                  </Badge>
                </div>
                <Progress value={entry.stats.winRate} className="h-2" />
                <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground font-score">
                  <span>{entry.stats.played} matches</span>
                  <span>
                    Sets: {entry.stats.setsWon}-{entry.stats.setsLost} ({entry.stats.setWinRate}%)
                  </span>
                  <span>
                    Point Diff:{' '}
                    <span className={entry.stats.pointDiff >= 0 ? 'text-accent' : 'text-destructive'}>
                      {entry.stats.pointDiff >= 0 ? `+${entry.stats.pointDiff}` : entry.stats.pointDiff}
                    </span>
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Flame className="h-4 w-4 text-secondary" />
              Clutch &amp; Momentum Metrics
            </CardTitle>
            <CardDescription>Performance in tight sets and comebacks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Deuce Sets (≥ 10–10)</span>
                <span className="font-score">
                  {clutchMetrics.deuceSetsWon}/{clutchMetrics.deuceSetsPlayed} ({clutchMetrics.deuceWinRate}%)
                </span>
              </div>
              <Progress value={clutchMetrics.deuceWinRate} className="h-2" />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Deciding Sets (Final Set Tied)</span>
                <span className="font-score">
                  {clutchMetrics.decidingSetsWon}/{clutchMetrics.decidingSetsPlayed} ({clutchMetrics.decidingSetWinRate}%)
                </span>
              </div>
              <Progress value={clutchMetrics.decidingSetWinRate} className="h-2" />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium">
                <span>Comeback Wins (After Losing Set 1)</span>
                <span className="font-score">
                  {clutchMetrics.comebackWins}/{clutchMetrics.trailedAfterSet1Count} ({clutchMetrics.comebackRate}%)
                </span>
              </div>
              <Progress value={clutchMetrics.comebackRate} className="h-2" />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-lg bg-muted/50 p-3 text-center">
                <p className="font-score text-xl font-bold text-accent">
                  {clutchMetrics.straightSetWins}
                </p>
                <p className="text-xs text-muted-foreground">Straight-Set Wins</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3 text-center">
                <p className="font-score text-xl font-bold">
                  {clutchMetrics.closeMatchesRecord.record}
                </p>
                <p className="text-xs text-muted-foreground">Close Matches (1-set margin)</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rivalries (H2H) & Partner Synergy Tabs */}
      <Tabs defaultValue="h2h" className="space-y-4">
        <TabsList>
          <TabsTrigger value="h2h" className="gap-1.5">
            <Swords className="h-4 w-4" />
            Head-to-Head ({headToHead.opponents.length})
          </TabsTrigger>
          <TabsTrigger value="partners" className="gap-1.5">
            <Users className="h-4 w-4" />
            Partner Synergy ({partnerSynergy.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="h2h" className="space-y-4">
          {(headToHead.toughestOpponent || headToHead.bestMatchup) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {headToHead.toughestOpponent && (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardContent className="pt-4 pb-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-destructive">
                        Toughest Rival
                      </p>
                      <Link
                        to={playerHref(headToHead.toughestOpponent.opponentId)}
                        className="text-lg font-bold hover:underline"
                      >
                        {headToHead.toughestOpponent.opponentName}
                      </Link>
                    </div>
                    <Badge variant="outline" className="font-score border-destructive/40">
                      {headToHead.toughestOpponent.wins}W–{headToHead.toughestOpponent.losses}L
                    </Badge>
                  </CardContent>
                </Card>
              )}
              {headToHead.bestMatchup && (
                <Card className="border-accent/30 bg-accent/5">
                  <CardContent className="pt-4 pb-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-accent">
                        Best Matchup
                      </p>
                      <Link
                        to={playerHref(headToHead.bestMatchup.opponentId)}
                        className="text-lg font-bold hover:underline"
                      >
                        {headToHead.bestMatchup.opponentName}
                      </Link>
                    </div>
                    <Badge variant="outline" className="font-score border-accent/40">
                      {headToHead.bestMatchup.wins}W–{headToHead.bestMatchup.losses}L
                    </Badge>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <Card>
            <CardContent className="pt-4">
              {headToHead.opponents.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No opponents recorded for the selected filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Opponent</TableHead>
                        <TableHead className="text-center">Played</TableHead>
                        <TableHead className="text-center">W–L</TableHead>
                        <TableHead className="text-center">Win %</TableHead>
                        <TableHead className="text-center hidden sm:table-cell">Sets</TableHead>
                        <TableHead className="text-right">Pt Diff</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {headToHead.opponents.map((row) => (
                        <TableRow key={row.opponentId}>
                          <TableCell>
                            <Link
                              to={playerHref(row.opponentId)}
                              className="font-medium text-primary hover:underline"
                            >
                              {row.opponentName}
                            </Link>
                          </TableCell>
                          <TableCell className="text-center font-score">{row.played}</TableCell>
                          <TableCell className="text-center font-score">
                            <span className="text-accent">{row.wins}</span>–
                            <span className="text-destructive">{row.losses}</span>
                          </TableCell>
                          <TableCell className="text-center font-score font-semibold">
                            {row.winRate}%
                          </TableCell>
                          <TableCell className="text-center font-score text-muted-foreground hidden sm:table-cell">
                            {row.setsWon}-{row.setsLost}
                          </TableCell>
                          <TableCell
                            className={cn(
                              'text-right font-score font-semibold',
                              row.pointDiff >= 0 ? 'text-accent' : 'text-destructive'
                            )}
                          >
                            {row.pointDiff >= 0 ? `+${row.pointDiff}` : row.pointDiff}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="partners">
          <Card>
            <CardContent className="pt-4">
              {partnerSynergy.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No doubles or mixed doubles partnerships recorded.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Partner</TableHead>
                        <TableHead className="hidden sm:table-cell">Events</TableHead>
                        <TableHead className="text-center">W–L</TableHead>
                        <TableHead className="text-center">Win %</TableHead>
                        <TableHead className="text-center hidden md:table-cell">Sets</TableHead>
                        <TableHead className="text-right">Pt Diff</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {partnerSynergy.map((row) => (
                        <TableRow key={row.partnerId}>
                          <TableCell>
                            <Link
                              to={playerHref(row.partnerId)}
                              className="font-medium text-primary hover:underline"
                            >
                              {row.partnerName}
                            </Link>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <div className="flex flex-wrap gap-1">
                              {row.events.map((ev) => (
                                <Badge key={ev} variant="secondary" className="text-[11px]">
                                  {ev}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-center font-score">
                            <span className="text-accent">{row.wins}</span>–
                            <span className="text-destructive">{row.losses}</span>
                          </TableCell>
                          <TableCell className="text-center font-score font-semibold">
                            {row.winRate}%
                          </TableCell>
                          <TableCell className="text-center font-score text-muted-foreground hidden md:table-cell">
                            {row.setsWon}-{row.setsLost}
                          </TableCell>
                          <TableCell
                            className={cn(
                              'text-right font-score font-semibold',
                              row.pointDiff >= 0 ? 'text-accent' : 'text-destructive'
                            )}
                          >
                            {row.pointDiff >= 0 ? `+${row.pointDiff}` : row.pointDiff}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Individual Match History Timeline */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg">Match History Timeline</CardTitle>
              <CardDescription>
                Set scores oriented from {profile.name}&apos;s perspective ({filteredHistory.length} matches)
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAllTime && tournamentsPlayed.length >= 2 && (
                <Select
                  value={timelineTournamentFilter}
                  onValueChange={setTimelineTournamentFilter}
                >
                  <SelectTrigger className="w-[155px]">
                    <SelectValue placeholder="All Editions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Tournaments</SelectItem>
                    {tournamentsPlayed.map((t) => (
                      <SelectItem key={t.tournamentId} value={t.tournamentId}>
                        {formatEditionPill(t.tournamentNumber, t.shortName)} —{' '}
                        {t.shortName.replace(/^Tournament \d+\s*/i, '') || t.shortName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {data.availableEvents.length > 1 && (
                <Select value={timelineEventFilter} onValueChange={setTimelineEventFilter}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="All Events" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Events</SelectItem>
                    {data.availableEvents.map((ev) => (
                      <SelectItem key={ev} value={ev}>
                        {ev}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Select
                value={stageFilter}
                onValueChange={(v) => setStageFilter(v as 'all' | 'group' | 'knockout')}
              >
                <SelectTrigger className="w-[130px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Stages</SelectItem>
                  <SelectItem value="group">Group Stage</SelectItem>
                  <SelectItem value="knockout">Knockout</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={resultFilter}
                onValueChange={(v) => setResultFilter(v as 'all' | 'W' | 'L')}
              >
                <SelectTrigger className="w-[115px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Results</SelectItem>
                  <SelectItem value="W">Wins</SelectItem>
                  <SelectItem value="L">Losses</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredHistory.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No matches found for the selected filters.
            </p>
          ) : (
            <div className="divide-y">
              {filteredHistory.map((match) => (
                <div
                  key={match.matchId}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        className={cn(
                          'w-7 justify-center font-bold',
                          match.result === 'W'
                            ? 'bg-accent text-accent-foreground'
                            : 'bg-destructive text-destructive-foreground'
                        )}
                      >
                        {match.result}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[11px] font-semibold border-primary/30 text-primary"
                        title={match.tournamentShortName}
                      >
                        {formatEditionPill(match.tournamentNumber, match.tournamentShortName)}
                      </Badge>
                      <Badge variant="outline" className="text-[11px]">
                        {match.event}
                      </Badge>
                      <Badge variant="secondary" className="text-[11px]">
                        {match.stage}
                      </Badge>
                      {match.isWalkover && (
                        <Badge
                          variant="outline"
                          className="text-[11px] border-amber-500/40 text-amber-700 dark:text-amber-300"
                        >
                          W/O
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground font-score">
                        {match.date}
                      </span>
                    </div>

                    <p className="text-sm font-medium">
                      {match.partnerName && match.partnerId && (
                        <span className="text-muted-foreground font-normal">
                          w/{' '}
                          <Link
                            to={playerHref(match.partnerId)}
                            className="text-foreground font-medium hover:underline"
                          >
                            {match.partnerName}
                          </Link>{' '}
                        </span>
                      )}
                      <span className="text-muted-foreground font-normal">vs </span>
                      {match.opponentNames.map((name, idx) => (
                        <span key={match.opponentIds[idx] ?? name}>
                          {idx > 0 && ' / '}
                          {match.opponentIds[idx] ? (
                            <Link
                              to={playerHref(match.opponentIds[idx])}
                              className="text-primary hover:underline"
                            >
                              {name}
                            </Link>
                          ) : (
                            name
                          )}
                        </span>
                      ))}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="font-score text-sm font-bold">
                      {match.isWalkover
                        ? 'W/O'
                        : match.sets.length > 0
                          ? `${match.setsWon}–${match.setsLost}`
                          : 'WO'}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {match.sets.map(([myPts, oppPts], idx) => (
                        <span
                          key={idx}
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[11px] font-score',
                            myPts > oppPts
                              ? 'bg-accent/15 text-accent'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {myPts}–{oppPts}
                        </span>
                      ))}
                    </div>
                    {match.isWalkover ? (
                      <Badge variant="outline" className="font-score text-[11px] text-muted-foreground">
                        No Elo
                      </Badge>
                    ) : match.eloDelta !== null ? (
                      <Badge
                        variant="outline"
                        className={cn(
                          'font-score text-[11px]',
                          match.eloDelta >= 0
                            ? 'border-accent/40 text-accent'
                            : 'border-destructive/40 text-destructive'
                        )}
                      >
                        {match.eloDelta >= 0 ? `+${match.eloDelta}` : match.eloDelta}
                      </Badge>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
