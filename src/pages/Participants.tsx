import { useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Users, 
  Plus, 
  Search, 
  Download,
  Upload,
  MoreVertical
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Mock participants data
const participants = [
  { id: "1", name: "John Smith", email: "john@example.com", phone: "+1 234-567-8900", skillLevel: "Advanced", tournaments: 5 },
  { id: "2", name: "Maria Garcia", email: "maria@example.com", phone: "+1 234-567-8901", skillLevel: "Intermediate", tournaments: 3 },
  { id: "3", name: "Alex Chen", email: "alex@example.com", phone: "+1 234-567-8902", skillLevel: "Advanced", tournaments: 8 },
  { id: "4", name: "Sara Johnson", email: "sara@example.com", phone: "+1 234-567-8903", skillLevel: "Beginner", tournaments: 1 },
  { id: "5", name: "Mike Brown", email: "mike@example.com", phone: "+1 234-567-8904", skillLevel: "Intermediate", tournaments: 4 },
];

const skillLevelColors = {
  Beginner: "bg-muted text-muted-foreground",
  Intermediate: "bg-primary text-primary-foreground",
  Advanced: "bg-accent text-accent-foreground",
};

export default function Participants() {
  const [search, setSearch] = useState("");

  const filteredParticipants = participants.filter((participant) =>
    participant.name.toLowerCase().includes(search.toLowerCase()) ||
    participant.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Participants</h1>
            <p className="text-muted-foreground">
              Manage your player database
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline">
              <Upload className="mr-2 h-4 w-4" />
              Import
            </Button>
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
            <Button asChild>
              <Link to="/participants/add">
                <Plus className="mr-2 h-4 w-4" />
                Add Participant
              </Link>
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="flex gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search participants..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Participants Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              All Participants
            </CardTitle>
            <CardDescription>
              {filteredParticipants.length} participant{filteredParticipants.length !== 1 ? "s" : ""} found
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Skill Level</TableHead>
                  <TableHead>Tournaments</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredParticipants.map((participant) => (
                  <TableRow key={participant.id}>
                    <TableCell>
                      <Link
                        to={`/participants/${participant.id}`}
                        className="font-medium hover:text-primary transition-colors"
                      >
                        {participant.name}
                      </Link>
                    </TableCell>
                    <TableCell>{participant.email}</TableCell>
                    <TableCell>{participant.phone}</TableCell>
                    <TableCell>
                      <Badge className={skillLevelColors[participant.skillLevel as keyof typeof skillLevelColors]}>
                        {participant.skillLevel}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">{participant.tournaments}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link to={`/participants/${participant.id}`}>View Profile</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem>Edit</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {filteredParticipants.length === 0 && (
              <div className="text-center py-8">
                <Users className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-semibold">No participants found</h3>
                <p className="text-muted-foreground">
                  Try adjusting your search or add a new participant
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
