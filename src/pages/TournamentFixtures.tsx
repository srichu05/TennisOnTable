import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Printer, Download, RefreshCw } from "lucide-react";
import { Link, useParams } from "react-router-dom";

// Mock fixtures data
const fixtures = {
  quarterfinals: [
    { id: "1", player1: "John Smith", player2: "Maria Garcia", winner: "John Smith", score: "3-1" },
    { id: "2", player1: "Alex Chen", player2: "Sara Johnson", winner: "Alex Chen", score: "3-2" },
    { id: "3", player1: "Mike Brown", player2: "Lisa Wang", winner: "Lisa Wang", score: "1-3" },
    { id: "4", player1: "Tom Wilson", player2: "Emma Davis", winner: null, score: null },
  ],
  semifinals: [
    { id: "5", player1: "John Smith", player2: "Alex Chen", winner: null, score: null },
    { id: "6", player1: "Lisa Wang", player2: "TBD", winner: null, score: null },
  ],
  finals: [
    { id: "7", player1: "TBD", player2: "TBD", winner: null, score: null },
  ],
};

export default function TournamentFixtures() {
  const { id } = useParams();

  const MatchCard = ({ match, round }: { match: typeof fixtures.quarterfinals[0]; round: string }) => (
    <div className="p-3 rounded-lg border bg-card">
      <div className="flex flex-col gap-2">
        <div className={`flex items-center justify-between p-2 rounded ${match.winner === match.player1 ? "bg-accent/10" : ""}`}>
          <span className={`font-medium ${match.winner === match.player1 ? "text-accent" : ""}`}>
            {match.player1}
          </span>
          {match.winner === match.player1 && (
            <Badge variant="outline" className="text-accent border-accent">W</Badge>
          )}
        </div>
        <div className="text-center text-xs text-muted-foreground">vs</div>
        <div className={`flex items-center justify-between p-2 rounded ${match.winner === match.player2 ? "bg-accent/10" : ""}`}>
          <span className={`font-medium ${match.winner === match.player2 ? "text-accent" : ""}`}>
            {match.player2}
          </span>
          {match.winner === match.player2 && (
            <Badge variant="outline" className="text-accent border-accent">W</Badge>
          )}
        </div>
      </div>
      {match.score ? (
        <div className="mt-2 text-center font-mono font-bold text-sm">{match.score}</div>
      ) : (
        <Link to={`/matches/${match.id}`}>
          <Button size="sm" className="w-full mt-2">Start Match</Button>
        </Link>
      )}
    </div>
  );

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
            <Button variant="outline">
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

        {/* Bracket Visualization */}
        <div className="overflow-x-auto">
          <div className="min-w-[800px] grid grid-cols-3 gap-8">
            {/* Quarterfinals */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Quarter-Finals</CardTitle>
                <CardDescription>First elimination round</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {fixtures.quarterfinals.map((match) => (
                  <MatchCard key={match.id} match={match} round="quarterfinals" />
                ))}
              </CardContent>
            </Card>

            {/* Semifinals */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Semi-Finals</CardTitle>
                <CardDescription>Top 4 players</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 mt-12">
                {fixtures.semifinals.map((match) => (
                  <MatchCard key={match.id} match={match} round="semifinals" />
                ))}
              </CardContent>
            </Card>

            {/* Finals */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Finals</CardTitle>
                <CardDescription>Championship match</CardDescription>
              </CardHeader>
              <CardContent className="mt-32">
                {fixtures.finals.map((match) => (
                  <MatchCard key={match.id} match={match} round="finals" />
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
