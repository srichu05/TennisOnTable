import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  ArrowLeft, 
  Printer, 
  Download, 
  RefreshCw, 
  Calendar,
  Clock,
  MapPin
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useState } from "react";
import { FixtureMatch, TournamentBracket } from "@/types";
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

// Mock fixtures data
const initialBracket: TournamentBracket = {
  rounds: [
    {
      name: "Quarter-Finals",
      matches: [
        { id: "1", player1: "John Smith", player2: "Maria Garcia", winner: "John Smith", score: "3-1", status: "completed" },
        { id: "2", player1: "Alex Chen", player2: "Sara Johnson", winner: "Alex Chen", score: "3-2", status: "completed" },
        { id: "3", player1: "Mike Brown", player2: "Lisa Wang", winner: "Lisa Wang", score: "1-3", status: "completed" },
        { id: "4", player1: "Tom Wilson", player2: "Emma Davis", winner: null, score: null, scheduledTime: "2:00 PM", court: "Court 1", status: "scheduled" },
      ],
    },
    {
      name: "Semi-Finals",
      matches: [
        { id: "5", player1: "John Smith", player2: "Alex Chen", winner: null, score: null, scheduledTime: "4:00 PM", court: "Court 1", status: "scheduled" },
        { id: "6", player1: "Lisa Wang", player2: "TBD", winner: null, score: null, status: "scheduled" },
      ],
    },
    {
      name: "Finals",
      matches: [
        { id: "7", player1: "TBD", player2: "TBD", winner: null, score: null, status: "scheduled" },
      ],
    },
  ],
};

interface ScheduleModalProps {
  match: FixtureMatch;
  onSchedule: (matchId: string, time: string, court: string) => void;
}

function ScheduleModal({ match, onSchedule }: ScheduleModalProps) {
  const [time, setTime] = useState(match.scheduledTime || "");
  const [court, setCourt] = useState(match.court || "");
  const [open, setOpen] = useState(false);

  const handleSave = () => {
    onSchedule(match.id, time, court);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full mt-2 text-xs">
          <Calendar className="mr-1 h-3 w-3" />
          {match.scheduledTime ? 'Reschedule' : 'Schedule'}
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
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSave}>Save Schedule</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface MatchCardProps {
  match: FixtureMatch;
  onSchedule: (matchId: string, time: string, court: string) => void;
}

function MatchCard({ match, onSchedule }: MatchCardProps) {
  const isCompleted = match.status === 'completed';
  const isScheduled = match.status === 'scheduled';
  const isTBD = match.player1 === 'TBD' || match.player2 === 'TBD';

  return (
    <div className={`p-3 rounded-lg border bg-card ${isCompleted ? 'opacity-80' : ''}`}>
      <div className="flex flex-col gap-2">
        {/* Player 1 */}
        <div className={`flex items-center justify-between p-2 rounded ${match.winner === match.player1 ? "bg-accent/10" : ""}`}>
          <span className={`font-medium text-sm ${match.winner === match.player1 ? "text-accent" : ""}`}>
            {match.player1}
          </span>
          {match.winner === match.player1 && (
            <Badge variant="outline" className="text-accent border-accent text-xs">W</Badge>
          )}
        </div>
        
        <div className="text-center text-xs text-muted-foreground">vs</div>
        
        {/* Player 2 */}
        <div className={`flex items-center justify-between p-2 rounded ${match.winner === match.player2 ? "bg-accent/10" : ""}`}>
          <span className={`font-medium text-sm ${match.winner === match.player2 ? "text-accent" : ""}`}>
            {match.player2}
          </span>
          {match.winner === match.player2 && (
            <Badge variant="outline" className="text-accent border-accent text-xs">W</Badge>
          )}
        </div>
      </div>

      {/* Score or Actions */}
      {match.score ? (
        <div className="mt-2 text-center font-mono font-bold text-sm text-primary">{match.score}</div>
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
            <Button size="sm" className="w-full">Start Match</Button>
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
  const [bracket, setBracket] = useState(initialBracket);

  const handleSchedule = (matchId: string, time: string, court: string) => {
    setBracket(prev => ({
      ...prev,
      rounds: prev.rounds.map(round => ({
        ...round,
        matches: round.matches.map(match => 
          match.id === matchId 
            ? { ...match, scheduledTime: time, court } 
            : match
        ),
      })),
    }));
    toast({
      title: "Match Scheduled",
      description: `Match scheduled for ${time} at ${court}`,
    });
  };

  const handleRegenerate = () => {
    toast({
      title: "Fixtures Regenerated",
      description: "Tournament brackets have been regenerated.",
    });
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
                Manage brackets and match schedule
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleRegenerate}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Regenerate
            </Button>
            <Button variant="outline">
              <Printer className="mr-2 h-4 w-4" />
              Print
            </Button>
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </div>

        {/* Progress Summary */}
        <div className="flex gap-4 flex-wrap">
          {bracket.rounds.map((round, index) => {
            const completed = round.matches.filter(m => m.status === 'completed').length;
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
          <div className="min-w-[900px] grid grid-cols-3 gap-8">
            {bracket.rounds.map((round, roundIndex) => (
              <Card key={roundIndex}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">{round.name}</CardTitle>
                  <CardDescription>
                    {round.matches.filter(m => m.status === 'completed').length} of {round.matches.length} completed
                  </CardDescription>
                </CardHeader>
                <CardContent 
                  className="space-y-4"
                  style={{ 
                    paddingTop: roundIndex === 1 ? '3rem' : roundIndex === 2 ? '8rem' : '0' 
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

        {/* Connection Lines Placeholder */}
        <div className="text-center text-sm text-muted-foreground">
          Click on scheduled matches to start scoring, or schedule pending matches
        </div>
      </div>
    </MainLayout>
  );
}
