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
  TrendingUp
} from "lucide-react";
import { Link } from "react-router-dom";

// Mock data for demonstration
const stats = [
  { title: "Active Tournaments", value: "3", icon: Trophy, change: "+2 this month" },
  { title: "Ongoing Matches", value: "5", icon: Swords, change: "2 live now" },
  { title: "Total Participants", value: "48", icon: Users, change: "+12 this week" },
];

const recentActivity = [
  { id: 1, type: "match", message: "John vs Mike - Match completed", time: "5 min ago" },
  { id: 2, type: "tournament", message: "Summer Championship started", time: "1 hour ago" },
  { id: 3, type: "participant", message: "3 new participants registered", time: "2 hours ago" },
  { id: 4, type: "match", message: "Quarter-finals scheduled", time: "3 hours ago" },
];

const upcomingMatches = [
  { id: 1, player1: "Alex Chen", player2: "Maria Garcia", time: "10:30 AM", court: "Court 1" },
  { id: 2, player1: "Team Alpha", player2: "Team Beta", time: "11:00 AM", court: "Court 2" },
  { id: 3, player1: "James Wilson", player2: "Sara Johnson", time: "11:30 AM", court: "Court 1" },
];

export default function Dashboard() {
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
        <div className="grid gap-4 md:grid-cols-3">
          {stats.map((stat) => (
            <Card key={stat.title} className="transition-smooth hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-mono">{stat.value}</div>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                  <TrendingUp className="h-3 w-3 text-accent" />
                  {stat.change}
                </p>
              </CardContent>
            </Card>
          ))}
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
                    <div className="w-2 h-2 mt-2 rounded-full bg-primary" />
                    <div className="flex-1">
                      <p className="font-medium">{activity.message}</p>
                      <p className="text-xs text-muted-foreground">{activity.time}</p>
                    </div>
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
              <div className="space-y-3">
                {upcomingMatches.map((match) => (
                  <div
                    key={match.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">
                        {match.player1} vs {match.player2}
                      </span>
                      <span className="text-xs text-muted-foreground">{match.court}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono">
                        <Clock className="mr-1 h-3 w-3" />
                        {match.time}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
