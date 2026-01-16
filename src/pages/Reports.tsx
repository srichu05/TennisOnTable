import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  BarChart3, 
  Download, 
  FileText, 
  Award,
  Loader2,
  Users,
  Trophy,
  TrendingUp,
  Clock
} from "lucide-react";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useReportingAnalytics, useTournamentReportData } from "@/hooks/useReportingAnalytics";
import {
  AnalyticsBarChart,
  AnalyticsPieChart,
  AnalyticsLineChart,
  TopPlayersChart,
  AnalyticsStatsGrid,
} from "@/components/reports/AnalyticsCharts";
import {
  exportTournaments,
  exportParticipants,
  exportMatches,
  exportTournamentResults,
  TournamentResultData,
  MatchExportData,
} from "@/lib/csvExport";
import { Skeleton } from "@/components/ui/skeleton";

const reportTypes = [
  { id: "results", name: "Tournament Results", icon: FileText, description: "Complete results and standings" },
  { id: "statistics", name: "Player Statistics", icon: BarChart3, description: "Performance metrics and analytics" },
  { id: "certificates", name: "Certificates", icon: Award, description: "Winner and participation certificates" },
];

export default function Reports() {
  const { toast } = useToast();
  const [selectedTournament, setSelectedTournament] = useState("");
  const [selectedReport, setSelectedReport] = useState("results");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [activeTab, setActiveTab] = useState("export");

  const { 
    tournaments, 
    participants, 
    matches, 
    tournamentAnalytics, 
    playerAnalytics,
    matchAnalytics,
    isLoading 
  } = useReportingAnalytics();

  const { data: tournamentReportData, isLoading: tournamentReportLoading } = useTournamentReportData(
    selectedTournament || undefined
  );

  const handleExportTournaments = () => {
    if (tournaments.length === 0) {
      toast({
        title: "No Data",
        description: "There are no tournaments to export.",
        variant: "destructive",
      });
      return;
    }
    exportTournaments(tournaments);
    toast({
      title: "CSV Exported",
      description: `${tournaments.length} tournaments exported successfully.`,
    });
  };

  const handleExportParticipants = () => {
    if (participants.length === 0) {
      toast({
        title: "No Data",
        description: "There are no participants to export.",
        variant: "destructive",
      });
      return;
    }
    exportParticipants(participants);
    toast({
      title: "CSV Exported",
      description: `${participants.length} participants exported successfully.`,
    });
  };

  const handleExportMatches = () => {
    if (matches.length === 0) {
      toast({
        title: "No Data",
        description: "There are no matches to export.",
        variant: "destructive",
      });
      return;
    }
    exportMatches(matches as MatchExportData[]);
    toast({
      title: "CSV Exported",
      description: `${matches.length} matches exported successfully.`,
    });
  };

  const handleExportTournamentResults = () => {
    if (!selectedTournament || !tournamentReportData) {
      toast({
        title: "No Tournament Selected",
        description: "Please select a tournament to export results.",
        variant: "destructive",
      });
      return;
    }

    const results: TournamentResultData[] = tournamentReportData.standings.map(s => ({
      position: s.position,
      playerName: s.playerName,
      matchesPlayed: s.matchesPlayed,
      matchesWon: s.matchesWon,
      matchesLost: s.matchesLost,
      setsWon: s.setsWon,
      setsLost: s.setsLost,
      pointsWon: s.pointsWon,
      pointsLost: s.pointsLost,
    }));

    exportTournamentResults(results, tournamentReportData.tournament.name);
    toast({
      title: "CSV Exported",
      description: `Tournament results for "${tournamentReportData.tournament.name}" exported successfully.`,
    });
  };

  const getReportIcon = (type: string) => {
    switch (type) {
      case "results": return FileText;
      case "statistics": return BarChart3;
      case "certificates": return Award;
      default: return FileText;
    }
  };

  // Memoize chart data transformations to prevent recalculation on every render
  const tournamentsByTypeData = useMemo(() => 
    tournamentAnalytics.tournamentsByType.map(t => ({
      name: t.type,
      value: t.count,
    })), [tournamentAnalytics.tournamentsByType]);

  const tournamentsByStatusData = useMemo(() => 
    tournamentAnalytics.tournamentsByStatus.map(t => ({
      name: t.status,
      value: t.count,
    })), [tournamentAnalytics.tournamentsByStatus]);

  const monthlyTournamentsData = useMemo(() => 
    tournamentAnalytics.monthlyTournaments.map(t => ({
      name: t.month,
      value: t.count,
    })), [tournamentAnalytics.monthlyTournaments]);

  const matchesByMonthData = useMemo(() => 
    playerAnalytics.matchesByMonth.map(m => ({
      name: m.month,
      value: m.count,
    })), [playerAnalytics.matchesByMonth]);

  const playersBySkillData = useMemo(() => 
    playerAnalytics.playersBySkillLevel.map(p => ({
      name: p.level,
      value: p.count,
    })), [playerAnalytics.playersBySkillLevel]);

  const topPlayersData = useMemo(() => 
    playerAnalytics.topPlayers.slice(0, 5).map(p => ({
      name: p.name.length > 12 ? p.name.substring(0, 12) + '...' : p.name,
      winRate: p.winRate,
      matchesWon: p.matchesWon,
    })), [playerAnalytics.topPlayers]);

  const matchesByStatusData = useMemo(() => 
    matchAnalytics.matchesByStatus.map(m => ({
      name: m.status,
      value: m.count,
    })), [matchAnalytics.matchesByStatus]);

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="text-muted-foreground">
            Generate reports and view tournament analytics
          </p>
        </div>

        {/* Tabs for different sections */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3 lg:w-[400px]">
            <TabsTrigger value="export">Data Export</TabsTrigger>
            <TabsTrigger value="tournaments">Tournaments</TabsTrigger>
            <TabsTrigger value="players">Players</TabsTrigger>
          </TabsList>

          {/* Data Export Tab */}
          <TabsContent value="export" className="space-y-6 mt-6">
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Quick Export Options */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Quick Export</CardTitle>
                  <CardDescription>Export all data as CSV files</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Card className="bg-muted/50">
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3 mb-3">
                          <Trophy className="h-5 w-5 text-primary" />
                          <div>
                            <p className="font-medium">Tournaments</p>
                            <p className="text-sm text-muted-foreground">
                              {isLoading ? '...' : tournaments.length} records
                            </p>
                          </div>
                        </div>
                        <Button 
                          variant="outline" 
                          className="w-full" 
                          onClick={handleExportTournaments}
                          disabled={isLoading}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Export CSV
                        </Button>
                      </CardContent>
                    </Card>

                    <Card className="bg-muted/50">
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3 mb-3">
                          <Users className="h-5 w-5 text-primary" />
                          <div>
                            <p className="font-medium">Participants</p>
                            <p className="text-sm text-muted-foreground">
                              {isLoading ? '...' : participants.length} records
                            </p>
                          </div>
                        </div>
                        <Button 
                          variant="outline" 
                          className="w-full"
                          onClick={handleExportParticipants}
                          disabled={isLoading}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Export CSV
                        </Button>
                      </CardContent>
                    </Card>

                    <Card className="bg-muted/50">
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-3 mb-3">
                          <BarChart3 className="h-5 w-5 text-primary" />
                          <div>
                            <p className="font-medium">Matches</p>
                            <p className="text-sm text-muted-foreground">
                              {isLoading ? '...' : matches.length} records
                            </p>
                          </div>
                        </div>
                        <Button 
                          variant="outline" 
                          className="w-full"
                          onClick={handleExportMatches}
                          disabled={isLoading}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Export CSV
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                </CardContent>
              </Card>

              {/* Tournament-specific export */}
              <Card>
                <CardHeader>
                  <CardTitle>Tournament Report</CardTitle>
                  <CardDescription>Export specific tournament data</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Select Tournament</Label>
                    <Select value={selectedTournament} onValueChange={setSelectedTournament}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a tournament" />
                      </SelectTrigger>
                      <SelectContent>
                        {tournaments.map((tournament) => (
                          <SelectItem key={tournament.id} value={tournament.id}>
                            <div className="flex items-center gap-2">
                              {tournament.name}
                              <Badge variant="outline" className="text-xs">
                                {tournament.status}
                              </Badge>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedTournament && tournamentReportData && (
                    <div className="space-y-2 pt-2">
                      <div className="text-sm text-muted-foreground">
                        <p>{tournamentReportData.participants?.length || 0} participants</p>
                        <p>{tournamentReportData.matches?.length || 0} matches</p>
                      </div>
                    </div>
                  )}

                  <Button 
                    className="w-full"
                    onClick={handleExportTournamentResults}
                    disabled={!selectedTournament || tournamentReportLoading}
                  >
                    {tournamentReportLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="mr-2 h-4 w-4" />
                    )}
                    Export Results
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Tournament Standings Preview */}
            {selectedTournament && tournamentReportData && (
              <Card>
                <CardHeader>
                  <CardTitle>{tournamentReportData.tournament.name} - Standings</CardTitle>
                  <CardDescription>Current tournament standings</CardDescription>
                </CardHeader>
                <CardContent>
                  {tournamentReportData.standings.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2 px-2">#</th>
                            <th className="text-left py-2 px-2">Player</th>
                            <th className="text-center py-2 px-2">P</th>
                            <th className="text-center py-2 px-2">W</th>
                            <th className="text-center py-2 px-2">L</th>
                            <th className="text-center py-2 px-2">Sets</th>
                            <th className="text-center py-2 px-2">Points</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tournamentReportData.standings.slice(0, 10).map((standing) => (
                            <tr key={standing.participantId} className="border-b last:border-0">
                              <td className="py-2 px-2 font-medium">{standing.position}</td>
                              <td className="py-2 px-2">{standing.playerName}</td>
                              <td className="py-2 px-2 text-center">{standing.matchesPlayed}</td>
                              <td className="py-2 px-2 text-center text-green-600">{standing.matchesWon}</td>
                              <td className="py-2 px-2 text-center text-red-600">{standing.matchesLost}</td>
                              <td className="py-2 px-2 text-center">{standing.setsWon}-{standing.setsLost}</td>
                              <td className="py-2 px-2 text-center">{standing.pointsWon}-{standing.pointsLost}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-4">
                      No standings data available yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Tournaments Analytics Tab */}
          <TabsContent value="tournaments" className="space-y-6 mt-6">
            {isLoading ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map(i => (
                    <Card key={i}>
                      <CardContent className="pt-4">
                        <Skeleton className="h-4 w-24 mb-2" />
                        <Skeleton className="h-8 w-16" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
                <div className="grid md:grid-cols-2 gap-6">
                  <Skeleton className="h-64" />
                  <Skeleton className="h-64" />
                </div>
              </div>
            ) : (
              <>
                {/* Stats Overview */}
                <AnalyticsStatsGrid
                  stats={[
                    { label: 'Total Tournaments', value: tournamentAnalytics.totalTournaments },
                    { label: 'Active', value: tournamentAnalytics.activeTournaments },
                    { label: 'Completed', value: tournamentAnalytics.completedTournaments },
                    { label: 'Avg. Participants', value: tournamentAnalytics.averageParticipants },
                  ]}
                />

                {/* Charts Row */}
                <div className="grid md:grid-cols-2 gap-6">
                  <AnalyticsPieChart
                    title="Tournaments by Type"
                    data={tournamentsByTypeData}
                  />
                  <AnalyticsPieChart
                    title="Tournaments by Status"
                    data={tournamentsByStatusData}
                  />
                </div>

                {/* Monthly Trend */}
                <AnalyticsLineChart
                  title="Tournaments Created (Last 6 Months)"
                  data={monthlyTournamentsData}
                  height={250}
                />

                {/* Match Stats */}
                <div className="grid md:grid-cols-3 gap-6">
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                          <BarChart3 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Total Matches</p>
                          <p className="text-2xl font-bold">{tournamentAnalytics.totalMatches}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-500/10 rounded-lg">
                          <TrendingUp className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Completed Matches</p>
                          <p className="text-2xl font-bold">{tournamentAnalytics.completedMatches}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-orange-500/10 rounded-lg">
                          <Clock className="h-5 w-5 text-orange-600" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Avg Match Duration</p>
                          <p className="text-2xl font-bold">{matchAnalytics.averageMatchDuration} min</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <AnalyticsBarChart
                  title="Matches by Status"
                  data={matchesByStatusData}
                  height={200}
                />
              </>
            )}
          </TabsContent>

          {/* Players Analytics Tab */}
          <TabsContent value="players" className="space-y-6 mt-6">
            {isLoading ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map(i => (
                    <Card key={i}>
                      <CardContent className="pt-4">
                        <Skeleton className="h-4 w-24 mb-2" />
                        <Skeleton className="h-8 w-16" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
                <div className="grid md:grid-cols-2 gap-6">
                  <Skeleton className="h-64" />
                  <Skeleton className="h-64" />
                </div>
              </div>
            ) : (
              <>
                {/* Stats Overview */}
                <AnalyticsStatsGrid
                  stats={[
                    { label: 'Total Players', value: playerAnalytics.totalPlayers },
                    { label: 'Avg Sets/Match', value: matchAnalytics.averageSetsPerMatch },
                    { label: 'Deuce Rate', value: `${matchAnalytics.deucePercentage}%` },
                    { label: 'Top Win Rate', value: topPlayersData[0]?.winRate ? `${topPlayersData[0].winRate.toFixed(0)}%` : 'N/A' },
                  ]}
                />

                {/* Charts Row */}
                <div className="grid md:grid-cols-2 gap-6">
                  <AnalyticsPieChart
                    title="Players by Skill Level"
                    data={playersBySkillData}
                  />
                  {topPlayersData.length > 0 ? (
                    <TopPlayersChart
                      title="Top 5 Players by Win Rate"
                      data={topPlayersData}
                    />
                  ) : (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base font-medium">Top Players</CardTitle>
                      </CardHeader>
                      <CardContent className="flex items-center justify-center h-48">
                        <p className="text-muted-foreground text-center">
                          No players with 5+ matches yet
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Matches Trend */}
                <AnalyticsLineChart
                  title="Matches Played (Last 6 Months)"
                  data={matchesByMonthData}
                  height={250}
                  color="hsl(142 71% 45%)"
                />

                {/* Player Leaderboard */}
                <Card>
                  <CardHeader>
                    <CardTitle>Player Leaderboard</CardTitle>
                    <CardDescription>Top performers by win rate (min. 5 matches)</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {playerAnalytics.topPlayers.length > 0 ? (
                      <div className="space-y-3">
                        {playerAnalytics.topPlayers.map((player, index) => (
                          <div 
                            key={player.id}
                            className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                                index === 0 ? 'bg-yellow-500 text-yellow-950' :
                                index === 1 ? 'bg-gray-300 text-gray-700' :
                                index === 2 ? 'bg-amber-600 text-amber-50' :
                                'bg-muted text-muted-foreground'
                              }`}>
                                {index + 1}
                              </div>
                              <div>
                                <p className="font-medium">{player.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {player.matchesPlayed} matches played
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-lg">{player.winRate.toFixed(1)}%</p>
                              <p className="text-xs text-muted-foreground">
                                {player.matchesWon}W - {player.matchesPlayed - player.matchesWon}L
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">
                        No players with enough matches to rank yet.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
