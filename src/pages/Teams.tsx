import { useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  UsersRound, 
  Plus, 
  Search, 
  Users
} from "lucide-react";
import { Link } from "react-router-dom";

// Mock teams data
const teams = [
  { id: "1", name: "Team Alpha", members: 4, captain: "John Smith", wins: 5, losses: 1 },
  { id: "2", name: "Team Beta", members: 3, captain: "Maria Garcia", wins: 3, losses: 2 },
  { id: "3", name: "Team Gamma", members: 5, captain: "Alex Chen", wins: 4, losses: 2 },
  { id: "4", name: "Team Delta", members: 4, captain: "Sara Johnson", wins: 2, losses: 4 },
];

export default function Teams() {
  const [search, setSearch] = useState("");

  const filteredTeams = teams.filter((team) =>
    team.name.toLowerCase().includes(search.toLowerCase()) ||
    team.captain.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Teams</h1>
            <p className="text-muted-foreground">
              Manage team compositions for team tournaments
            </p>
          </div>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Create Team
          </Button>
        </div>

        {/* Search */}
        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search teams..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Teams Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTeams.map((team) => (
            <Link key={team.id} to={`/teams/${team.id}`}>
              <Card className="transition-smooth hover:shadow-md hover:border-primary/50 cursor-pointer h-full">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <UsersRound className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{team.name}</CardTitle>
                        <CardDescription>Captain: {team.captain}</CardDescription>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Users className="h-4 w-4" />
                      {team.members} members
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-accent text-accent-foreground">{team.wins}W</Badge>
                      <Badge variant="outline">{team.losses}L</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {filteredTeams.length === 0 && (
          <div className="text-center py-12">
            <UsersRound className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 text-lg font-semibold">No teams found</h3>
            <p className="text-muted-foreground">
              Try adjusting your search or create a new team
            </p>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
