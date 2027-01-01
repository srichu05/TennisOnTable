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
  Play,
  Loader2
} from "lucide-react";
import { Link } from "react-router-dom";
import { useRealtimeDashboard } from "@/hooks/useRealtimeDashboard";
import { LiveMatchesWidget } from "@/components/dashboard";
import { PendingOrganizerRequestsBanner } from "@/components/dashboard/PendingOrganizerRequestsBanner";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";

export default function Dashboard() {
  const { 
    stats, 
    liveMatches, 
    upcomingMatches, 
    recentActivities, 
    isLoading 
  } = useRealtimeDashboard();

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

        <PendingOrganizerRequestsBanner />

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
              {isLoading ? (
                <Skeleton className="h-9 w-16" />
              ) : (
                <>
                  <div className="text-3xl font-bold font-mono">{stats.activeTournaments}</div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                    <TrendingUp className="h-3 w-3 text-green-500" />
                    Currently running
                  </p>
                </>
              )}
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
              {isLoading ? (
                <Skeleton className="h-9 w-16" />
              ) : (
                <>
                  <div className="text-3xl font-bold font-mono">{stats.ongoingMatches}</div>
                  {stats.ongoingMatches > 0 ? (
                    <p className="text-xs text-orange-500 flex items-center gap-1 mt-1">
                      <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                      Live now
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-1">No matches in progress</p>
                  )}
                </>
              )}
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
              {isLoading ? (
                <Skeleton className="h-9 w-16" />
              ) : (
                <>
                  <div className="text-3xl font-bold font-mono">{stats.totalParticipants}</div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                    <TrendingUp className="h-3 w-3 text-green-500" />
                    Registered players
                  </p>
                </>
              )}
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
              {isLoading ? (
                <Skeleton className="h-9 w-16" />
              ) : (
                <>
                  <div className="text-3xl font-bold font-mono">{stats.completedMatches}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Total finished
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Live Matches Widget */}
        <LiveMatchesWidget matches={liveMatches} isLoading={isLoading} />

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest updates from your tournaments</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-start gap-3">
                      <Skeleton className="w-2 h-2 mt-2 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentActivities.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No recent activity
                </p>
              ) : (
                <div className="space-y-4">
                  {recentActivities.map((activity) => (
                    <div
                      key={activity.id}
                      className="flex items-start gap-3 text-sm"
                    >
                      <div className={`w-2 h-2 mt-2 rounded-full ${
                        activity.type === 'match_started' ? 'bg-orange-500 animate-pulse' : 'bg-primary'
                      }`} />
                      <div className="flex-1">
                        <p className="font-medium">{activity.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                        </p>
                      </div>
                      {activity.type === 'match_started' && (
                        <Badge className="bg-orange-500 text-white animate-pulse">LIVE</Badge>
                      )}
                    </div>
                  ))}
                </div>
              )}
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
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <Skeleton className="h-10 w-48" />
                      <Skeleton className="h-8 w-20" />
                    </div>
                  ))}
                </div>
              ) : upcomingMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No upcoming matches scheduled
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingMatches.slice(0, 5).map((match) => {
                    const player1Name = match.player1?.name || 'TBD';
                    const player2Name = match.player2?.name || 'TBD';
                    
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
                          {match.scheduled_time ? (
                            <Badge variant="outline" className="font-mono">
                              <Clock className="mr-1 h-3 w-3" />
                              {new Date(match.scheduled_time).toLocaleTimeString('en-US', { 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </Badge>
                          ) : (
                            <Badge variant="outline">TBD</Badge>
                          )}
                          <Button size="sm" variant="secondary" asChild>
                            <Link to={`/matches/${match.id}`}>
                              <Play className="h-3 w-3 mr-1" />
                              Start
                            </Link>
                          </Button>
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
