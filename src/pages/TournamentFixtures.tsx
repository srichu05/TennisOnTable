import { useMemo, useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  Printer,
  Download,
  RefreshCw,
  Calendar,
  Clock,
  MapPin,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { FixtureMatch } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useRealtimeTournament } from "@/hooks/useRealtimeTournament";
import { useGenerateFixtures } from "@/hooks/useTournaments";
import { useUpdateMatch } from "@/hooks/useMatches";
import { exportMatches } from "@/lib/csvExport";

interface ScheduleModalProps {
  match: FixtureMatch;
  onSchedule: (matchId: string, time: string, court: string) => Promise<void>;
}

function ScheduleModal({ match, onSchedule }: ScheduleModalProps) {
  const [time, setTime] = useState(match.scheduledTime || "");
  const [court, setCourt] = useState(match.court || "");
  const [open, setOpen] = useState(false);

  const handleSave = async () => {
    await onSchedule(match.id, time, court);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full mt-2 text-xs">
          <Calendar className="mr-1 h-3 w-3" />
          {match.scheduledTime ? "Reschedule" : "Schedule"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Schedule Match</DialogTitle>
          <DialogDescription>
            {match.player1} vs {match.player2}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="time">Time</Label>
            <Input
              id="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="court">Court</Label>
            <Select value={court} onValueChange={setCourt}>
              <SelectTrigger>
                <SelectValue placeholder="Select court" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Court 1">Court 1</SelectItem>
                <SelectItem value="Court 2">Court 2</SelectItem>
                <SelectItem value="Court 3">Court 3</SelectItem>
                <SelectItem value="Court 4">Court 4</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save Schedule</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface MatchCardProps {
  match: FixtureMatch;
  onSchedule: (matchId: string, time: string, court: string) => Promise<void>;
}

function MatchCard({ match, onSchedule }: MatchCardProps) {
  const isCompleted = match.status === "completed";
  const isTBD = match.player1 === "TBD" || match.player2 === "TBD";

  return (
    <div className={`p-3 rounded-lg border bg-card ${isCompleted ? "opacity-80" : ""}`}>
      <div className="flex flex-col gap-2">
        <div
          className={`flex items-center justify-between p-2 rounded ${
            match.winner === match.player1 ? "bg-accent/10" : ""
          }`}
        >
          <span
            className={`font-medium text-sm ${
              match.winner === match.player1 ? "text-accent" : ""
            }`}
          >
            {match.player1}
          </span>
          {match.winner === match.player1 && (
            <Badge variant="outline" className="text-accent border-accent text-xs">
              W
            </Badge>
          )}
        </div>

        <div className="text-center text-xs text-muted-foreground">vs</div>

        <div
          className={`flex items-center justify-between p-2 rounded ${
            match.winner === match.player2 ? "bg-accent/10" : ""
          }`}
        >
          <span
            className={`font-medium text-sm ${
              match.winner === match.player2 ? "text-accent" : ""
            }`}
          >
            {match.player2}
          </span>
          {match.winner === match.player2 && (
            <Badge variant="outline" className="text-accent border-accent text-xs">
              W
            </Badge>
          )}
        </div>
      </div>

      {match.score ? (
        <div className="mt-2 space-y-1">
          <div className="text-center font-mono font-bold text-sm text-primary">
            {match.score}
          </div>
          <Link to={`/matches/${match.id}/history`}>
            <Button size="sm" variant="outline" className="w-full">
              View Summary
            </Button>
          </Link>
        </div>
      ) : !isTBD ? (
        <div className="mt-2 space-y-1">
          {match.scheduledTime && (
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              {match.scheduledTime}
              {match.court && (
                <>
                  <MapPin className="h-3 w-3 ml-2" />
                  {match.court}
                </>
              )}
            </div>
          )}
          <Link to={`/matches/${match.id}`}>
            <Button size="sm" className="w-full">
              {match.status === "in_progress" ? "Resume Scoring" : "Start Match"}
            </Button>
          </Link>
          <ScheduleModal match={match} onSchedule={onSchedule} />
        </div>
      ) : (
        <div className="mt-2 text-center text-xs text-muted-foreground">
          Waiting for previous matches
        </div>
      )}
    </div>
  );
}

export default function TournamentFixtures() {
  const { id } = useParams();
  const { toast } = useToast();
  const { tournament, isLoading, refetch } = useRealtimeTournament({
    tournamentId: id || "",
  });
  const generateFixtures = useGenerateFixtures();
  const updateMatch = useUpdateMatch();

  const rounds = useMemo(() => {
    if (!tournament?.matches) return [];
    const grouped = new Map<string, FixtureMatch[]>();

    for (const m of tournament.matches) {
      const p1Name = m.player1?.name || (m as unknown as { team1?: { name: string } }).team1?.name || "TBD";
      const p2Name = m.player2?.name || (m as unknown as { team2?: { name: string } }).team2?.name || "TBD";
      const p1Sets = m.sets.filter((s) => s.winner_id === "player1").length;
      const p2Sets = m.sets.filter((s) => s.winner_id === "player2").length;

      const winner =
        m.status === "completed"
          ? m.winner_id === "player1"
            ? p1Name
            : m.winner_id === "player2"
              ? p2Name
              : null
          : null;

      const formattedTime = m.scheduled_time
        ? new Date(m.scheduled_time).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : undefined;

      const fixtureMatch: FixtureMatch = {
        id: m.id,
        player1: p1Name,
        player2: p2Name,
        winner,
        score: m.status === "completed" || m.sets.length > 0 ? `${p1Sets}-${p2Sets}` : null,
        scheduledTime: formattedTime,
        court: m.court || undefined,
        status: m.status,
      };

      const list = grouped.get(m.round) || [];
      list.push(fixtureMatch);
      grouped.set(m.round, list);
    }

    return Array.from(grouped.entries()).map(([name, matches]) => ({ name, matches }));
  }, [tournament?.matches]);

  const handleSchedule = async (matchId: string, time: string, court: string) => {
    let scheduledIso: string | undefined;
    if (time) {
      const today = new Date();
      const [hh, mm] = time.split(":").map(Number);
      if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
        today.setHours(hh, mm, 0, 0);
        scheduledIso = today.toISOString();
      }
    }

    await updateMatch.mutateAsync({
      id: matchId,
      updates: {
        ...(scheduledIso ? { scheduled_time: scheduledIso } : {}),
        ...(court ? { court } : {}),
      },
    });
    await refetch();
    toast({
      title: "Match Scheduled",
      description: `Match scheduled${time ? ` for ${time}` : ""}${court ? ` at ${court}` : ""}`,
    });
  };

  const handleRegenerate = async () => {
    if (!id) return;
    await generateFixtures.mutateAsync(id);
    await refetch();
  };

  const handleExport = () => {
    if (!tournament?.matches?.length) return;
    exportMatches(
      tournament.matches.map((m) => ({
        ...m,
        tournament: { name: tournament.name },
        player1: m.player1 ? { name: m.player1.name } : null,
        player2: m.player2 ? { name: m.player2.name } : null,
      }))
    );
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link to={`/tournaments/${id}`}>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Tournament Fixtures</h1>
              <p className="text-muted-foreground">
                {tournament?.name ? `${tournament.name} • ` : ""}
                Manage brackets and match schedule
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleRegenerate}
              disabled={generateFixtures.isPending}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${generateFixtures.isPending ? "animate-spin" : ""}`}
              />
              {rounds.length === 0 ? "Generate Bracket" : "Regenerate"}
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" />
              Print
            </Button>
            <Button variant="outline" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        ) : rounds.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center space-y-4">
              <p className="text-muted-foreground">
                No fixtures generated yet. Register at least 2 participants and click Generate
                Bracket.
              </p>
              <Button onClick={handleRegenerate} disabled={generateFixtures.isPending}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Generate Bracket
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Progress Summary */}
            <div className="flex gap-4 flex-wrap">
              {rounds.map((round, index) => {
                const completed = round.matches.filter((m) => m.status === "completed").length;
                const total = round.matches.length;
                return (
                  <Badge key={index} variant="outline" className="text-sm">
                    {round.name}: {completed}/{total}
                  </Badge>
                );
              })}
            </div>

            {/* Bracket Visualization */}
            <div className="overflow-x-auto pb-4">
              <div
                className="min-w-[900px] grid gap-8"
                style={{ gridTemplateColumns: `repeat(${Math.max(1, rounds.length)}, minmax(0, 1fr))` }}
              >
                {rounds.map((round, roundIndex) => (
                  <Card key={round.name}>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg">{round.name}</CardTitle>
                      <CardDescription>
                        {round.matches.filter((m) => m.status === "completed").length} of{" "}
                        {round.matches.length} completed
                      </CardDescription>
                    </CardHeader>
                    <CardContent
                      className="space-y-4"
                      style={{
                        paddingTop:
                          roundIndex === 1 ? "3rem" : roundIndex >= 2 ? "8rem" : "0",
                      }}
                    >
                      {round.matches.map((match) => (
                        <MatchCard
                          key={match.id}
                          match={match}
                          onSchedule={handleSchedule}
                        />
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="text-center text-sm text-muted-foreground">
          Click on scheduled matches to start scoring, or schedule pending matches
        </div>
      </div>
    </MainLayout>
  );
}
