import { useRef, useState } from "react";
import { MainLayout } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  MoreVertical,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useDeleteParticipant,
  useImportParticipants,
  useParticipants,
} from "@/hooks/useParticipants";
import { exportParticipants } from "@/lib/csvExport";
import { SkillLevel, TournamentType } from "@/types/database";
import { useToast } from "@/hooks/use-toast";

const skillLevelColors: Record<string, string> = {
  beginner: "bg-muted text-muted-foreground",
  intermediate: "bg-primary text-primary-foreground",
  advanced: "bg-accent text-accent-foreground",
  professional: "bg-winner text-primary-foreground",
};

export default function Participants() {
  const [search, setSearch] = useState("");
  const [skillFilter, setSkillFilter] = useState("all");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  const { data: participants = [], isLoading } = useParticipants();
  const deleteParticipant = useDeleteParticipant();
  const importParticipants = useImportParticipants();

  const distinctTournamentNumbers = Array.from(
    new Set(
      participants.flatMap((p) =>
        (p.tournamentsPlayed ?? [])
          .map((t) => t.tournamentNumber)
          .filter((n): n is number => n !== null && n !== undefined)
      )
    )
  ).sort((a, b) => a - b);
  const latestTournamentNumber =
    distinctTournamentNumbers.length > 1
      ? distinctTournamentNumbers[distinctTournamentNumbers.length - 1]
      : null;

  const filteredParticipants = participants.filter((participant) => {
    const matchesSearch =
      participant.name.toLowerCase().includes(search.toLowerCase()) ||
      participant.email.toLowerCase().includes(search.toLowerCase());
    const matchesSkill = skillFilter === "all" || participant.skill_level === skillFilter;
    return matchesSearch && matchesSkill;
  });

  const handleExport = () => {
    if (participants.length === 0) {
      toast({
        title: "No Data",
        description: "There are no participants to export.",
        variant: "destructive",
      });
      return;
    }
    exportParticipants(participants);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        throw new Error("CSV must include a header row and at least one participant row");
      }

      const rows = lines.slice(1).map((line) => {
        const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
        const skillRaw = (cols[3] || "beginner").toLowerCase();
        const skill: SkillLevel = ["beginner", "intermediate", "advanced", "professional"].includes(
          skillRaw
        )
          ? (skillRaw as SkillLevel)
          : "beginner";

        return {
          name: cols[0] || "Player",
          email: cols[1] || `player-${Date.now()}@example.com`,
          phone: cols[2] || null,
          avatar_url: null,
          skill_level: skill,
          preferred_categories: ["singles"] as TournamentType[],
        };
      });

      await importParticipants.mutateAsync(rows);
    } catch (err) {
      toast({
        title: "Import Failed",
        description: err instanceof Error ? err.message : "Could not parse CSV file",
        variant: "destructive",
      });
    } finally {
      e.target.value = "";
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Participants</h1>
            <p className="text-muted-foreground">Manage your player database</p>
          </div>
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleImportFile}
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={importParticipants.isPending}
            >
              <Upload className="mr-2 h-4 w-4" />
              Import
            </Button>
            <Button variant="outline" onClick={handleExport}>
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

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search participants..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={skillFilter} onValueChange={setSkillFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Skill Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Levels</SelectItem>
              <SelectItem value="beginner">Beginner</SelectItem>
              <SelectItem value="intermediate">Intermediate</SelectItem>
              <SelectItem value="advanced">Advanced</SelectItem>
              <SelectItem value="professional">Professional</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Participants Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              All Participants
            </CardTitle>
            <CardDescription>
              {filteredParticipants.length} participant
              {filteredParticipants.length !== 1 ? "s" : ""} found
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Player</TableHead>
                    <TableHead className="hidden md:table-cell">Tournaments</TableHead>
                    <TableHead className="hidden lg:table-cell">Email</TableHead>
                    <TableHead>Skill Level</TableHead>
                    <TableHead className="text-center">Elo</TableHead>
                    <TableHead className="text-center">Career W–L</TableHead>
                    <TableHead className="text-center">Win Rate</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParticipants.map((participant) => {
                    const losses = Math.max(
                      0,
                      participant.matches_played - participant.matches_won
                    );
                    const winRate =
                      participant.matches_played > 0
                        ? Math.round(
                            (participant.matches_won / participant.matches_played) * 100
                          )
                        : 0;
                    const playedList = participant.tournamentsPlayed ?? [];
                    const isDebutInLatest =
                      latestTournamentNumber !== null &&
                      playedList.length === 1 &&
                      playedList[0].tournamentNumber === latestTournamentNumber;

                    return (
                      <TableRow key={participant.id}>
                        <TableCell>
                          <Link
                            to={`/participants/${participant.id}`}
                            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                          >
                            <Avatar className="h-8 w-8">
                              <AvatarImage
                                src={participant.avatar_url || undefined}
                                alt={participant.name}
                              />
                              <AvatarFallback>{participant.name.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium truncate">
                                  {participant.name}
                                </span>
                                {isDebutInLatest && (
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px] py-0 px-1.5 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                                  >
                                    New in T{latestTournamentNumber}
                                  </Badge>
                                )}
                              </div>
                              {playedList.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-0.5 md:hidden">
                                  {playedList.map((t) => (
                                    <Badge
                                      key={t.tournamentId}
                                      variant="outline"
                                      className="text-[10px] py-0 px-1.5 border-primary/30 text-primary"
                                    >
                                      {t.tournamentNumber ? `T${t.tournamentNumber}` : t.shortName}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {playedList.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {playedList.map((t) => (
                                <Badge
                                  key={t.tournamentId}
                                  variant="outline"
                                  title={t.shortName}
                                  className="text-[11px] font-semibold border-primary/30 text-primary"
                                >
                                  {t.tournamentNumber ? `T${t.tournamentNumber}` : t.shortName}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground hidden lg:table-cell">
                          {participant.email || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              skillLevelColors[participant.skill_level] ||
                              skillLevelColors.beginner
                            }
                          >
                            {participant.skill_level.charAt(0).toUpperCase() +
                              participant.skill_level.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center font-mono font-semibold">
                          {participant.eloRating ?? 1200}
                        </TableCell>
                        <TableCell className="text-center font-mono">
                          <span className="text-accent">{participant.matches_won}W</span>
                          <span className="text-muted-foreground mx-0.5">–</span>
                          <span>{losses}L</span>
                        </TableCell>
                        <TableCell className="text-center">
                          <span
                            className={`font-mono font-bold ${
                              winRate >= 50 ? "text-winner" : "text-muted-foreground"
                            }`}
                          >
                            {winRate}%
                          </span>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to={`/participants/${participant.id}`}>
                                  View Profile
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => deleteParticipant.mutate(participant.id)}
                              >
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}

            {!isLoading && filteredParticipants.length === 0 && (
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
