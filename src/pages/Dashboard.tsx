import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Trophy, 
  Users, 
  Swords, 
  Plus, 
  Clock, 
  ArrowRight,
  TrendingUp,
  Play
} from "lucide-react";
import { Link } from "react-router-dom";
import { mockTournaments, mockParticipants, mockMatches } from "@/data/mockData";

// Calculate real stats from mock data
const activeTournaments = mockTournaments.filter(t => t.status === 'active').length;
const ongoingMatches = mockMatches.filter(m => m.status === 'in_progress').length;
const totalParticipants = mockParticipants.length;

const recentActivity = [
  { id: 1, type: "match", message: "Alex Chen vs Maria Rodriguez - Match in progress", time: "5 min ago", isLive: true },
  { id: 2, type: "match", message: "James Wilson defeated Emma Thompson 3-0", time: "1 hour ago", isLive: false },
  { id: 3, type: "tournament", message: "Spring Championship 2024 started", time: "2 hours ago", isLive: false },
  { id: 4, type: "participant", message: "David Kim registered for Spring Championship", time: "3 hours ago", isLive: false },
];

export default function Dashboard() {
  const scheduledMatches = mockMatches.filter(m => m.status === 'scheduled' || m.status === 'in_progress');

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground">
              Welcome back! Here's what's happening today.
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link to="/participants/add">
                <Plus className="mr-2 h-4 w-4" />
                Add Participant
              </Link>
            </Button>
            <Button asChild>
              <Link to="/tournaments/create">
                <Plus className="mr-2 h-4 w-4" />
                New Tournament
              </Link>
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="transition-smooth hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active Tournaments
              </CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-mono">{activeTournaments}</div>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <TrendingUp className="h-3 w-3 text-winner" />
                +2 this month
              </p>
            </CardContent>
          </Card>
          
          <Card className="transition-smooth hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Ongoing Matches
              </CardTitle>
              <Swords className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-mono">{ongoingMatches}</div>
              <p className="text-xs text-live flex items-center gap-1 mt-1">
                <span className="w-2 h-2 rounded-full bg-live animate-pulse-live" />
                Live now
              </p>
            </CardContent>
          </Card>
          
          <Card className="transition-smooth hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Participants
              </CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-mono">{totalParticipants}</div>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <TrendingUp className="h-3 w-3 text-winner" />
                +12 this week
              </p>
            </CardContent>
          </Card>
          
          <Card className="transition-smooth hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Completed Matches
              </CardTitle>
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold font-mono">15</div>
              <p className="text-xs text-muted-foreground mt-1">
                This month
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest updates from your tournaments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentActivity.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-start gap-3 text-sm"
                  >
                    <div className={`w-2 h-2 mt-2 rounded-full ${activity.isLive ? 'bg-live animate-pulse-live' : 'bg-primary'}`} />
                    <div className="flex-1">
                      <p className="font-medium">{activity.message}</p>
                      <p className="text-xs text-muted-foreground">{activity.time}</p>
                    </div>
                    {activity.isLive && (
                      <Badge className="bg-live text-primary-foreground animate-pulse-live">LIVE</Badge>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Upcoming Matches */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Upcoming Matches</CardTitle>
                <CardDescription>Scheduled for today</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/tournaments">
                  View All
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {scheduledMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No upcoming matches scheduled
                </p>
              ) : (
                <div className="space-y-3">
                  {scheduledMatches.slice(0, 3).map((match) => {
                    const player1Name = 'name' in match.player1 ? match.player1.name : 'Team';
                    const player2Name = 'name' in match.player2 ? match.player2.name : 'Team';
                    
                    return (
                      <div
                        key={match.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                      >
                        <div className="flex flex-col">
                          <span className="font-medium text-sm">
                            {player1Name} vs {player2Name}
                          </span>
                          <span className="text-xs text-muted-foreground">{match.round}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {match.status === 'in_progress' ? (
                            <Link to={`/matches/${match.id}`}>
                              <Button size="sm" variant="secondary">
                                <Play className="h-3 w-3 mr-1" />
                                Watch
                              </Button>
                            </Link>
                          ) : (
                            <Badge variant="outline" className="font-mono">
                              <Clock className="mr-1 h-3 w-3" />
                              {new Date(match.scheduledTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                            </Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
